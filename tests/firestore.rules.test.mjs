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
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';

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

test('visitante cria pedido pending válido', async () => {
  await assertSucceeds(
    setDoc(doc(visitorDb(), 'salons', SALON, 'appointments', 'apt-pedido-1'), validRequest())
  );
});

test('visitante não cria confirmed nem campo sensível extra', async () => {
  const db = visitorDb();
  await assertFails(setDoc(
    doc(db, 'salons', SALON, 'appointments', 'apt-pedido-2'),
    validRequest({ id: 'apt-pedido-2', status: 'confirmed' })
  ));
  await assertFails(setDoc(
    doc(db, 'salons', SALON, 'appointments', 'apt-pedido-rejected'),
    validRequest({ id: 'apt-pedido-rejected', status: 'rejected' })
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

test('dono confirma pedido pending uma vez só', async () => {
  const db = ownerDb();
  const ref = doc(db, 'salons', SALON, 'appointments', 'apt-decidir-confirmar');
  await assertSucceeds(setDoc(ref, validRequest({ id: 'apt-decidir-confirmar' })));
  await assertSucceeds(updateDoc(ref, { status: 'confirmed', decidedAt: '2027-01-01T13:00:00.000Z' }));
  // Confirmado não vira recusado nem volta para pending.
  await assertFails(updateDoc(ref, { status: 'rejected' }));
  await assertFails(updateDoc(ref, { status: 'pending' }));
});

test('dono recusa pedido pending uma vez só; recusado não muda mais', async () => {
  const db = ownerDb();
  const ref = doc(db, 'salons', SALON, 'appointments', 'apt-decidir-recusar');
  await assertSucceeds(setDoc(ref, validRequest({ id: 'apt-decidir-recusar' })));
  await assertSucceeds(updateDoc(ref, {
    status: 'rejected',
    decidedAt: '2027-01-01T13:00:00.000Z',
    rejectionReason: 'motivo fictício'
  }));
  await assertFails(updateDoc(ref, { status: 'confirmed' }));
  await assertFails(updateDoc(ref, { status: 'scheduled' }));
  await assertFails(updateDoc(ref, { status: 'cancelled' }));
  // Editar campo sem mudar o status continua permitido.
  await assertSucceeds(updateDoc(ref, { notes: 'obs fictícia' }));
});

test('finalizado não muda de status nem é criado como rejected', async () => {
  const db = ownerDb();
  const ref = doc(db, 'salons', SALON, 'appointments', 'apt-finalizado');
  await assertSucceeds(setDoc(ref, validRequest({ id: 'apt-finalizado', status: 'scheduled' })));
  await assertSucceeds(updateDoc(ref, { status: 'completed' }));
  await assertFails(updateDoc(ref, { status: 'confirmed' }));
  await assertFails(updateDoc(ref, { status: 'rejected' }));
  await assertFails(setDoc(
    doc(db, 'salons', SALON, 'appointments', 'apt-criado-recusado'),
    validRequest({ id: 'apt-criado-recusado', status: 'rejected' })
  ));
});

test('demo_data e caminhos desconhecidos ficam fechados', async () => {
  await assertFails(getDoc(doc(visitorDb(), 'demo_data', 'demo', 'financial', 'fin-1')));
  await assertFails(getDoc(doc(ownerDb(), 'qualquer', 'coisa')));
  assert.ok(true);
});
