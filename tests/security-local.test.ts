// Testes locais de segurança (sem emulador, sem dado real):
// 1. documento público não vaza custo/comissão/telefone/token;
// 2. pedido público nasce 'pending' sem WhatsApp de confirmado;
// 3. regras não têm mais "allow read, write: if true";
// 4. servidor exige token nas rotas do WhatsApp;
// 5. convite de profissional: token forte, só hash no banco, link
//    com token no fragmento, sem auto-cadastro liberando acesso.
// Rodar: npm run test:security
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPublicSalonProfile } from '../src/utils/firebaseSync';
import { moneyTextFromDigits, moneyValueFromDigits, moneyTextFromValue, integerValueFromDigits } from '../src/utils/numericInput';
import {
  generateInviteToken,
  hashInviteToken,
  buildInviteUrl,
  parseInviteTokenFromHash,
  inviteExpiryDate,
  INVITE_TTL_DAYS
} from '../src/utils/proInvite';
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

const {
  appointmentFreesSlot,
  canConfirmAppointment,
  canRejectAppointment,
  canTransitionAppointmentStatus
} = await import('../src/utils/appointmentStatus');
const { buildWhatsAppMessage } = await import('../src/utils/whatsappUtils');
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


const server = readFileSync(new URL('../server.ts', import.meta.url), 'utf8');
assert.ok(server.includes('MARCAI_WHATSAPP_SERVER_TOKEN'), 'servidor sem token de ambiente');
for (const route of ['send', 'status', 'qr', 'pair-code', 'logout']) {
  assert.ok(server.includes(`'/api/whatsapp/${route}'`), `rota ${route} fora do token`);
}
console.log('ok - rotas do WhatsApp exigem token do servidor');


// --- Convite de profissional ---
const token1 = generateInviteToken();
const token2 = generateInviteToken();
assert.equal(token1.length, 43, 'token de 32 bytes em base64url tem 43 caracteres');
assert.match(token1, /^[A-Za-z0-9_-]+$/, 'token só com caracteres seguros de URL');
assert.notEqual(token1, token2, 'tokens gerados não se repetem');
const hash1 = await hashInviteToken(token1);
assert.match(hash1, /^[0-9a-f]{64}$/, 'hash SHA-256 em hex');
assert.equal(hash1, await hashInviteToken(token1), 'hash é determinístico');
assert.notEqual(hash1, token1, 'o que vai ao banco não é o token');
assert.equal(INVITE_TTL_DAYS, 7);
assert.equal(
  inviteExpiryDate(new Date('2027-01-01T00:00:00Z')).toISOString(),
  '2027-01-08T00:00:00.000Z',
  'convite expira em 7 dias'
);
const inviteUrl = buildInviteUrl('https://exemplo.invalid', 'salao-ficticio', token1);
assert.ok(inviteUrl.includes('#convite=' + token1), 'token vai no fragmento');
assert.ok(!inviteUrl.split('#')[0].includes(token1), 'token fora da query');
assert.equal(parseInviteTokenFromHash('#convite=' + token1), token1);
assert.equal(parseInviteTokenFromHash('#convite=curto'), null);
assert.equal(parseInviteTokenFromHash(''), null);
assert.equal(parseInviteTokenFromHash('#agendamento'), null);
console.log('ok - convite: token forte, só hash, 7 dias, token no fragmento');

assert.ok(rules.includes('professional_invites'), 'regras sem coleção de convites');
assert.ok(rules.includes('getAfter'), 'aceite não é atômico nas regras');
assert.ok(rules.includes('email_verified'), 'aceite não exige e-mail verificado');
assert.ok(rules.includes("resource.data.expiresAt > request.time"), 'regras não conferem expiração');
assert.ok(rules.includes("status == 'pending'"), 'regras não conferem uso único');
const proJoin = readFileSync(new URL('../src/components/ProJoinView.tsx', import.meta.url), 'utf8');
assert.ok(proJoin.includes('acceptProfessionalInvite'), 'tela de convite não usa o aceite seguro');
assert.ok(!proJoin.includes('marcat_pro_invite'), 'tela de convite ainda confia em localStorage');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
assert.ok(!app.includes('marcat_pro_invite'), 'App ainda confia em convite no localStorage');
assert.ok(!/(?<!un)linkProfessionalAccount\(/.test(app), 'App ainda vincula profissional sem aceite');
const settings = readFileSync(new URL('../src/components/SalonSettingsModal.tsx', import.meta.url), 'utf8');
assert.ok(!settings.includes('view=pro-join'), 'configurações ainda geram link genérico de convite');
console.log('ok - sem auto-cadastro: vínculo só no aceite do convite');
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


// Recusa (item 4) libera a trava (item 5) pela função central:
// salvar 'rejected' não gera entrada e remove a existente na mesma
// transação; e a agenda só avisa no WhatsApp depois de salvar.
const firebaseSync = readFileSync(new URL('../src/utils/firebaseSync.ts', import.meta.url), 'utf8');
assert.ok(firebaseSync.includes('const newEntry = slotLockEntryFor(apt)'), 'salvamento central sem entrada da trava');
assert.ok(firebaseSync.includes('withoutAppointmentEntry(lock.data?.entries || [], apt.id)'), 'salvamento central não remove entrada antiga');
assert.equal(slotLockEntryFor({ ...baseApt, status: 'rejected' }), null, 'recusado gerou entrada na trava');
assert.ok(agenda.includes('await onUpdateAppointment(updated)'), 'agenda decide sem aguardar salvamento');
assert.ok(
  agenda.indexOf('await onUpdateAppointment(updated)') < agenda.indexOf("notifyClientDecision(updated, 'confirmation')"),
  'WhatsApp de confirmado antes de salvar'
);
console.log('ok - recusa libera a trava e WhatsApp só depois de salvar');
const { findShortages, aggregateItems, saleTxId, alreadyDeducted, alreadyReturned } =
  await import('../src/utils/stockDeduction');
const prodFicticio = [{ id: 'prod-1', name: 'Produto Fictício', stock: 2 }] as any;
assert.equal(findShortages(prodFicticio, [{ productId: 'prod-1', productName: 'Produto Fictício', quantity: 3, unitPrice: 10 }]).length, 1);
assert.equal(findShortages(prodFicticio, [
  { productId: 'prod-1', productName: 'Produto Fictício', quantity: 1, unitPrice: 10 },
  { productId: 'prod-1', productName: 'Produto Fictício', quantity: 1, unitPrice: 10 }
]).length, 0);
assert.equal(aggregateItems([
  { productId: 'prod-1', productName: 'P', quantity: 1, unitPrice: 10 },
  { productId: 'prod-1', productName: 'P', quantity: 2, unitPrice: 10 }
])[0].quantity, 3);
assert.equal(saleTxId('apt-1', 'prod-1'), 'st-sale-apt-1-prod-1');
assert.ok(alreadyDeducted({ id: 'apt-1', stockDeductedAt: '2027-01-01' } as any, []));
assert.ok(!alreadyReturned({ id: 'apt-1' } as any, []));
console.log('ok - baixa de estoque: sem negativo, agregada e idempotente');

// Página pública: validação do cliente, horário passado e cupom
// que deixa de valer ao trocar de serviço (salão fictício).
const { validateBookingClient, isPastSlot, couponProblem, addDaysStr } =
  await import('../src/utils/publicBooking');
assert.deepEqual(validateBookingClient('Maria Fictícia', '(11) 99999-8888', ''), {});
assert.ok(validateBookingClient('M', '(11) 99999-8888').name, 'nome de 1 letra passou');
assert.ok(validateBookingClient('Maria Fictícia', '99999-8888').phone, 'telefone sem DDD passou');
assert.ok(validateBookingClient('Maria Fictícia', '(11) 89999-8888').phone, 'celular sem 9 passou');
assert.ok(validateBookingClient('Maria Fictícia', '(11) 99999-8888', 'maria@').email, 'e-mail inválido passou');
const agoraFicticio = new Date(2027, 0, 10, 14, 30);
assert.ok(isPastSlot('2027-01-10', '14:30', agoraFicticio), 'horário de agora não é passado');
assert.ok(isPastSlot('2027-01-09', '23:00', agoraFicticio), 'ontem não é passado');
assert.ok(!isPastSlot('2027-01-10', '15:00', agoraFicticio), 'horário futuro marcado passado');
assert.equal(addDaysStr('2027-01-31', 1), '2027-02-01');
const cupomFicticio = {
  id: 'promo-1', code: 'FICTICIO10', active: true, discountType: 'percentage',
  discountValue: 10, applicableServiceIds: ['srv-1'], validUntil: '2027-12-31'
} as any;
const srvFicticio = { id: 'srv-1', price: 80 } as any;
assert.equal(couponProblem(cupomFicticio, srvFicticio, '2027-01-10'), null);
assert.ok(couponProblem(cupomFicticio, { id: 'srv-2', price: 80 } as any, '2027-01-10'), 'cupom valeu em serviço fora da lista');
assert.ok(couponProblem(cupomFicticio, srvFicticio, '2028-01-01'), 'cupom vencido valeu');
console.log('ok - página pública valida cliente, horário passado e cupom por serviço');

// Teste profundo 02/01/2027: vínculo serviço↔profissional, estoque
// inicial sem dobrar e devolução ao excluir lançamento/agendamento.
const appTsx = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const servicesPage = readFileSync(new URL('../src/app/ServicesPage.tsx', import.meta.url), 'utf8');
const inventoryView = readFileSync(new URL('../src/components/InventoryView.tsx', import.meta.url), 'utf8');
assert.ok(servicesPage.includes('professionals: Professional[]'), 'ServicesPage sem professionals');
assert.ok(appTsx.includes('professionals={professionals}'), 'App não passa professionals à tela de Serviços');
assert.ok(inventoryView.includes("'adjustment',"), 'estoque inicial dobraria com entrada');
assert.ok(appTsx.includes('returnStockForAppointment(apt, \'por exclusão do lançamento de venda\')'), 'excluir lançamento não devolve estoque');
assert.ok(appTsx.includes('returnStockForAppointment(aptToDelete'), 'excluir agendamento não devolve estoque');
assert.ok(alreadyReturned({ id: 'apt-1', stockReturnedAt: '2027-01-02' } as any, []), 'devolução duplicaria');
console.log('ok - vínculo de profissionais, estoque inicial e devolução única');

// EAN duplicado não sobrescreve produto existente (02/01/2027).
const { findDuplicateProductByBarcode } = await import('../src/utils/productDuplicate');
const granado = { id: 'prod-7896512904621', name: 'Sabonete Granado', sku: '7896512904621' } as any;
const legado = { id: 'prod-7890000000000', name: 'Legado', sku: 'OUTRO' } as any;
assert.equal(findDuplicateProductByBarcode([granado], '7896512904621')?.name, 'Sabonete Granado');
assert.equal(findDuplicateProductByBarcode([legado], '7890000000000')?.name, 'Legado', 'EAN só no id não achou');
assert.equal(findDuplicateProductByBarcode([granado], '7896512904621', granado.id), null, 'editar o próprio mantendo EAN bloqueou');
assert.equal(findDuplicateProductByBarcode([granado], '7891111111111'), null);
const productModal = readFileSync(new URL('../src/components/ProductFormModal.tsx', import.meta.url), 'utf8');
assert.ok(productModal.includes('Já existe produto com esse código de barras'), 'modal sem aviso de duplicado');
assert.ok(appTsx.includes('findDuplicateProductByBarcode(products, prod.sku'), 'App sem trava de duplicado');
console.log('ok - EAN duplicado bloqueia sem sobrescrever');


// Busca EAN em cadeia: bases brasileiras opcionais normalizam e a
// UPCitemdb (cota grátis) só entra se as bases abertas não acharem.
const { parseSi5Product, parseCosmosProduct } = await import('../src/lib/products/providers/brazilianCatalogs');
// Formato REAL da SI5: produto=nome (string), marca/categoria strings, imagem_url.
const si5 = parseSi5Product({ codbar: '7890000000000', produto: 'Pomada Teste 100g', marca: 'MARCA TESTE', categoria: 'COSMETICOS', imagem_url: 'https://exemplo.invalid/f.webp' }, '7890000000000');
assert.equal(si5?.name?.includes('Pomada'), true); assert.equal(si5?.brand, 'MARCA TESTE'); assert.equal(si5?.source, 'si5_global');
assert.ok(si5?.imageUrl?.includes('f.webp'));
const rotaBr = readFileSync(new URL('../api/products/lookup-br.ts', import.meta.url), 'utf8');
assert.ok(!rotaBr.includes("from '../../src/"), 'rota lookup-br importando de src quebra na Vercel (ESM sem extensao)');
const cosmos = parseCosmosProduct({ description: 'SABONETE TESTE 90G', brand: { name: 'TESTE' }, thumbnail: 'https://exemplo.invalid/t.jpg', net_weight: 90 }, '7890000000000');
assert.equal(cosmos?.brand, 'TESTE'); assert.equal(cosmos?.size, 90);
assert.equal(parseSi5Product({}, '7890000000000'), null);
const lookupTs = readFileSync(new URL('../src/lib/products/lookup.ts', import.meta.url), 'utf8');
assert.ok(lookupTs.includes('/api/products/lookup-br'), 'cadeia sem bases brasileiras');
assert.ok(lookupTs.indexOf('lookupUPCitemdb(barcode') > lookupTs.indexOf('openResults.length === 0'), 'UPCitemdb fora da reserva');
const modalBusca = readFileSync(new URL('../src/components/ProductFormModal.tsx', import.meta.url), 'utf8');
assert.ok(modalBusca.includes('searchProductsByKeyword(raw)'), 'busca por nome sem reserva no navegador');
console.log('ok - busca EAN em cadeia com bases brasileiras opcionais');

// Câmera do leitor: sem selfie, macro alternável (02/01/2027).
const { filterRearCameras, sortRearCameras, pickMacroCamera, pickMainCamera, cameraLabel } = await import('../src/lib/products/cameraDevices');
const cams = [
  { deviceId: 'front', label: 'Front Camera' },
  { deviceId: 'main', label: 'Back Camera' },
  { deviceId: 'macro', label: 'Macro Camera' },
  { deviceId: 'uw', label: 'Ultra Wide Camera' },
] as any[];
assert.deepEqual(filterRearCameras(cams).map((d:any)=>d.deviceId), ['main','macro','uw'], 'selfie ficou na lista');
assert.equal(pickMacroCamera(filterRearCameras(cams), 'main')?.deviceId, 'macro');
assert.equal(pickMainCamera(filterRearCameras(cams))?.deviceId, 'main');
assert.ok(cameraLabel(cams[2], 1).includes('Macro'));
const semRotulo = [{deviceId:'a',label:'camera2 0, facing back'},{deviceId:'b',label:'camera2 2, facing back'}] as any[];
assert.equal(pickMacroCamera(semRotulo, 'a')?.deviceId, 'b', 'sem rótulo macro, botão não alterna de lente');
const scanner = readFileSync(new URL('../src/components/BarcodeScanner.tsx', import.meta.url), 'utf8');
const rotulosReais = [
  { deviceId: 'f1', label: 'Câmera Frontal (camera 1, facing front)' },
  { deviceId: 'f3', label: 'camera 3, facing front' },
  { deviceId: 'cap', label: 'camera2 1', getCapabilities: () => ({ facingMode: ['user'] }) },
  { deviceId: 'main2', label: 'camera2 0, facing back', getCapabilities: () => ({ facingMode: ['environment'] }) },
  { deviceId: 'uw2', label: 'camera2 2, facing back' },
] as any[];
assert.deepEqual(filterRearCameras(rotulosReais).map((d:any)=>d.deviceId), ['main2','uw2'], 'frontal por rótulo real/capabilities ficou na lista');
assert.equal(cameraLabel(rotulosReais[3], 0), 'Principal');
assert.ok(!/🤳|📷/.test(cameraLabel(rotulosReais[4], 1)), 'rótulo de lente com emoji');
assert.ok(scanner.includes('filterRearCameras'), 'scanner sem filtro de traseiras');
assert.ok(scanner.includes('handleToggleMacro'), 'scanner sem botão macro');
assert.ok(!scanner.includes('Câmera Frontal'), 'scanner ainda oferece frontal');
console.log('ok - câmera sem selfie, com macro alternável');

// Hover de linha de tabela legível nos dois temas (print estoque 02/01/2027):
// nada de hover claro com opacidade sem variante escura.
for (const f of ['../src/components/InventoryView.tsx', '../src/components/FinancialView.tsx', '../src/components/ProfessionalPanel.tsx']) {
  const txt = readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const linha of txt.split('\n').filter((l) => l.includes('<tr') && l.includes('hover:'))) {
    assert.ok(linha.includes('dark:hover:'), f + ' linha de tabela sem hover escuro: ' + linha.trim());
  }
}
const cssTema = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
assert.ok(cssTema.includes('.dark .hover\\:bg-slate-50\\/80:hover'), 'CSS sem tradução do hover com opacidade no escuro');
console.log('ok - hover de tabelas legível nos dois temas');

// Campos numéricos: máscara de banco e quantidade sem zero preso.
assert.equal(moneyTextFromDigits('1'), '0,01');
assert.equal(moneyTextFromDigits('123'), '1,23');
assert.equal(moneyTextFromDigits('12345'), '123,45');
assert.equal(moneyTextFromDigits('123456'), '1.234,56');
assert.equal(moneyTextFromDigits(''), '');
assert.equal(moneyValueFromDigits('123'), 1.23);
assert.equal(moneyValueFromDigits(''), '');
assert.equal(moneyTextFromValue(45), '45,00');
assert.equal(moneyTextFromValue(0), '0,00');
assert.equal(integerValueFromDigits('007'), 7);
assert.equal(integerValueFromDigits(''), '');
const produtoForm = readFileSync(new URL('../src/components/ProductFormModal.tsx', import.meta.url), 'utf8');
assert.ok(produtoForm.includes('<MoneyInput'), 'produto sem máscara de banco no preço');
assert.ok(produtoForm.includes('<IntegerInput'), 'produto sem quantidade sem zero preso');
assert.ok(!produtoForm.includes('type="number"'), 'produto ainda com campo numérico antigo');
console.log('ok - campos de valor/quantidade com máscara de banco');

// Foto inventada do Unsplash nunca é foto de produto (print loção 02/01/2027):
// cadastro antigo abre sem foto, busca/salvamento/exibição limpam o campo.
const { sanitizeProductImageUrl, sanitizeProductImage } = await import('../src/lib/products/productImage');
assert.equal(sanitizeProductImageUrl('https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=500'), '');
assert.equal(sanitizeProductImageUrl('https://images.unsplash.com/photo-x'), '');
assert.equal(sanitizeProductImageUrl('https://cdn.exemplo.com/produto.jpg'), 'https://cdn.exemplo.com/produto.jpg');
assert.equal(sanitizeProductImageUrl(''), '');
assert.equal(sanitizeProductImage({ id: '1', imageUrl: 'https://images.unsplash.com/photo-x' }).imageUrl, '');
for (const f of ['../src/components/ProductFormModal.tsx','../src/components/InventoryView.tsx','../src/utils/firebaseSync.ts','../src/lib/products/lookup.ts','../src/lib/products/search.ts','../api/products/lookup-br.ts']) {
  const txt = readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.ok(txt.includes('sanitizeProductImage') || txt.includes('cleanImageUrl'), f + ' sem bloqueio de foto Unsplash');
}
console.log('ok - foto Unsplash bloqueada como foto de produto');

// Leitor legível no tema claro (print 02/01/2027): Macro/Lente brancos
// sobre o visor, zoom abaixo sem cobrir a dica.
assert.ok(scanner.includes('keep-dark relative bg-black'), 'visor sem isolamento do tema claro');
assert.ok(scanner.includes("'bg-white text-slate-950 hover:bg-amber-100'"), 'botão Macro/Lente sem fundo claro legível');
assert.ok(!scanner.includes("'bg-slate-950/90 text-white'"), 'botão do visor ainda escuro com texto apagado no claro');
assert.ok(scanner.includes('pb-20'), 'dica do visor sem respiro acima do zoom');
assert.ok(scanner.includes('bottom-3 left-1/2 -translate-x-1/2'), 'zoom fora do rodapé do visor');
// Aviso "Aponte para o código..." branco forte e maior sobre preto
// translúcido, protegido da tradução de tema nos dois temas.
assert.ok(scanner.includes('scanner-hint keep-dark'), 'aviso do visor sem classe de contraste própria');
assert.ok(scanner.includes('text-sm sm:text-base font-extrabold'), 'aviso do visor pequeno/apagado');
assert.ok(!scanner.includes('text-[11px] font-medium text-amber-300'), 'aviso do visor ainda âmbar pequeno');
const cssAviso = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
assert.ok(cssAviso.includes('.scanner-hint {') && cssAviso.includes('background-color: rgb(0 0 0 / .8) !important'), 'aviso do visor sem fundo preto translúcido garantido');
assert.ok(cssAviso.includes('.scanner-hint span { color: #fff !important; }'), 'aviso do visor sem texto branco garantido');
assert.ok(scanner.includes('scanner-error') && cssAviso.includes('.scanner-error { color: #fff !important; }'), 'erro da câmera apagado sobre o visor preto');
console.log('ok - leitor com contraste e zoom sem sobrepor a dica');

// Varredura de contraste claro/escuro (pedido do Ton 02/01/2027):
// tradução dos dois temas presente e nenhuma classe de cor inválida.
const cssContraste = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
for (const regra of [
  '.dark .bg-rose-50', '.dark .bg-blue-50', '.dark .bg-slate-200',
  '.dark .text-rose-700', '.dark .text-purple-600', '.dark .text-slate-400',
  '.dark .hover\\:text-slate-900:hover',
  'html:not(.dark) .text-slate-300:not(.keep-dark)',
  'html:not(.dark) .text-amber-400:not(.keep-dark)',
  'html:not(.dark) .text-emerald-400:not(.keep-dark)',
]) {
  assert.ok(cssContraste.includes(regra), 'CSS sem regra de contraste: ' + regra);
}
assert.ok(/\.bg-amber-500[^}]*\.text-slate-950[^}]*color: var\(--color-slate-950\)/.test(cssContraste),
  'texto escuro sobre âmbar clareando no tema escuro');
for (const f of ['ApiStatusIndicator', 'PwaInstallModal', 'LoyaltyCard']) {
  const txt = readFileSync(new URL('../src/components/' + f + '.tsx', import.meta.url), 'utf8');
  assert.ok(!/(slate|amber)-850/.test(txt), f + ' com classe de cor inválida 850 (sem cor)');
}
console.log('ok - contraste claro/escuro varrido, sem classe de cor inválida');

// Nome visível pedido pelo dono: Estoque e Vendas, sem PDV no app.
for (const f of ['../src/App.tsx','../src/components/Navbar.tsx','../src/components/DashboardView.tsx','../src/components/InventoryView.tsx','../src/components/LandingOverview.tsx','../src/components/ProductFormModal.tsx']) {
  const txt = readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.ok(!txt.includes('PDV'), f + ' ainda mostra PDV');
}
assert.ok(readFileSync(new URL('../src/components/Navbar.tsx', import.meta.url), 'utf8').includes("label: 'Estoque e Vendas'"), 'menu sem Estoque e Vendas');
console.log('ok - Estoque e Vendas sem PDV visível');

// Recibo da venda (pedido do Ton 02/01/2027): sucesso abre
// "Venda realizada" com imprimir/compartilhar; erro mantém a janela.
const { buildSaleReceiptText, paymentMethodLabel } = await import('../src/utils/saleReceipt');
const textoRecibo = buildSaleReceiptText({
  saleId: 'venda-123',
  salonName: 'Salão TESTE',
  clientName: 'Cliente TESTE',
  items: [{ name: 'Produto TESTE', qty: 2, unitPrice: 45 }],
  total: 90,
  paymentMethod: 'pix',
  soldAt: new Date(2027, 0, 2, 15, 30)
});
assert.ok(textoRecibo.includes('Salão TESTE') && textoRecibo.includes('2x Produto TESTE'));
assert.ok(textoRecibo.includes('90,00') && textoRecibo.includes('PIX'));
assert.equal(paymentMethodLabel('cash'), 'Dinheiro');
const estoqueTxt = readFileSync(new URL('../src/components/InventoryView.tsx', import.meta.url), 'utf8');
assert.ok(estoqueTxt.includes('Venda realizada') && estoqueTxt.includes('recibo-venda'));
assert.ok(estoqueTxt.includes('Recibo da venda') && !estoqueTxt.includes('Comprovante'),
  'recibo ainda chamado de comprovante');
assert.ok(textoRecibo.includes('Recibo da venda') && !textoRecibo.includes('Comprovante'));
assert.ok(estoqueTxt.includes('Imprimir') && estoqueTxt.includes('Compartilhar imagem') && estoqueTxt.includes('Compartilhar PDF') && estoqueTxt.includes('Texto no WhatsApp') && estoqueTxt.includes('Nova venda'));
assert.ok(estoqueTxt.includes('if (!result.ok)') && estoqueTxt.includes('setPosSaleError(result.error)'),
  'erro de venda fechando a janela ou limpando o carrinho');
const appTxt = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
assert.ok(appTxt.includes('return { ok: false, error }') && appTxt.includes('return { ok: true, saleId, total: totalSale }'));
assert.ok(readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').includes('#recibo-venda'),
  'impressão sem isolar o recibo');
const { buildReceiptPdf, receiptFileName } = await import('../src/utils/receiptFile');
const pdfTeste = buildReceiptPdf(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 640, 800);
assert.equal(pdfTeste.type, 'application/pdf');
const pdfTxt = Buffer.from(await pdfTeste.arrayBuffer()).toString('latin1');
assert.ok(pdfTxt.startsWith('%PDF-1.4') && pdfTxt.includes('/DCTDecode') && pdfTxt.includes('%%EOF'));
assert.equal(receiptFileName({ saleId: 'venda/123' } as never, 'png'), 'recibo-venda123.png');
console.log('ok - recibo da venda com imprimir/compartilhar imagem e PDF, erro mantém janela');

// Categoria acompanha o produto achado na busca automática, sem
// chutar "cabelo" e sem sobrescrever escolha manual.
const { inferProductCategory } = await import('../src/lib/products/category');
assert.equal(inferProductCategory('Geral', 'Sabonete Francis Baby'), 'skincare');
assert.equal(inferProductCategory('', 'Loção Hidratante Corporal Suavity Aveia'), 'skincare');
assert.equal(inferProductCategory('', 'Kit Lola Shampoo 250ml Condicionador 250ml'), 'cabelo');
assert.equal(inferProductCategory('', 'Óleo para Barba 30ml'), 'barba');
assert.equal(inferProductCategory('', 'Esmalte Vermelho 8ml'), 'unhas');
assert.equal(inferProductCategory('skincare', 'Produto Qualquer'), 'skincare');
assert.equal(inferProductCategory('Geral', 'Produto Sem Pista 100g'), null,
  'sem pista tem que manter a categoria da tela, não chutar cabelo');
assert.equal(inferProductCategory('', ''), null);
const formTxt = readFileSync(new URL('../src/components/ProductFormModal.tsx', import.meta.url), 'utf8');
assert.ok(formTxt.includes('categoryTouchedRef.current = true'),
  'escolha manual de categoria não marcada');
assert.ok(formTxt.includes('if (categoryTouchedRef.current) return;'),
  'busca automática sobrescrevendo categoria manual');
assert.equal((formTxt.match(/applyFoundCategory\(/g) || []).length, 3,
  'categoria não aplicada nos 3 caminhos de busca (código, nome, câmera)');
console.log('ok - categoria acompanha busca automática sem sobrescrever escolha manual');

// Venda Rápida da tela inicial abre direto a janela de venda.
assert.ok(appTxt.includes("setAutoOpenSale(true); setCurrentTab('inventory')"),
  'Venda Rápida só abre o estoque, sem intenção de venda');
assert.ok(estoqueTxt.includes('if (!autoOpenSale) return;') && estoqueTxt.includes('setIsPosModalOpen(true)'),
  'estoque não abre a janela de venda pela intenção');
assert.ok(estoqueTxt.includes('onAutoOpenSaleConsumed?.()'),
  'intenção de venda não é consumida (reabriria ao voltar)');
console.log('ok - Venda Rápida abre direto a janela de venda');

console.log('Todos os testes locais de segurança passaram (salão fictício).');
