// Testes das regras do Firestore com SALÃO FICTÍCIO (emulador local).
//
// Como rodar (precisa de Java para o emulador do Firestore):
//   npm i -D @firebase/rules-unit-testing firebase-tools
//   npx firebase emulators:exec --only firestore "node --test tests/firestore.rules.test.mjs"
//
// Nenhum dado real: dono, profissional, visitante e salão são fictícios.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, runTransaction, writeBatch } from 'firebase/firestore';

const OWNER = 'dono-ficticio';
const OTHER = 'outro-usuario-ficticio';
const PRO_EMAIL = 'profissional@ficticio.example';
const SALON = OWNER; // salão = UID do dono

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'marcai-teste-ficticio',
    firestore: {
      rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
      host: '127.0.0.1',
      port: 8080
    }
  });

  // Semeia o salão fictício ignorando as regras (setup do teste).
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'salons', SALON, 'config', 'salon'), { name: 'Salão Fictício' });
    await setDoc(doc(db, 'salons', SALON, 'public_data', 'profile'), {
      config: { name: 'Salão Fictício' }, professionals: [], services: [], promotions: [], busySlots: []
    });
    await setDoc(doc(db, 'salons', SALON, 'financial', 'fin-1'), { amount: 100, description: 'fictício' });
    await setDoc(doc(db, 'salons', SALON, 'clients', 'cli-1'), { name: 'Cliente Fictícia', phone: '00000000000' });
    await setDoc(doc(db, 'salons', SALON, 'products', 'prod-1'), { name: 'Produto', costPrice: 10, sellingPrice: 20 });
    await setDoc(doc(db, 'salons', SALON, 'notifications', 'not-1'), { title: 'fictício' });
    await setDoc(doc(db, 'salons', SALON, 'professionals', 'pro-1'), {
      id: 'pro-1', name: 'Profissional Fictícia', email: PRO_EMAIL, commissionRate: 50
    });
    await setDoc(doc(db, 'professional_accounts', PRO_EMAIL), {
      salonId: SALON, proId: 'pro-1', email: PRO_EMAIL
    });
    await setDoc(doc(db, 'salons', SALON, 'appointments', 'apt-existente'), {
      id: 'apt-existente', clientName: 'Cliente Fictícia', status: 'confirmed'
    });
  });
});

after(async () => {
  await env.cleanup();
});

const visitorDb = () => env.unauthenticatedContext().firestore();
const ownerDb = () => env.authenticatedContext(OWNER, { email: 'dono@ficticio.example' }).firestore();
const otherDb = () => env.authenticatedContext(OTHER, { email: 'outro@ficticio.example' }).firestore();
const proDb = () => env.authenticatedContext('uid-profissional-ficticia', { email: PRO_EMAIL }).firestore();

const validRequest = (overrides = {}) => ({
  id: 'apt-pedido-1',
  clientName: 'Visitante Fictícia',
  clientPhone: '(00) 90000-0000',
  serviceId: 'srv-1',
  professionalId: 'pro-1',
  date: '2027-01-10',
  time: '10:00',
  durationMinutes: 60,
  price: 80,
  status: 'pending',
  origin: 'public',
  createdAt: '2027-01-01T12:00:00.000Z',
  ...overrides
});

// Trava de horário: pedido do visitante nasce junto com a entrada
// dele em slot_locks/{professionalId}__{date}, na mesma transação
// (mesmo desenho de createPublicAppointmentRequest no app).
const LOCK_ID = 'pro-1__2027-01-10';
const lockRef = (db) => doc(db, 'salons', SALON, 'slot_locks', LOCK_ID);
const entryFor = (apt) => ({
  appointmentId: apt.id,
  time: apt.time,
  durationMinutes: apt.durationMinutes,
  marginBeforeMinutes: 0,
  marginAfterMinutes: 0
});
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

async function bookAsVisitor(apt) {
  const db = visitorDb();
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(lockRef(db));
    const entries = snap.exists() ? snap.data().entries : [];
    const overlaps = entries.some(
      (e) =>
        toMin(e.time) < toMin(apt.time) + apt.durationMinutes &&
        toMin(apt.time) < toMin(e.time) + e.durationMinutes
    );
    if (overlaps) throw new Error('slot-taken');
    tx.set(lockRef(db), {
      professionalId: 'pro-1',
      date: '2027-01-10',
      entries: [...entries, entryFor(apt)]
    });
    tx.set(doc(db, 'salons', SALON, 'appointments', apt.id), apt);
  });
}

test('visitante lê só o documento público', async () => {
  await assertSucceeds(getDoc(doc(visitorDb(), 'salons', SALON, 'public_data', 'profile')));
});

test('visitante não lê financeiro, clientes, custo nem notificações', async () => {
  const db = visitorDb();
  await assertFails(getDoc(doc(db, 'salons', SALON, 'financial', 'fin-1')));
  await assertFails(getDoc(doc(db, 'salons', SALON, 'clients', 'cli-1')));
  await assertFails(getDoc(doc(db, 'salons', SALON, 'products', 'prod-1')));
  await assertFails(getDoc(doc(db, 'salons', SALON, 'notifications', 'not-1')));
  await assertFails(getDocs(collection(db, 'salons', SALON, 'appointments')));
  await assertFails(getDoc(doc(db, 'salons', SALON, 'config', 'salon')));
});

test('visitante cria pedido pending válido com trava de horário', async () => {
  await assertSucceeds(bookAsVisitor(validRequest()));
});

test('visitante não cria confirmed nem campo sensível extra', async () => {
  const db = visitorDb();
  await assertFails(setDoc(
    doc(db, 'salons', SALON, 'appointments', 'apt-pedido-2'),
    validRequest({ id: 'apt-pedido-2', status: 'confirmed' })
  ));
  await assertFails(setDoc(
    doc(db, 'salons', SALON, 'appointments', 'apt-pedido-3'),
    validRequest({ id: 'apt-pedido-3', commissionAmount: 999, isPaid: true })
  ));
  await assertFails(setDoc(
    doc(db, 'salons', SALON, 'appointments', 'apt-pedido-4'),
    validRequest({ id: 'apt-pedido-4', clientName: 'x'.repeat(500) })
  ));
});

test('visitante não altera nem apaga pedido existente', async () => {
  const db = visitorDb();
  await assertFails(updateDoc(doc(db, 'salons', SALON, 'appointments', 'apt-existente'), { status: 'cancelled' }));
  await assertFails(deleteDoc(doc(db, 'salons', SALON, 'appointments', 'apt-existente')));
});

test('segundo pedido no mesmo horário (sobreposto) não nasce', async () => {
  // 10:30 sobrepõe o pedido das 10:00–11:00: a transação lê a trava,
  // vê o conflito e nada é gravado.
  await assert.rejects(
    bookAsVisitor(validRequest({ id: 'apt-pedido-5', time: '10:30' })),
    /slot-taken/
  );
  const snap = await getDoc(doc(ownerDb(), 'salons', SALON, 'appointments', 'apt-pedido-5'));
  assert.equal(snap.exists(), false);
});

test('visitante não fura a trava nem apaga entrada alheia', async () => {
  const db = visitorDb();
  // Pedido sem entrada na trava: recusado.
  await assertFails(setDoc(
    doc(db, 'salons', SALON, 'appointments', 'apt-sem-trava'),
    validRequest({ id: 'apt-sem-trava', time: '12:00' })
  ));
  // Trocar a entrada do outro pela própria: recusado.
  const apt = validRequest({ id: 'apt-ladrao', time: '10:00' });
  const batch = writeBatch(db);
  batch.set(lockRef(db), {
    professionalId: 'pro-1', date: '2027-01-10', entries: [entryFor(apt)]
  });
  batch.set(doc(db, 'salons', SALON, 'appointments', apt.id), apt);
  await assertFails(batch.commit());
  // Entrada órfã, sem pedido correspondente: recusada.
  const orphan = writeBatch(db);
  orphan.set(lockRef(db), {
    professionalId: 'pro-1',
    date: '2027-01-10',
    entries: [
      entryFor(validRequest()),
      { appointmentId: 'apt-fantasma', time: '14:00', durationMinutes: 60, marginBeforeMinutes: 0, marginAfterMinutes: 0 }
    ]
  });
  await assertFails(orphan.commit());
  // Entrada com duração diferente do pedido: recusada.
  const mismatch = writeBatch(db);
  const apt2 = validRequest({ id: 'apt-divergente', time: '15:00', durationMinutes: 60 });
  mismatch.set(lockRef(db), {
    professionalId: 'pro-1',
    date: '2027-01-10',
    entries: [entryFor(validRequest()), { ...entryFor(apt2), durationMinutes: 30 }]
  });
  mismatch.set(doc(db, 'salons', SALON, 'appointments', apt2.id), apt2);
  await assertFails(mismatch.commit());
});

test('horário diferente (encostado no fim do outro) pode reservar', async () => {
  await assertSucceeds(bookAsVisitor(validRequest({ id: 'apt-pedido-6', time: '11:00' })));
});

test('visitante lê a trava (só horário) mas não lista nem apaga', async () => {
  const db = visitorDb();
  await assertSucceeds(getDoc(lockRef(db)));
  await assertFails(getDocs(collection(db, 'salons', SALON, 'slot_locks')));
  await assertFails(deleteDoc(lockRef(db)));
  await assertFails(updateDoc(lockRef(db), { entries: [] }));
});

test('cancelar libera a trava e o horário pode ser reservado de novo', async () => {
  // Dono cancela o pedido das 10:00 removendo a entrada na mesma
  // transação (desenho de saveAppointmentToFirestore).
  const db = ownerDb();
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(lockRef(db));
    const entries = snap.data().entries.filter((e) => e.appointmentId !== 'apt-pedido-1');
    tx.set(lockRef(db), { professionalId: 'pro-1', date: '2027-01-10', entries });
    tx.update(doc(db, 'salons', SALON, 'appointments', 'apt-pedido-1'), { status: 'cancelled' });
  });
  await assertSucceeds(bookAsVisitor(validRequest({ id: 'apt-pedido-7', time: '10:00' })));
});

test('dono acessa o próprio salão inteiro', async () => {
  const db = ownerDb();
  await assertSucceeds(getDoc(doc(db, 'salons', SALON, 'financial', 'fin-1')));
  await assertSucceeds(getDocs(collection(db, 'salons', SALON, 'clients')));
  await assertSucceeds(updateDoc(doc(db, 'salons', SALON, 'appointments', 'apt-existente'), { status: 'completed' }));
  await assertSucceeds(setDoc(doc(db, 'salons', SALON, 'public_data', 'profile'), { config: { name: 'Salão Fictício' } }));
});

test('outro usuário não acessa salão alheio', async () => {
  const db = otherDb();
  await assertFails(getDoc(doc(db, 'salons', SALON, 'financial', 'fin-1')));
  await assertFails(getDocs(collection(db, 'salons', SALON, 'appointments')));
  await assertFails(setDoc(doc(db, 'salons', SALON, 'products', 'prod-2'), { name: 'invasão fictícia' }));
});

test('profissional vinculado acessa; sem vínculo, não', async () => {
  await assertSucceeds(getDocs(collection(proDb(), 'salons', SALON, 'appointments')));
  // E-mail sem vínculo/profissional cadastrado não entra.
  const stranger = env.authenticatedContext('uid-estranha', { email: 'estranha@ficticio.example' }).firestore();
  await assertFails(getDocs(collection(stranger, 'salons', SALON, 'appointments')));
});

test('ninguém se auto-vincula a salão alheio', async () => {
  const db = otherDb();
  await assertFails(setDoc(doc(db, 'professional_accounts', 'outro@ficticio.example'), {
    salonId: SALON, proId: 'pro-1', email: 'outro@ficticio.example'
  }));
  // Dono cria o vínculo do profissional dele.
  await assertSucceeds(setDoc(doc(ownerDb(), 'professional_accounts', 'nova@ficticio.example'), {
    salonId: SALON, proId: 'pro-2', email: 'nova@ficticio.example'
  }));
});

test('demo_data e caminhos desconhecidos ficam fechados', async () => {
  await assertFails(getDoc(doc(visitorDb(), 'demo_data', 'demo', 'financial', 'fin-1')));
  await assertFails(getDoc(doc(ownerDb(), 'qualquer', 'coisa')));
  assert.ok(true);
});
