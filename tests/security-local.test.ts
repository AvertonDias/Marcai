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
  isOccupyingStatus,
  slotLockDocId,
  slotLockEntryFor,
  findSlotConflict,
  appointmentsOverlap
} from '../src/utils/slotLock';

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

// Trava de horário: quem ocupa, sobreposição e liberação.
for (const status of ['pending', 'scheduled', 'confirmed', 'in_progress']) {
  assert.ok(isOccupyingStatus(status), `${status} deveria ocupar`);
}
for (const status of ['cancelled', 'rejected', 'completed', 'no_show']) {
  assert.ok(!isOccupyingStatus(status), `${status} deveria liberar`);
}
assert.equal(slotLockDocId('pro-1', '2027-01-10'), 'pro-1__2027-01-10');
const baseApt = {
  id: 'apt-1', professionalId: 'pro-1', date: '2027-01-10', time: '10:00',
  durationMinutes: 60, status: 'pending'
} as any;
const entry = slotLockEntryFor(baseApt)!;
assert.deepEqual(entry, {
  appointmentId: 'apt-1', time: '10:00', durationMinutes: 60,
  marginBeforeMinutes: 0, marginAfterMinutes: 0
});
assert.equal(slotLockEntryFor({ ...baseApt, status: 'rejected' }), null);
assert.equal(slotLockEntryFor({ ...baseApt, status: 'cancelled' }), null);
// Sobreposição considerando duração: 10:30 cai dentro de 10:00–11:00.
assert.ok(findSlotConflict([entry], { ...entry, appointmentId: 'apt-2', time: '10:30' }));
assert.ok(findSlotConflict([entry], { ...entry, appointmentId: 'apt-2', time: '09:30' }));
// Encostado no fim (11:00) e o próprio agendamento não conflitam.
assert.equal(findSlotConflict([entry], { ...entry, appointmentId: 'apt-2', time: '11:00' }), undefined);
assert.equal(findSlotConflict([entry], entry), undefined);
// Margem depois bloqueia o encostado.
assert.ok(findSlotConflict(
  [{ ...entry, marginAfterMinutes: 15 }],
  { ...entry, appointmentId: 'apt-2', time: '11:00' }
));
assert.ok(appointmentsOverlap(baseApt, { ...baseApt, id: 'apt-2', time: '10:59' }));
assert.ok(!appointmentsOverlap(baseApt, { ...baseApt, id: 'apt-2', time: '11:00' }));
assert.ok(!appointmentsOverlap(baseApt, { ...baseApt, id: 'apt-2', status: 'rejected' }));
assert.ok(!appointmentsOverlap(baseApt, { ...baseApt, id: 'apt-2', professionalId: 'pro-2' }));
console.log('ok - trava de horário: ocupa pending/scheduled/confirmed, libera cancelled/rejected/completed');

// busySlots público só com status que ocupa.
const busyProfile = buildPublicSalonProfile({
  config: { name: 'Salão Fictício', allowMultiPro: true } as any,
  professionals: [],
  services: [],
  promotions: [],
  appointments: ['pending', 'confirmed', 'cancelled', 'rejected', 'completed', 'no_show'].map(
    (status, i) => ({
      id: `apt-${i}`, professionalId: 'pro-1', date: '2027-01-10',
      time: `${String(8 + i).padStart(2, '0')}:00`, durationMinutes: 60, status
    }) as any
  )
});
assert.deepEqual(busyProfile.busySlots.map((b) => b.time), ['08:00', '09:00']);
console.log('ok - busySlots sem cancelled/rejected/completed/no_show');

assert.ok(rules.includes('slot_locks'), 'regra sem trava de horário');
assert.ok(rules.includes('hasPublicSlotLock'), 'pedido público sem exigir trava');
assert.ok(rules.includes('removeAll'), 'visitante poderia apagar entrada alheia');
assert.ok(
  publicBooking.includes('Esse horário acabou de ser reservado'),
  'página pública sem mensagem de corrida'
);
assert.ok(publicBooking.includes('ocupado'), 'página pública não mostra horário ocupado');
console.log('ok - regras e página pública com trava de horário');

console.log('Todos os testes locais de segurança passaram (salão fictício).');
