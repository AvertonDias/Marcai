// Testes locais de segurança (sem emulador, sem dado real):
// 1. documento público não vaza custo/comissão/telefone/token;
// 2. pedido público nasce 'pending' sem WhatsApp de confirmado;
// 3. regras não têm mais "allow read, write: if true";
// 4. servidor exige token nas rotas do WhatsApp.
// Rodar: npm run test:security
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPublicSalonProfile } from '../src/utils/firebaseSync';
import {
  appointmentFreesSlot,
  canConfirmAppointment,
  canRejectAppointment,
  canTransitionAppointmentStatus
} from '../src/utils/appointmentStatus';
import { buildWhatsAppMessage } from '../src/utils/whatsappUtils';

const profile = buildPublicSalonProfile({
  config: {
    name: 'Salão Fictício',
    slogan: 'teste',
    phone: '(00) 3000-0000',
    whatsapp: '(00) 90000-0000',
    address: 'Rua Fictícia, 1',
    allowMultiPro: true,
    pixKey: 'chave-pix-ficticia',
    pixEnabledForBooking: true,
    whatsappApiUrl: 'https://exemplo.invalid/api',
    whatsappApiToken: 'TOKEN-SECRETO-FICTICIO',
    proInviteCode: 'CONVITE-SECRETO'
  } as any,
  professionals: [{
    id: 'pro-1', name: 'Profissional Fictícia', role: 'Cabeleireira', avatar: '',
    email: 'profissional@ficticio.example', phone: '(00) 91111-1111', bio: 'bio',
    commissionRate: 50, workingDays: [1, 2, 3], workStart: '08:00', workEnd: '18:00',
    serviceIds: ['srv-1'], active: true, password: 'SENHA-FICTICIA',
    timeOffPeriods: [{ id: 'folga-1', startDate: '2027-01-20', endDate: '2027-01-25', reason: 'motivo pessoal fictício' }]
  } as any],
  services: [{
    id: 'srv-1', name: 'Corte Fictício', category: 'cabelo', durationMinutes: 60,
    price: 80, description: '', professionalIds: ['pro-1'], active: true
  } as any],
  appointments: [{
    id: 'apt-1', clientName: 'Cliente Fictícia', clientPhone: '(00) 92222-2222',
    serviceId: 'srv-1', professionalId: 'pro-1', date: '2027-01-10', time: '10:00',
    durationMinutes: 60, price: 80, status: 'confirmed', createdAt: '2027-01-01T00:00:00.000Z'
  } as any],
  promotions: []
});

// Pedido recusado libera o horário no documento público.
const profileAfterReject = buildPublicSalonProfile({
  config: { name: 'Salão Fictício' } as any,
  professionals: [],
  services: [],
  appointments: [{
    id: 'apt-recusado', clientName: 'Cliente Fictícia', clientPhone: '(00) 92222-2222',
    serviceId: 'srv-1', professionalId: 'pro-1', date: '2027-01-10', time: '10:00',
    durationMinutes: 60, price: 80, status: 'rejected', createdAt: '2027-01-01T00:00:00.000Z'
  } as any],
  promotions: []
});
assert.equal(profileAfterReject.busySlots.length, 0, 'recusado continuou ocupando o horário');

const serialized = JSON.stringify(profile);
for (const secret of [
  'TOKEN-SECRETO-FICTICIO', 'CONVITE-SECRETO', 'SENHA-FICTICIA',
  'profissional@ficticio.example', '91111-1111', 'Cliente Fictícia',
  '92222-2222', 'motivo pessoal fictício', 'whatsappApiToken', 'commissionRate":50'
]) {
  assert.ok(!serialized.includes(secret), `documento público vazou: ${secret}`);
}
assert.equal(profile.busySlots.length, 1);
assert.deepEqual(Object.keys(profile.busySlots[0]).sort(), [
  'date', 'durationMinutes', 'marginAfterMinutes', 'marginBeforeMinutes',
  'professionalId', 'time'
]);
console.log('ok - documento público enxuto, sem custo/comissão/telefone/token');

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
assert.ok(!/allow\s+read,\s*write:\s*if\s+true/.test(rules), 'regra aberta ainda existe');
assert.ok(rules.includes("d.status == 'pending'"), 'regra não exige pedido pending');
assert.ok(rules.includes('public_data/profile'), 'regra não libera só o documento público');
console.log('ok - regras fechadas por salão, pedido público só pending');

const publicBooking = readFileSync(new URL('../src/components/PublicBooking.tsx', import.meta.url), 'utf8');
assert.ok(publicBooking.includes("status: 'pending'"), 'pedido público não nasce pending');
assert.ok(!publicBooking.includes('sendWhatsAppNotification'), 'página pública ainda dispara WhatsApp');
console.log('ok - pedido nasce aguardando confirmação, sem WhatsApp de confirmado');

const server = readFileSync(new URL('../server.ts', import.meta.url), 'utf8');
assert.ok(server.includes('MARCAI_WHATSAPP_SERVER_TOKEN'), 'servidor sem token de ambiente');
for (const route of ['send', 'status', 'qr', 'pair-code', 'logout']) {
  assert.ok(server.includes(`'/api/whatsapp/${route}'`), `rota ${route} fora do token`);
}
console.log('ok - rotas do WhatsApp exigem token do servidor');

const vercelSend = readFileSync(new URL('../api/whatsapp/send.ts', import.meta.url), 'utf8');
assert.ok(vercelSend.includes('MARCAI_WHATSAPP_SERVER_TOKEN'), 'rota Vercel send sem token de ambiente');
assert.ok(vercelSend.includes('x-marcai-server-token'), 'rota Vercel send sem conferir cabeçalho do dono');
assert.ok(vercelSend.includes('503'), 'rota Vercel send sem fechar sem variável');
console.log('ok - rota Vercel api/whatsapp/send exige o mesmo token');

// Item 4: confirmar/recusar uma vez só, finalizado intocado.
assert.ok(canConfirmAppointment('pending') && canConfirmAppointment('scheduled'));
assert.ok(!canConfirmAppointment('confirmed') && !canConfirmAppointment('rejected'));
assert.ok(canRejectAppointment('pending'));
assert.ok(!canRejectAppointment('scheduled') && !canRejectAppointment('confirmed'));
assert.ok(canTransitionAppointmentStatus('pending', 'confirmed'));
assert.ok(canTransitionAppointmentStatus('pending', 'rejected'));
assert.ok(!canTransitionAppointmentStatus('confirmed', 'rejected'));
assert.ok(!canTransitionAppointmentStatus('rejected', 'confirmed'));
assert.ok(!canTransitionAppointmentStatus('completed', 'confirmed'));
assert.ok(!canTransitionAppointmentStatus('cancelled', 'scheduled'));
assert.ok(canTransitionAppointmentStatus('completed', 'completed')); // editar sem mudar status
assert.ok(appointmentFreesSlot('rejected') && !appointmentFreesSlot('pending'));
console.log('ok - confirmar/recusar uma vez só, finalizado não muda');

const rejectedMsg = buildWhatsAppMessage({
  appointment: {
    id: 'apt-1', clientName: 'Cliente Fictícia', clientPhone: '(00) 90000-0000',
    serviceId: 'srv-1', professionalId: 'pro-1', date: '2027-01-10', time: '10:00',
    durationMinutes: 60, price: 80, status: 'rejected', createdAt: '2027-01-01T00:00:00.000Z'
  } as any,
  service: { id: 'srv-1', name: 'Corte Fictício', durationMinutes: 60 } as any,
  professional: { id: 'pro-1', name: 'Profissional Fictícia' } as any,
  salonConfig: { name: 'Salão Fictício' } as any,
  type: 'rejected',
  customNote: 'motivo fictício'
});
assert.ok(rejectedMsg.includes('não conseguimos confirmar'), 'mensagem de recusa sem o aviso');
assert.ok(rejectedMsg.includes('motivo fictício'), 'mensagem de recusa sem o motivo');
assert.ok(!rejectedMsg.includes('CONFIRMADO'), 'mensagem de recusa dizendo confirmado');
console.log('ok - WhatsApp de recusa avisa sem dizer confirmado');

assert.ok(rules.includes('isValidAppointmentTransition'), 'regra sem trava de transição');
assert.ok(rules.includes("to != 'rejected' || from == 'pending'"), 'regra permite recusar fora de pending');
const agenda = readFileSync(new URL('../src/components/AgendaView.tsx', import.meta.url), 'utf8');
assert.ok(agenda.includes('Recusar e avisar cliente'), 'agenda sem botão de recusar');
assert.ok(agenda.includes('canRejectAppointment'), 'agenda sem trava de recusa');
console.log('ok - regra e agenda com recusa completa');

console.log('Todos os testes locais de segurança passaram (salão fictício).');
