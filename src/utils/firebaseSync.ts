import {
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  onSnapshot,
  getDoc,
  query,
  where,
  writeBatch,
  serverTimestamp,
  Timestamp,
  runTransaction
} from 'firebase/firestore';
import {
  isOccupyingStatus,
  slotLockDocId,
  slotLockEntryFor,
  findSlotConflict,
  withoutAppointmentEntry,
  SlotTakenError,
  SlotLockDoc,
  SlotLockEntry
} from './slotLock';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeProductImage, sanitizeProductImageUrl } from '../lib/products/productImage';
import { EMPTY_SALON_CONFIG } from './storage';
import {
  generateInviteToken,
  hashInviteToken,
  inviteExpiryDate,
  buildInviteUrl,
  ProfessionalInvite
} from './proInvite';
import {
  SalonConfig,
  Professional,
  Service,
  Product,
  Appointment,
  FinancialRecord,
  Client,
  StockTransaction,
  Promotion,
  NotificationItem,
  NotificationSettings,
  PublicSalonProfile,
  PublicBusySlot
} from '../types';
import {
  INITIAL_SALON_CONFIG,
  INITIAL_PROFESSIONALS,
  INITIAL_SERVICES,
  INITIAL_PRODUCTS,
  INITIAL_APPOINTMENTS,
  INITIAL_FINANCIAL_RECORDS,
  INITIAL_CLIENTS,
  INITIAL_STOCK_TRANSACTIONS,
  INITIAL_PROMOTIONS
} from '../data/mockData';

// Firestore collection paths
const PATHS = {
  CONFIG: 'config',
  PROFESSIONALS: 'professionals',
  SERVICES: 'services',
  PRODUCTS: 'products',
  APPOINTMENTS: 'appointments',
  FINANCIAL: 'financial',
  CLIENTS: 'clients',
  STOCK_TX: 'stockTransactions',
  PROMOTIONS: 'promotions',
  NOTIFICATIONS: 'notifications',
  PUSH_SUBSCRIPTIONS: 'push_subscriptions',
  NOTIFICATION_SETTINGS: 'notification_settings',
  PUBLIC_DATA: 'public_data',
  SLOT_LOCKS: 'slot_locks'
};

const isDemoSalon = (salonId: string) => !salonId || salonId === 'demo' || salonId === 'default';

const getCol = (salonId: string, pathName: string) => {
  const isDemo = !salonId || salonId === 'demo' || salonId === 'default';
  if (isDemo) {
    return collection(db, 'demo_data', 'demo', pathName);
  }
  return collection(db, 'salons', salonId, pathName);
};

const getDocRef = (salonId: string, pathName: string, docId: string) => {
  const isDemo = !salonId || salonId === 'demo' || salonId === 'default';
  if (isDemo) {
    return doc(db, 'demo_data', 'demo', pathName, docId);
  }
  return doc(db, 'salons', salonId, pathName, docId);
};


// ============================================================
// PÁGINA PÚBLICA (visitante sem login)
// O visitante lê SOMENTE salons/{id}/public_data/profile e só
// cria pedido 'pending' validado em appointments. Nada de
// financeiro, clientes, custo, comissão ou token no aparelho dele.
// ============================================================

function sanitizePublicConfig(config: SalonConfig): SalonConfig {
  const pixEnabled = config.pixEnabledForBooking !== false && Boolean(config.pixKey?.trim());
  return {
    name: config.name || '',
    slogan: config.slogan || '',
    phone: config.phone || '',
    whatsapp: config.whatsapp || '',
    address: config.address || '',
    logoUrl: config.logoUrl || '',
    allowMultiPro: config.allowMultiPro !== false,
    theme: config.theme,
    primaryColor: config.primaryColor,
    primaryColorHover: config.primaryColorHover,
    secondaryColor: config.secondaryColor,
    secondaryColorHover: config.secondaryColorHover,
    // Pix só vai para a página pública se o dono habilitou pagamento no agendamento.
    pixEnabledForBooking: pixEnabled,
    pixKey: pixEnabled ? config.pixKey : '',
    pixKeyType: pixEnabled ? config.pixKeyType : undefined,
    pixBeneficiaryName: pixEnabled ? config.pixBeneficiaryName : '',
    pixCity: pixEnabled ? config.pixCity : ''
    // Fora de propósito: whatsappApiUrl, whatsappApiToken, proInviteCode.
  };
}

function sanitizePublicProfessional(pro: Professional): Professional {
  return {
    id: pro.id,
    name: pro.name,
    role: pro.role,
    roles: pro.roles,
    avatar: pro.avatar || '',
    email: '',
    phone: '',
    bio: pro.bio || '',
    commissionRate: 0,
    workingDays: pro.workingDays || [],
    workStart: pro.workStart,
    workEnd: pro.workEnd,
    breakStart: pro.breakStart,
    breakEnd: pro.breakEnd,
    dailySchedules: pro.dailySchedules,
    // Horários especiais/folgas sem o motivo (nota pode ser pessoal).
    dateOverrides: pro.dateOverrides
      ? Object.fromEntries(
          Object.entries(pro.dateOverrides).map(([date, o]) => [
            date,
            {
              date: o.date,
              isWorkingDay: o.isWorkingDay,
              workStart: o.workStart,
              workEnd: o.workEnd,
              hasBreak: o.hasBreak,
              breakStart: o.breakStart,
              breakEnd: o.breakEnd
            }
          ])
        )
      : undefined,
    timeOffPeriods: (pro.timeOffPeriods || []).map((t) => ({
      id: t.id,
      startDate: t.startDate,
      endDate: t.endDate,
      reason: '',
      type: t.type
    })),
    holidayRules: pro.holidayRules,
    customHolidays: (pro.customHolidays || []).map((h) => ({ id: h.id, date: h.date, name: h.name })),
    serviceIds: pro.serviceIds || [],
    active: pro.active !== false
    // Fora de propósito: email, phone, commissionRate, password.
  };
}

function sanitizePublicPromotion(promo: Promotion): Promotion {
  const { usageCount, ...rest } = promo;
  return { ...rest, usageCount: undefined };
}

export function buildPublicSalonProfile(input: {
  config: SalonConfig;
  professionals: Professional[];
  services: Service[];
  appointments: Appointment[];
  promotions: Promotion[];
}): PublicSalonProfile {
  // Só status que ocupam horário aparecem como ocupado na página
  // pública: cancelled/rejected/completed/no_show liberam o horário.
  const busySlots: PublicBusySlot[] = input.appointments
    .filter((a) => isOccupyingStatus(a.status))
    .map((a) => ({
      professionalId: a.professionalId,
      date: a.date,
      time: a.time,
      durationMinutes: a.durationMinutes,
      marginBeforeMinutes: a.marginBeforeMinutes,
      marginAfterMinutes: a.marginAfterMinutes
    }));
  return {
    config: sanitizePublicConfig(input.config),
    professionals: input.professionals.filter((p) => p.active !== false).map(sanitizePublicProfessional),
    services: input.services.filter((srv) => srv.active !== false),
    promotions: input.promotions.filter((p) => p.active).map(sanitizePublicPromotion),
    busySlots,
    updatedAt: new Date().toISOString()
  };
}

/** Dono/profissional vinculado republica o documento público a partir dos dados internos. */
export async function publishPublicSalonProfile(
  salonId: string,
  input: {
    config: SalonConfig;
    professionals: Professional[];
    services: Service[];
    appointments: Appointment[];
    promotions: Promotion[];
  }
) {
  if (!salonId || salonId === 'demo' || salonId === 'default') return;
  try {
    const profile = buildPublicSalonProfile(input);
    const clean = JSON.parse(JSON.stringify(profile));
    await setDoc(doc(db, 'salons', salonId, PATHS.PUBLIC_DATA, 'profile'), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.PUBLIC_DATA}/profile`);
  }
}

/** Assinatura do visitante: um único documento público, sem gravar o salão no aparelho. */
export function subscribeToPublicSalonProfile(
  salonId: string,
  onProfile: (profile: PublicSalonProfile | null) => void
) {
  if (!salonId || salonId === 'demo' || salonId === 'default') {
    onProfile(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'salons', salonId, PATHS.PUBLIC_DATA, 'profile'),
    (snap) => onProfile(snap.exists() ? (snap.data() as PublicSalonProfile) : null),
    (error) => {
      handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.PUBLIC_DATA}/profile`);
      onProfile(null);
    }
  );
}

/**
 * Pedido do visitante: nasce 'pending' (aguardando confirmação do dono),
 * só com os campos que a regra do Firestore aceita. Sem WhatsApp de
 * confirmado aqui — o aviso sai quando o dono confirmar na agenda.
 *
 * Trava de horário: transação que lê o documento de trava do
 * profissional+data, confere sobreposição e grava pedido + entrada
 * na trava juntos. Se outra pessoa reservou antes, lança
 * SlotTakenError para a página pública pedir outro horário. A trava
 * só tem horário/duração/id do agendamento (sem dado do cliente).
 */
export async function createPublicAppointmentRequest(apt: Appointment, salonId: string) {
  const durationMinutes = Math.max(5, Math.round(Number(apt.durationMinutes) || 30));
  const request: Record<string, unknown> = {
    id: apt.id,
    clientName: (apt.clientName || '').trim().slice(0, 120),
    clientPhone: (apt.clientPhone || '').trim().slice(0, 25),
    serviceId: apt.serviceId,
    professionalId: apt.professionalId,
    date: apt.date,
    time: apt.time,
    durationMinutes,
    price: apt.price,
    status: 'pending',
    origin: 'public',
    createdAt: apt.createdAt || new Date().toISOString()
  };
  if (apt.clientEmail?.trim()) request.clientEmail = apt.clientEmail.trim().slice(0, 160);
  if (apt.notes?.trim()) request.notes = apt.notes.trim().slice(0, 500);
  if (apt.paymentMethod) request.paymentMethod = apt.paymentMethod;
  if (apt.promotionCode) request.promotionCode = String(apt.promotionCode).slice(0, 80);
  if (typeof apt.originalPrice === 'number') request.originalPrice = apt.originalPrice;
  if (typeof apt.discountAmount === 'number') request.discountAmount = apt.discountAmount;

  // Pedido público não tem margem: entrada da trava bate com o pedido.
  const entry = slotLockEntryFor({
    ...apt, status: 'pending', durationMinutes,
    marginBeforeMinutes: 0, marginAfterMinutes: 0
  })!;
  const aptRef = doc(db, 'salons', salonId, PATHS.APPOINTMENTS, apt.id);
  const lockRef = doc(db, 'salons', salonId, PATHS.SLOT_LOCKS, slotLockDocId(apt.professionalId, apt.date));
  await runTransaction(db, async (tx) => {
    const lockSnap = await tx.get(lockRef);
    const entries: SlotLockEntry[] = lockSnap.exists()
      ? ((lockSnap.data() as SlotLockDoc).entries || [])
      : [];
    if (findSlotConflict(entries, entry)) {
      throw new SlotTakenError();
    }
    tx.set(lockRef, {
      professionalId: apt.professionalId,
      date: apt.date,
      entries: [...withoutAppointmentEntry(entries, apt.id), entry]
    });
    tx.set(aptRef, request);
  });
}

/**
 * Seed Firestore with initial data for a specific salon if empty.
 * Demo accounts get sample appointments/financials.
 * Registered user accounts get a clean slate for their own salon.
 */
export async function seedInitialFirestoreDataIfEmpty(
  salonId: string = 'default',
  userInfo?: { email?: string | null; displayName?: string | null }
) {
  try {
    const isDemo = !salonId || salonId === 'default' || salonId === 'demo';

    if (isDemo) {
      const configSnap = await getDocs(getCol('demo', PATHS.CONFIG));
      if (configSnap.empty) {
        // Seed Config only if demo data doesn't exist yet
        await setDoc(getDocRef('demo', PATHS.CONFIG, 'salon'), INITIAL_SALON_CONFIG);

        for (const pro of INITIAL_PROFESSIONALS) {
          await setDoc(getDocRef('demo', PATHS.PROFESSIONALS, pro.id), pro);
        }
        for (const srv of INITIAL_SERVICES) {
          await setDoc(getDocRef('demo', PATHS.SERVICES, srv.id), srv);
        }
        for (const prod of INITIAL_PRODUCTS) {
          await setDoc(getDocRef('demo', PATHS.PRODUCTS, prod.id), prod);
        }
        for (const apt of INITIAL_APPOINTMENTS) {
          await setDoc(getDocRef('demo', PATHS.APPOINTMENTS, apt.id), apt);
        }
        for (const fin of INITIAL_FINANCIAL_RECORDS) {
          await setDoc(getDocRef('demo', PATHS.FINANCIAL, fin.id), fin);
        }
        for (const cli of INITIAL_CLIENTS) {
          await setDoc(getDocRef('demo', PATHS.CLIENTS, cli.id), cli);
        }
        for (const tx of INITIAL_STOCK_TRANSACTIONS) {
          await setDoc(getDocRef('demo', PATHS.STOCK_TX, tx.id), tx);
        }
        for (const p of INITIAL_PROMOTIONS) {
          await setDoc(getDocRef('demo', PATHS.PROMOTIONS, p.id), p);
        }
      }
    } else {
      // Registered User Salon: create clean config if not exists
      const configSnap = await getDocs(getCol(salonId, PATHS.CONFIG));
      if (configSnap.empty) {
        const userSalonName = userInfo?.displayName
          ? `Salão de ${userInfo.displayName}`
          : userInfo?.email
            ? `Salão de ${userInfo.email.split('@')[0]}`
            : 'Meu Salão de Beleza';

        const initialCfg: SalonConfig = {
          name: userSalonName,
          slogan: 'Gestão Inteligente & Agendamento',
          phone: '',
          whatsapp: '',
          address: '',
          pixKey: '',
          logoUrl: '',
          primaryColor: '#f59e0b',
          primaryColorHover: '#d97706',
          secondaryColor: '#1f2937',
          allowMultiPro: true,
          allowProInvites: true
        };

        await setDoc(getDocRef(salonId, PATHS.CONFIG, 'salon'), initialCfg);
      }

      // Ensure registered salon has at least 1 professional (the owner)
      const proSnap = await getDocs(getCol(salonId, PATHS.PROFESSIONALS));
      if (proSnap.empty) {
        const ownerPro: Professional = {
          id: `pro-${salonId}`,
          name: userInfo?.displayName || (userInfo?.email ? userInfo.email.split('@')[0] : 'Profissional Principal'),
          role: 'Proprietário(a)',
          email: userInfo?.email || '',
          phone: '',
          avatar: '',
          bio: 'Responsável pelo atendimento',
          commissionRate: 100,
          workingDays: [1, 2, 3, 4, 5, 6],
          workStart: '08:00',
          workEnd: '19:00',
          serviceIds: [],
          active: true
        };
        await setDoc(getDocRef(salonId, PATHS.PROFESSIONALS, ownerPro.id), ownerPro);
      }
    }
  } catch (error) {
    console.warn('Initial seeding check error (using default rules):', error);
  }
}

/**
 * Clear mock/demo operational records (appointments, financial, clients, stock tx)
 * so a registered user can start completely clean for their own salon.
 */
export async function clearSalonDemoDataInFirestore(salonId: string) {
  if (!salonId || salonId === 'demo' || salonId === 'default') return;
  try {
    const collectionsToClear = [
      PATHS.APPOINTMENTS,
      PATHS.SLOT_LOCKS,
      PATHS.FINANCIAL,
      PATHS.CLIENTS,
      PATHS.STOCK_TX
    ];
    for (const pathName of collectionsToClear) {
      const snap = await getDocs(getCol(salonId, pathName));
      for (const docItem of snap.docs) {
        await deleteDoc(doc(db, 'salons', salonId, pathName, docItem.id));
      }
    }
  } catch (e) {
    console.error('Error clearing salon demo data in Firestore:', e);
  }
}

/**
 * Firestore Realtime Listeners for a specific salonId
 */
export function subscribeToSalonData(
  salonId: string = 'default',
  callbacks: {
    onConfig: (config: SalonConfig) => void;
    onProfessionals: (pros: Professional[]) => void;
    onServices: (srvs: Service[]) => void;
    onProducts: (prods: Product[]) => void;
    onAppointments: (apts: Appointment[]) => void;
    onFinancial: (fin: FinancialRecord[]) => void;
    onClients: (clients: Client[]) => void;
    onStockTx: (txs: StockTransaction[]) => void;
    onPromotions?: (promos: Promotion[]) => void;
    onNotifications?: (notifs: NotificationItem[]) => void;
    onNotificationSettings?: (settings: NotificationSettings) => void;
  }
) {
  const isDemo = salonId === 'default' || salonId === 'demo';
  const unsubscribes: (() => void)[] = [];

  // Config listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.CONFIG),
      (snapshot) => {
        if (!snapshot.empty) {
          const docData = snapshot.docs[0].data() as SalonConfig;
          callbacks.onConfig(docData);
        } else if (isDemo) {
          callbacks.onConfig(INITIAL_SALON_CONFIG);
        } else {
          callbacks.onConfig(EMPTY_SALON_CONFIG);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.CONFIG}`)
    )
  );

  // Professionals listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.PROFESSIONALS),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Professional));
        if (isDemo && list.length === 0) {
          callbacks.onProfessionals(INITIAL_PROFESSIONALS);
        } else {
          callbacks.onProfessionals(list);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.PROFESSIONALS}`)
    )
  );

  // Services listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.SERVICES),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Service));
        if (isDemo && list.length === 0) {
          callbacks.onServices(INITIAL_SERVICES);
        } else {
          callbacks.onServices(list);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.SERVICES}`)
    )
  );

  // Products listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.PRODUCTS),
      (snapshot) => {
        const list = snapshot.docs.map((d) => sanitizeProductImage({ id: d.id, ...d.data() } as Product));
        if (isDemo && list.length === 0) {
          callbacks.onProducts(INITIAL_PRODUCTS.map(sanitizeProductImage));
        } else {
          callbacks.onProducts(list);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.PRODUCTS}`)
    )
  );

  // Appointments listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.APPOINTMENTS),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Appointment));
        if (isDemo && list.length === 0) {
          callbacks.onAppointments(INITIAL_APPOINTMENTS);
        } else {
          callbacks.onAppointments(list);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.APPOINTMENTS}`)
    )
  );

  // Financial listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.FINANCIAL),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as FinancialRecord));
        if (isDemo && list.length === 0) {
          callbacks.onFinancial(INITIAL_FINANCIAL_RECORDS);
        } else {
          callbacks.onFinancial(list);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.FINANCIAL}`)
    )
  );

  // Clients listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.CLIENTS),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Client));
        if (isDemo && list.length === 0) {
          callbacks.onClients(INITIAL_CLIENTS);
        } else {
          callbacks.onClients(list);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.CLIENTS}`)
    )
  );

  // Stock Transactions listener
  unsubscribes.push(
    onSnapshot(
      getCol(salonId, PATHS.STOCK_TX),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as StockTransaction));
        if (isDemo && list.length === 0) {
          callbacks.onStockTx(INITIAL_STOCK_TRANSACTIONS);
        } else {
          callbacks.onStockTx(list);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.STOCK_TX}`)
    )
  );

  // Promotions listener
  if (callbacks.onPromotions) {
    unsubscribes.push(
      onSnapshot(
        getCol(salonId, PATHS.PROMOTIONS),
        (snapshot) => {
          const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Promotion));
          if (isDemo && list.length === 0) {
            callbacks.onPromotions!(INITIAL_PROMOTIONS);
          } else {
            callbacks.onPromotions!(list);
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.PROMOTIONS}`)
      )
    );
  }

  // Notifications listener
  if (callbacks.onNotifications) {
    unsubscribes.push(
      onSnapshot(
        getCol(salonId, PATHS.NOTIFICATIONS),
        (snapshot) => {
          const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as NotificationItem));
          // Sort newest first
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          callbacks.onNotifications!(list);
        },
        (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.NOTIFICATIONS}`)
      )
    );
  }

  // Notification Settings listener
  if (callbacks.onNotificationSettings) {
    unsubscribes.push(
      onSnapshot(
        getCol(salonId, PATHS.NOTIFICATION_SETTINGS),
        (snapshot) => {
          if (!snapshot.empty) {
            const settingsDoc = snapshot.docs[0].data() as NotificationSettings;
            callbacks.onNotificationSettings!(settingsDoc);
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `salons/${salonId}/${PATHS.NOTIFICATION_SETTINGS}`)
      )
    );
  }

  return () => {
    unsubscribes.forEach((unsub) => unsub());
  };
}

/**
 * Single Firestore Writers
 */
export async function saveConfigToFirestore(config: SalonConfig, salonId: string = 'default') {
  try {
    const cleanConfig = JSON.parse(JSON.stringify(config));
    await setDoc(getDocRef(salonId, PATHS.CONFIG, 'salon'), cleanConfig);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.CONFIG}/salon`);
  }
}

export async function saveProfessionalToFirestore(pro: Professional, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(pro));
    await setDoc(getDocRef(salonId, PATHS.PROFESSIONALS, pro.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.PROFESSIONALS}/${pro.id}`);
  }
}

export async function deleteProfessionalFromFirestore(proId: string, salonId: string = 'default') {
  try {
    await deleteDoc(getDocRef(salonId, PATHS.PROFESSIONALS, proId));
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.PROFESSIONALS}/${proId}`);
  }
}

export async function saveServiceToFirestore(srv: Service, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(srv));
    await setDoc(getDocRef(salonId, PATHS.SERVICES, srv.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.SERVICES}/${srv.id}`);
  }
}

export async function saveProductToFirestore(prod: Product, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(sanitizeProductImage(prod)));
    await setDoc(getDocRef(salonId, PATHS.PRODUCTS, prod.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.PRODUCTS}/${prod.id}`);
  }
}

/**
 * Fetch a single product from Firestore by ID or barcode/SKU
 */
export async function fetchProductFromFirestore(
  productIdOrBarcode: string,
  salonId: string = 'default'
): Promise<Product | null> {
  try {
    const cleanId = String(productIdOrBarcode || '').trim();
    if (!cleanId) return null;

    // 1. Direct document check
    const docRef = getDocRef(salonId, PATHS.PRODUCTS, cleanId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as Product;
    }

    // 2. Query collection to match by barcode or SKU
    const colRef = getCol(salonId, PATHS.PRODUCTS);
    const snapAll = await getDocs(colRef);
    let matchedProd: Product | null = null;
    snapAll.forEach((d) => {
      const data = d.data() as Product;
      if (
        data.id === cleanId ||
        data.sku === cleanId ||
        (data as any).barcode === cleanId
      ) {
        matchedProd = data;
      }
    });

    return matchedProd;
  } catch (e) {
    console.warn('[Firestore] Error fetching product:', e);
    return null;
  }
}

/**
 * Fetch a catalog product from Firestore global catalog or salon collections
 */
export async function fetchCatalogProductFromFirestore(
  barcode: string,
  salonId: string = 'default'
): Promise<any | null> {
  try {
    const clean = String(barcode || '').trim();
    if (!clean) return null;

    // 1. Check in global catalog collection
    try {
      const catalogDocRef = doc(db, 'catalog', clean);
      const snap = await getDoc(catalogDocRef);
      if (snap.exists()) {
        const data = snap.data();
        return { ...data, imageUrl: sanitizeProductImageUrl(data?.imageUrl) };
      }
    } catch {
      // Continue to next fallback
    }

    // 2. Check in current salon / default salon products
    const prod = await fetchProductFromFirestore(clean, salonId);
    if (prod && prod.name) {
      return {
        barcode: prod.sku || clean,
        gtin: prod.sku || clean,
        barcodeType: 'EAN13',
        name: prod.name,
        brand: prod.brand,
        category: prod.category,
        description: prod.description,
        imageUrl: sanitizeProductImageUrl(prod.imageUrl),
        source: 'user_products',
        verified: true,
        confidence: 'HIGH',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    }

    return null;
  } catch (e) {
    console.warn('[Firestore] Error fetching catalog product:', e);
    return null;
  }
}

/**
 * Save / index a verified product to the Firestore global catalog
 */
export async function saveCatalogProductToFirestore(docData: any): Promise<void> {
  try {
    if (!docData || !docData.barcode) return;
    const clean = JSON.parse(JSON.stringify({ ...docData, imageUrl: sanitizeProductImageUrl(docData.imageUrl) }));
    const catalogDocRef = doc(db, 'catalog', String(docData.barcode).trim());
    await setDoc(catalogDocRef, clean, { merge: true });
  } catch (e) {
    console.warn('[Firestore] Error saving catalog product:', e);
  }
}

/**
 * Salva agendamento do dono/profissional RESPEITANDO a trava de
 * horário, numa transação sobre o(s) documento(s) de trava:
 * - status que ocupa (pending/scheduled/confirmed/in_progress): a
 *   entrada deste agendamento entra na trava do profissional+data;
 *   se sobrepõe entrada de OUTRO agendamento, lança SlotTakenError
 *   e nada é gravado (vale para criação manual, reagendamento e
 *   confirmação de duplicado antigo);
 * - status que libera (cancelled/rejected/completed/no_show):
 *   remove a entrada na mesma transação;
 * - reagendar para outro profissional/data move a entrada de trava.
 * Entrada de outro agendamento nunca é removida aqui.
 *
 * Quem chama precisa tratar o erro (SlotTakenError = horário
 * reservado); antes esta função engolia o erro e a tela mostrava um
 * agendamento que não existia no banco.
 */
export async function saveAppointmentToFirestore(apt: Appointment, salonId: string = 'default') {
  const clean = JSON.parse(JSON.stringify(apt));
  if (isDemoSalon(salonId)) {
    await setDoc(getDocRef(salonId, PATHS.APPOINTMENTS, apt.id), clean);
    return;
  }
  const aptRef = doc(db, 'salons', salonId, PATHS.APPOINTMENTS, apt.id);
  const newEntry = slotLockEntryFor(apt);
  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(aptRef);
      const existing = existingSnap.exists() ? (existingSnap.data() as Appointment) : null;

      const lockIds = new Set<string>();
      if (existing?.professionalId && existing?.date) {
        lockIds.add(slotLockDocId(existing.professionalId, existing.date));
      }
      if (apt.professionalId && apt.date) {
        lockIds.add(slotLockDocId(apt.professionalId, apt.date));
      }
      const locks = new Map<string, { ref: ReturnType<typeof doc>; data: SlotLockDoc | null }>();
      for (const lockId of lockIds) {
        const ref = doc(db, 'salons', salonId, PATHS.SLOT_LOCKS, lockId);
        const snap = await tx.get(ref);
        locks.set(lockId, { ref, data: snap.exists() ? (snap.data() as SlotLockDoc) : null });
      }

      const newLockId = slotLockDocId(apt.professionalId, apt.date);
      if (newEntry) {
        const entries = locks.get(newLockId)?.data?.entries || [];
        if (findSlotConflict(entries, newEntry)) {
          throw new SlotTakenError();
        }
      }

      // Remove a entrada antiga de onde ela estiver e grava a nova.
      for (const [lockId, lock] of locks) {
        const others = withoutAppointmentEntry(lock.data?.entries || [], apt.id);
        const entries = lockId === newLockId && newEntry ? [...others, newEntry] : others;
        const [professionalId, date] = lockId === newLockId
          ? [apt.professionalId, apt.date]
          : [lock.data?.professionalId || existing!.professionalId, lock.data?.date || existing!.date];
        tx.set(lock.ref, { professionalId, date, entries });
      }

      tx.set(aptRef, clean);
    });
  } catch (e) {
    if (!(e instanceof SlotTakenError)) {
      handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.APPOINTMENTS}/${apt.id}`);
    }
    throw e;
  }
}

/** Exclui o agendamento e libera a entrada dele na trava, juntos. */
export async function deleteAppointmentFromFirestore(apt: Appointment, salonId: string = 'default') {
  if (isDemoSalon(salonId)) {
    await deleteDoc(getDocRef(salonId, PATHS.APPOINTMENTS, apt.id));
    return;
  }
  const aptRef = doc(db, 'salons', salonId, PATHS.APPOINTMENTS, apt.id);
  await runTransaction(db, async (tx) => {
    const existingSnap = await tx.get(aptRef);
    const existing = existingSnap.exists() ? (existingSnap.data() as Appointment) : apt;
    if (existing.professionalId && existing.date) {
      const lockRef = doc(
        db, 'salons', salonId, PATHS.SLOT_LOCKS,
        slotLockDocId(existing.professionalId, existing.date)
      );
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        const lock = lockSnap.data() as SlotLockDoc;
        tx.set(lockRef, {
          professionalId: lock.professionalId || existing.professionalId,
          date: lock.date || existing.date,
          entries: withoutAppointmentEntry(lock.entries || [], apt.id)
        });
      }
    }
    tx.delete(aptRef);
  });
}

// Assinaturas já conferidas nesta sessão, para o backfill abaixo não
// reler a mesma trava a cada mudança da agenda.
const ensuredSlotLocks = new Set<string>();

/**
 * Migração/backfill: agendamentos criados antes da trava (ou por
 * caminho que não gravou a entrada) ganham a entrada quando o dono
 * abre o app. Só futuros/hoje e status que ocupa. Se dois antigos se
 * sobrepõem, o primeiro trava e o outro fica sem entrada até o dono
 * cancelar/recusar um deles (confirmar o segundo recusa com
 * SlotTakenError, que é o comportamento desejado).
 */
export async function ensureAppointmentSlotLocks(appointments: Appointment[], salonId: string) {
  if (isDemoSalon(salonId)) return;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  for (const apt of appointments) {
    if (!isOccupyingStatus(apt.status) || !apt.date || apt.date < todayStr) continue;
    const signature = [
      salonId, apt.id, apt.professionalId, apt.date, apt.time,
      apt.durationMinutes, apt.marginBeforeMinutes || 0, apt.marginAfterMinutes || 0
    ].join('|');
    if (ensuredSlotLocks.has(signature)) continue;
    ensuredSlotLocks.add(signature);
    const entry = slotLockEntryFor(apt);
    if (!entry) continue;
    try {
      const lockRef = doc(
        db, 'salons', salonId, PATHS.SLOT_LOCKS,
        slotLockDocId(apt.professionalId, apt.date)
      );
      await runTransaction(db, async (tx) => {
        const lockSnap = await tx.get(lockRef);
        const entries: SlotLockEntry[] = lockSnap.exists()
          ? ((lockSnap.data() as SlotLockDoc).entries || [])
          : [];
        const current = entries.find((e) => e.appointmentId === apt.id);
        if (current && JSON.stringify(current) === JSON.stringify(entry)) return;
        if (findSlotConflict(entries, entry)) {
          console.warn(
            `[slot-lock] agendamento ${apt.id} sobrepõe outro já travado em ${apt.date} ${apt.time}; ` +
            'cancele/recuse um dos dois para liberar.'
          );
          return;
        }
        tx.set(lockRef, {
          professionalId: apt.professionalId,
          date: apt.date,
          entries: [...withoutAppointmentEntry(entries, apt.id), entry]
        });
      });
    } catch (e) {
      // Sem travar a tela por causa do backfill; tenta de novo na
      // próxima abertura (assinatura sai do cache em erro de rede).
      ensuredSlotLocks.delete(signature);
      console.warn('[slot-lock] backfill falhou, tentará de novo:', e);
    }
  }
}

export async function saveFinancialToFirestore(fin: FinancialRecord, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(fin));
    await setDoc(getDocRef(salonId, PATHS.FINANCIAL, fin.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.FINANCIAL}/${fin.id}`);
  }
}

export async function saveClientToFirestore(client: Client, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(client));
    await setDoc(getDocRef(salonId, PATHS.CLIENTS, client.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.CLIENTS}/${client.id}`);
  }
}

export async function saveStockTxToFirestore(tx: StockTransaction, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(tx));
    await setDoc(getDocRef(salonId, PATHS.STOCK_TX, tx.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.STOCK_TX}/${tx.id}`);
  }
}

export async function savePromotionToFirestore(promo: Promotion, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(promo));
    await setDoc(getDocRef(salonId, PATHS.PROMOTIONS, promo.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.PROMOTIONS}/${promo.id}`);
  }
}

export async function deleteServiceFromFirestore(srvId: string, salonId: string = 'default') {
  try {
    await deleteDoc(getDocRef(salonId, PATHS.SERVICES, srvId));
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.SERVICES}/${srvId}`);
  }
}

export async function deleteClientFromFirestore(clientId: string, salonId: string = 'default') {
  try {
    await deleteDoc(getDocRef(salonId, PATHS.CLIENTS, clientId));
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.CLIENTS}/${clientId}`);
  }
}

export async function deleteProductFromFirestore(productId: string, salonId: string = 'default') {
  try {
    await deleteDoc(getDocRef(salonId, PATHS.PRODUCTS, productId));
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.PRODUCTS}/${productId}`);
  }
}

export async function deleteFinancialRecordFromFirestore(recordId: string, salonId: string = 'default') {
  try {
    await deleteDoc(getDocRef(salonId, PATHS.FINANCIAL, recordId));
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.FINANCIAL}/${recordId}`);
  }
}

export async function deletePromotionFromFirestore(promoId: string, salonId: string = 'default') {
  try {
    await deleteDoc(getDocRef(salonId, PATHS.PROMOTIONS, promoId));
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.PROMOTIONS}/${promoId}`);
  }
}

// ============================================================
// CONVITE DE PROFISSIONAL (link expirável, uso único)
// O dono gera o link; no Firestore fica só o HASH do token
// (professional_invites/{hash}). O vínculo professional_accounts
// só nasce quando o profissional aceita logado com o e-mail
// convidado (verificado) — as regras do Firestore conferem
// prazo, uso único e e-mail no mesmo lote do aceite.
// ============================================================

export interface CreatedProfessionalInvite {
  url: string;
  /** Hash do token (ID do documento) — permite ao dono revogar. */
  inviteHash: string;
  email: string;
  expiresAt: Date;
}

/**
 * Dono gera convite para um profissional já cadastrado com e-mail.
 * Gerar um novo revoga os convites pendentes anteriores do mesmo
 * profissional. O token puro existe só no link devolvido aqui.
 */
export async function createProfessionalInvite(
  salonId: string,
  pro: { id: string; email: string }
): Promise<CreatedProfessionalInvite> {
  const email = (pro.email || '').trim().toLowerCase();
  if (!salonId || salonId === 'demo' || salonId === 'default') {
    throw new Error('Entre como dono do salão para gerar o convite.');
  }
  if (!email) {
    throw new Error('Cadastre o e-mail do profissional antes de gerar o convite.');
  }

  const token = generateInviteToken();
  const inviteHash = await hashInviteToken(token);
  const expiresAt = inviteExpiryDate();

  const batch = writeBatch(db);

  // Revoga convites pendentes anteriores deste profissional.
  const existing = await getDocs(
    query(collection(db, 'professional_invites'), where('salonId', '==', salonId))
  );
  existing.docs.forEach((inviteDoc) => {
    const data = inviteDoc.data();
    if (data.proId === pro.id && data.status === 'pending') {
      batch.update(inviteDoc.ref, { status: 'revoked', revokedAt: serverTimestamp() });
    }
  });

  batch.set(doc(db, 'professional_invites', inviteHash), {
    salonId,
    proId: pro.id,
    email,
    status: 'pending',
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(expiresAt)
  });

  await batch.commit();

  return {
    url: buildInviteUrl(window.location.origin, salonId, token),
    inviteHash,
    email,
    expiresAt
  };
}

/** Dono revoga um convite pendente (ex.: link enviado para a pessoa errada). */
export async function revokeProfessionalInvite(inviteHash: string): Promise<void> {
  await setDoc(
    doc(db, 'professional_invites', inviteHash),
    { status: 'revoked', revokedAt: serverTimestamp() },
    { merge: true }
  );
}

/**
 * Lê o convite a partir do token do link. Só o dono e a conta logada
 * com o e-mail convidado conseguem ler (regras do Firestore); para
 * qualquer outra pessoa a leitura é recusada e devolvemos null.
 */
export async function getProfessionalInviteByToken(
  token: string
): Promise<ProfessionalInvite | null> {
  const inviteHash = await hashInviteToken(token);
  const snap = await getDoc(doc(db, 'professional_invites', inviteHash));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    salonId: data.salonId,
    proId: data.proId,
    email: data.email,
    status: data.status,
    expiresAt: data.expiresAt?.toDate ? data.expiresAt.toDate() : new Date(0)
  };
}

/**
 * Aceite do convite: cria o vínculo professional_accounts e marca o
 * convite como usado no MESMO lote. As regras só aceitam se o login
 * for o e-mail convidado verificado, dentro do prazo e uso único.
 */
export async function acceptProfessionalInvite(
  token: string,
  invite: ProfessionalInvite
): Promise<{ salonId: string; proId: string; email: string }> {
  const inviteHash = await hashInviteToken(token);
  const batch = writeBatch(db);
  batch.set(doc(db, 'professional_accounts', invite.email), {
    salonId: invite.salonId,
    proId: invite.proId,
    email: invite.email,
    inviteHash
  });
  batch.update(doc(db, 'professional_invites', inviteHash), {
    status: 'used',
    usedAt: serverTimestamp()
  });
  await batch.commit();
  return { salonId: invite.salonId, proId: invite.proId, email: invite.email };
}

/**
 * Dono remove o vínculo de um e-mail (profissional excluído ou
 * e-mail trocado). Sem vínculo, o acesso ao salão cai na hora.
 */
export async function unlinkProfessionalAccount(email: string) {
  if (!email) return;
  try {
    await deleteDoc(doc(db, 'professional_accounts', email.trim().toLowerCase()));
  } catch (e) {
    console.error('Error unlinking professional account:', e);
  }
}

export async function getLinkedProfessionalAccount(email: string) {
  if (!email) return null;
  try {
    const cleanEmail = email.trim().toLowerCase();
    const docRef = doc(db, 'professional_accounts', cleanEmail);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as { salonId: string; proId: string; email: string };
    }
  } catch (e) {
    console.error('Error getting linked professional account:', e);
  }
  return null;
}

export async function saveNotificationToFirestore(notif: NotificationItem, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(notif));
    await setDoc(getDocRef(salonId, PATHS.NOTIFICATIONS, notif.id), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.NOTIFICATIONS}/${notif.id}`);
  }
}

export async function markNotificationAsReadInFirestore(notifId: string, salonId: string = 'default') {
  try {
    const docRef = getDocRef(salonId, PATHS.NOTIFICATIONS, notifId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await setDoc(docRef, {
        ...snap.data(),
        read: true,
        isRead: true
      });
    }
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.NOTIFICATIONS}/${notifId}`);
  }
}

export async function markAllNotificationsAsReadInFirestore(salonId: string = 'default') {
  try {
    const snap = await getDocs(getCol(salonId, PATHS.NOTIFICATIONS));
    for (const docItem of snap.docs) {
      const data = docItem.data();
      if (!data.read || !data.isRead) {
        await setDoc(getDocRef(salonId, PATHS.NOTIFICATIONS, docItem.id), {
          ...data,
          read: true,
          isRead: true
        });
      }
    }
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.NOTIFICATIONS}`);
  }
}

export async function deleteNotificationFromFirestore(notifId: string, salonId: string = 'default') {
  try {
    await deleteDoc(getDocRef(salonId, PATHS.NOTIFICATIONS, notifId));
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.NOTIFICATIONS}/${notifId}`);
  }
}

export async function clearAllNotificationsFromFirestore(salonId: string = 'default') {
  try {
    const snap = await getDocs(getCol(salonId, PATHS.NOTIFICATIONS));
    for (const docItem of snap.docs) {
      await deleteDoc(getDocRef(salonId, PATHS.NOTIFICATIONS, docItem.id));
    }
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.NOTIFICATIONS}`);
  }
}

export async function saveNotificationSettingsToFirestore(settings: NotificationSettings, salonId: string = 'default') {
  try {
    const clean = JSON.parse(JSON.stringify(settings));
    await setDoc(getDocRef(salonId, PATHS.NOTIFICATION_SETTINGS, 'general'), clean);
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `salons/${salonId}/${PATHS.NOTIFICATION_SETTINGS}/general`);
  }
}

export async function savePushSubscriptionToFirestore(subscription: PushSubscriptionJSON, salonId: string = 'default') {
  if (!subscription.endpoint) return;
  // ID determinístico pelo endpoint: assinar de novo no mesmo aparelho não duplica.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(subscription.endpoint));
  const id = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  await setDoc(getDocRef(salonId, PATHS.PUSH_SUBSCRIPTIONS, id), {
    endpoint: subscription.endpoint,
    keys: subscription.keys || {},
    updatedAt: new Date().toISOString(),
  });
}

export async function listPushSubscriptionsFromFirestore(salonId: string = 'default') {
  const snap = await getDocs(getCol(salonId, PATHS.PUSH_SUBSCRIPTIONS));
  return snap.docs.map((d) => d.data());
}
