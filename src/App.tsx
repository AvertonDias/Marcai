import React, { useState, useEffect } from 'react';
import {
  SalonConfig,
  Professional,
  Service,
  Product,
  Appointment,
  FinancialRecord,
  Client,
  StockTransaction,
  PaymentMethod,
  PurchasedProductItem,
  Promotion,
  NotificationItem,
  NotificationTarget,
  NotificationType,
  NotificationSettings,
  PublicSalonProfile
} from './types';
import {
  loadStorageData,
  saveStorageData,
  resetToDemoData,
  getSalonIdFromUrl,
  TODAY_STR,
  EMPTY_SALON_CONFIG,
  formatDateBR
} from './utils/storage';
import { getThemePalette } from './utils/themeEngine';
import { findDuplicateProductByBarcode } from './utils/productDuplicate';
import { useTheme } from './context/ThemeContext';
import { aggregateItems, findShortages, saleTxId, returnTxId, alreadyDeducted, alreadyReturned } from './utils/stockDeduction';
import { DirectSaleResult } from './utils/saleReceipt';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  createNotificationPayload,
  playNotificationChime,
  showSystemPushNotification,
  getNotificationPermissionStatus,
  subscribeToWebPush
} from './utils/notificationService';
import { serverTokenHeaders, getStoredServerToken } from './utils/serverToken';
import {
  seedInitialFirestoreDataIfEmpty,
  clearSalonDemoDataInFirestore,
  subscribeToSalonData,
  saveConfigToFirestore,
  saveProfessionalToFirestore,
  deleteProfessionalFromFirestore,
  saveServiceToFirestore,
  deleteServiceFromFirestore,
  saveProductToFirestore,
  deleteProductFromFirestore,
  fetchProductFromFirestore,
  saveAppointmentToFirestore,
  saveFinancialToFirestore,
  deleteFinancialRecordFromFirestore,
  saveClientToFirestore,
  deleteClientFromFirestore,
  saveStockTxToFirestore,
  savePromotionToFirestore,
  deletePromotionFromFirestore,
  saveNotificationToFirestore,
  savePushSubscriptionToFirestore,
  listPushSubscriptionsFromFirestore,
  deleteNotificationFromFirestore,
  clearAllNotificationsFromFirestore,
  markNotificationAsReadInFirestore,
  markAllNotificationsAsReadInFirestore,
  saveNotificationSettingsToFirestore,
  getLinkedProfessionalAccount,
  subscribeToPublicSalonProfile,
  publishPublicSalonProfile,
  buildPublicSalonProfile,
  createPublicAppointmentRequest,
  deleteAppointmentFromFirestore,
  ensureAppointmentSlotLocks,
  unlinkProfessionalAccount
} from './utils/firebaseSync';
import { appointmentsOverlap, isSlotTakenError, SlotTakenError } from './utils/slotLock';
import {
  APPOINTMENT_STATUS_LABELS,
  canTransitionAppointmentStatus,
  isTerminalAppointmentStatus
} from './utils/appointmentStatus';
import { Navbar } from './components/Navbar';
import { DashboardPage } from './app/DashboardPage';
import { AgendaPage } from './app/AgendaPage';
import { PublicBookingPage } from './app/PublicBookingPage';
import { ProfessionalsPage } from './app/ProfessionalsPage';
import { ServicesPage } from './app/ServicesPage';
import { InventoryPage } from './app/InventoryPage';
import { FinancialPage } from './app/FinancialPage';
import { ClientsPage } from './app/ClientsPage';
import { MarketingPage } from './app/MarketingPage';
import { PromotionsView } from './components/PromotionsView';
import { SalonSettingsModal } from './components/SalonSettingsModal';
import { ProfessionalPanelPage } from './app/ProfessionalPanelPage';
import { AuthModal } from './components/AuthModal';
import { LandingPage } from './app/LandingPage';
import { OnboardingPage } from './app/OnboardingPage';
import { ProJoinPage } from './app/ProJoinPage';
import { PwaInstallModal } from './components/PwaInstallModal';
import { NotificationCenter } from './components/NotificationCenter';
import { auth, onAuthStateChanged, User } from './lib/firebase';
import { Bell, CheckCircle, AlertCircle, X } from 'lucide-react';

export default function App() {
  // Auth User State
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  // Team Member / Invite State
  const [isTeamMember, setIsTeamMember] = useState<boolean>(() => {
    return localStorage.getItem('marcat_is_team_member') === 'true';
  });
  const [teamMemberSalonId, setTeamMemberSalonId] = useState<string | null>(() => {
    return localStorage.getItem('marcat_team_member_salon_id');
  });
  const [teamMemberProId, setTeamMemberProId] = useState<string | null>(() => {
    return localStorage.getItem('marcat_team_member_pro_id');
  });

  // PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPwaInstallModal, setShowPwaInstallModal] = useState<boolean>(false);
  const [pwaPrompted, setPwaPrompted] = useState<boolean>(() => {
    return localStorage.getItem('marcat_pwa_prompted') === 'true';
  });
  const [isStandalone, setIsStandalone] = useState<boolean>(false);

  useEffect(() => {
    // Check if already installed
    const mqStandAlone = window.matchMedia('(display-mode: standalone)');
    if (mqStandAlone.matches || (navigator as any).standalone) {
      setIsStandalone(true);
      localStorage.setItem('marcat_pwa_prompted', 'true');
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      localStorage.setItem('marcat_pwa_prompted', 'true');
      setShowPwaInstallModal(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Custom Toasts/Alerts State
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'info' | 'success' | 'warning' | 'error' }[]>([]);

  // Function to show toast
  const showToast = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // Intercept window.alert
  useEffect(() => {
    const nativeAlert = window.alert;
    window.alert = (message: string) => {
      if (!message) return;
      let type: 'info' | 'success' | 'warning' | 'error' = 'info';
      const msg = message.toLowerCase();
      if (msg.includes('copiado') || msg.includes('sucesso') || msg.includes('salvo') || msg.includes('enviado') || msg.includes('adicionado')) {
        type = 'success';
      } else if (msg.includes('erro') || msg.includes('falha') || msg.includes('obrigatório') || msg.includes('informe') || msg.includes('selecione') || msg.includes('inválido')) {
        type = 'warning';
      }
      showToast(message, type);
    };
    return () => {
      window.alert = nativeAlert;
    };
  }, []);

  // App View & Tab State
  const [viewMode, setViewMode] = useState<'admin' | 'public' | 'professional'>(() => {
    if (localStorage.getItem('marcat_is_team_member') === 'true') {
      return 'professional';
    }
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    if (hash.includes('agendamento') || hash.includes('public') || params.get('view') === 'public') {
      return 'public';
    }
    if (hash.includes('profissional') || params.get('view') === 'professional') {
      return 'professional';
    }
    return 'admin';
  });

  // Compute Active Salon ID (User UID when logged in, or URL param, or 'demo' fallback)
  const urlSalon = getSalonIdFromUrl();
  const isPublicOrProView = viewMode === 'public' || viewMode === 'professional';
  const activeSalonId = isTeamMember && teamMemberSalonId
    ? teamMemberSalonId
    : ((isPublicOrProView && urlSalon) ? urlSalon : (currentUser ? currentUser.uid : (urlSalon || 'demo')));

  // Load Initial State from LocalStorage for activeSalonId
  const initialData = loadStorageData(activeSalonId);

  const [salonConfig, setSalonConfig] = useState<SalonConfig>(initialData.config);
  const [professionals, setProfessionals] = useState<Professional[]>(initialData.professionals);
  const [services, setServices] = useState<Service[]>(initialData.services);
  const [products, setProducts] = useState<Product[]>(initialData.products);
  const [appointments, setAppointments] = useState<Appointment[]>(initialData.appointments);
  const [financialRecords, setFinancialRecords] = useState<FinancialRecord[]>(initialData.financial);
  const [clients, setClients] = useState<Client[]>(initialData.clients);
  const [stockTransactions, setStockTransactions] = useState<StockTransaction[]>(initialData.stockTransactions);
  const [promotions, setPromotions] = useState<Promotion[]>(initialData.promotions);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialData.notifications || []);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(initialData.notificationSettings || DEFAULT_NOTIFICATION_SETTINGS);
  // Documento público enxuto (única leitura do visitante sem login)
  const [publicProfile, setPublicProfile] = useState<PublicSalonProfile | null>(null);
  // false = ainda carregando; true + profile null = link sem salão
  const [publicProfileLoaded, setPublicProfileLoaded] = useState<boolean>(false);

  // Dispatch Push Notification
  const dispatchPushNotification = (
    targetRole: NotificationTarget,
    title: string,
    message: string,
    type: NotificationType,
    options?: { professionalId?: string; clientId?: string; actionUrl?: string }
  ) => {
    const notifItem = createNotificationPayload(targetRole, title, message, type, options);

    setNotifications((prev) => {
      const updated = [notifItem, ...prev];
      saveStorageData('beauty_salon_notifications_v1', updated, activeSalonId);
      return updated;
    });

    saveNotificationToFirestore(notifItem, activeSalonId);

    if (notificationSettings?.soundEnabled) {
      playNotificationChime();
    }

    if (notificationSettings?.pushEnabled && getNotificationPermissionStatus() === 'granted') {
      showSystemPushNotification(title, message, options?.actionUrl);
    }

    // Push com app fechado: pede ao servidor (token do dono neste aparelho)
    // para enviar às assinaturas salvas. Sem token/chaves, não faz nada.
    if (notificationSettings?.pushEnabled && getStoredServerToken()) {
      listPushSubscriptionsFromFirestore(activeSalonId)
        .then((subscriptions) => {
          if (subscriptions.length === 0) return;
          return fetch('/api/push/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...serverTokenHeaders() },
            body: JSON.stringify({ subscriptions, title, body: message, url: options?.actionUrl || '/' })
          });
        })
        .catch(() => { /* push fechado é best-effort; notificação interna já ficou */ });
    }
  };

  useEffect(() => {
    if (notificationSettings?.pushEnabled && activeSalonId !== 'demo') {
      subscribeToWebPush()
        .then((sub) => { if (sub) return savePushSubscriptionToFirestore(sub, activeSalonId); })
        .catch(() => { /* sem chave VAPID/permissão: segue só notificação interna */ });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSalonId]);

  // Paleta: cor/preset vem do salao, mas claro/escuro e a escolha
  // salva no aparelho (botao de tema). Antes o mode salvo na config
  // do salao sobrescrevia a classe dark na abertura e o tema claro
  // escolhido nao persistia ao fechar/abrir.
  const { theme: deviceTheme } = useTheme();
  const paletteConfig = viewMode === 'public' ? publicProfile?.config : salonConfig;
  const appPalette = getThemePalette(
    { ...paletteConfig?.theme, mode: deviceTheme },
    paletteConfig?.primaryColor
  );

  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [autoOpenSale, setAutoOpenSale] = useState<boolean>(false);
  const [preSelectedProId, setPreSelectedProId] = useState<string | undefined>(undefined);
  const [showClearDemoConfirm, setShowClearDemoConfirm] = useState<boolean>(false);
  const [appointmentIdToDelete, setAppointmentIdToDelete] = useState<string | null>(null);

  // Main Top-level View State ('app' | 'landing' | 'demo' | 'pro-join' | 'onboarding')
  const [mainScreen, setMainScreen] = useState<'app' | 'landing' | 'demo' | 'pro-join' | 'onboarding'>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlView = params.get('view');
    const hash = window.location.hash;

    // Check invite view and explicit views FIRST
    if (urlView === 'pro-join') return 'pro-join';
    if (urlView === 'app') return 'app';
    if (urlView === 'demo') return 'demo';
    if (urlView === 'onboarding') return 'onboarding';
    if (urlView === 'public') return 'app';

    const urlSalonId = getSalonIdFromUrl();
    if (hash.includes('agendamento') || hash.includes('public') || params.get('pro') || urlSalonId) {
      return 'app';
    }
    return 'landing';
  });

  // Mostra o modal de PWA apos login ou cadastro bem-sucedido
  useEffect(() => {
    if (currentUser && !pwaPrompted && !isStandalone && mainScreen === 'app') {
      const timer = setTimeout(() => {
        setShowPwaInstallModal(true);
      }, 3000); // 3 segundos apos estar no painel principal
      return () => clearTimeout(timer);
    }
  }, [currentUser, pwaPrompted, isStandalone, mainScreen]);

  // Sync URL hash with active view and tab on load & hashchange
  useEffect(() => {
    const handleHashChange = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const rawHash = window.location.hash.replace('#', '');
      const [hashRoute, hashQuery] = rawHash.split('?');
      const hashParams = new URLSearchParams(hashQuery || '');
      
      const proId = searchParams.get('pro') || hashParams.get('pro');
      setPreSelectedProId(proId || undefined);

      if (isTeamMember) {
        if (hashRoute === 'agendamento' || hashRoute === 'public' || searchParams.get('view') === 'public') {
          setViewMode('public');
        } else {
          setViewMode('professional');
        }
        setMainScreen((prev) => (prev === 'landing' ? 'app' : prev));
        return;
      }

      if (hashRoute === 'agendamento' || hashRoute === 'public' || searchParams.get('view') === 'public') {
        setViewMode('public');
        setMainScreen((prev) => (prev === 'landing' ? 'app' : prev));
      } else if (hashRoute === 'profissional') {
        setViewMode('professional');
        setMainScreen((prev) => (prev === 'landing' ? 'app' : prev));
      } else if (hashRoute) {
        setViewMode('admin');
        const tabMap: Record<string, string> = {
          'dashboard': 'dashboard',
          'agenda': 'agenda',
          'equipe': 'professionals',
          'professionals': 'professionals',
          'servicos': 'services',
          'services': 'services',
          'estoque': 'inventory',
          'inventory': 'inventory',
          'financeiro': 'financial',
          'financial': 'financial',
          'clientes': 'clients',
          'clients': 'clients',
          'promocoes': 'promotions',
          'promotions': 'promotions',
          'marketing': 'marketing',
          'divulgacao': 'marketing'
        };
        if (tabMap[hashRoute]) {
          setCurrentTab(tabMap[hashRoute]);
        }
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isTeamMember]);

  // Force team members to stay in non-admin views
  useEffect(() => {
    if (isTeamMember && viewMode === 'admin') {
      setViewMode('professional');
    }
  }, [isTeamMember, viewMode]);

  // Update URL hash when currentTab or viewMode changes while preserving salon query params
  useEffect(() => {
    if (mainScreen !== 'app' && mainScreen !== 'demo') return;
    const currentUrlSalon = getSalonIdFromUrl();
    const salonQuery = currentUrlSalon ? `?salon=${currentUrlSalon}` : '';

    if (viewMode === 'public') {
      const targetHash = `#agendamento${salonQuery}`;
      if (window.location.hash !== targetHash && window.location.hash !== '#agendamento') {
        window.history.replaceState(null, '', targetHash);
      }
    } else if (viewMode === 'professional') {
      const targetHash = `#profissional${salonQuery}`;
      if (window.location.hash !== targetHash && window.location.hash !== '#profissional') {
        window.history.replaceState(null, '', targetHash);
      }
    } else {
      const hashNameMap: Record<string, string> = {
        'dashboard': '#dashboard',
        'agenda': '#agenda',
        'professionals': '#equipe',
        'services': '#servicos',
        'inventory': '#estoque',
        'financial': '#financeiro',
        'clients': '#clientes',
        'promotions': '#promocoes',
        'marketing': '#marketing'
      };
      const baseHash = hashNameMap[currentTab] || '#dashboard';
      const newHash = salonQuery ? `${baseHash}${salonQuery}` : baseHash;
      if (window.location.hash !== newHash && window.location.hash !== baseHash) {
        window.history.replaceState(null, '', newHash);
      }
    }
  }, [currentTab, viewMode, mainScreen]);

  // Modal States
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');

  // Firebase Auth State Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
      if (user) {
        setMainScreen((prev) => (prev === 'landing' || prev === 'demo' ? 'app' : prev));

        // O vínculo profissional vem do Firestore (professional_accounts),
        // criado no aceite do convite do dono. Nada de confiar em
        // localStorage para liberar acesso de equipe.
        getLinkedProfessionalAccount(user.email || '').then((link) => {
          if (link) {
            setIsTeamMember(true);
            setTeamMemberSalonId(link.salonId);
            setTeamMemberProId(link.proId);
            localStorage.setItem('marcat_is_team_member', 'true');
            localStorage.setItem('marcat_team_member_salon_id', link.salonId);
            localStorage.setItem('marcat_team_member_pro_id', link.proId);
            setViewMode('professional');
            if (link.proId) {
              setPreSelectedProId(link.proId);
            }
          } else {
            setIsTeamMember(false);
            setTeamMemberSalonId(null);
            setTeamMemberProId(null);
            localStorage.removeItem('marcat_is_team_member');
            localStorage.removeItem('marcat_team_member_salon_id');
            localStorage.removeItem('marcat_team_member_pro_id');
          }
        });
      } else {
        setIsTeamMember(false);
        setTeamMemberSalonId(null);
        setTeamMemberProId(null);
        localStorage.removeItem('marcat_is_team_member');
        localStorage.removeItem('marcat_team_member_salon_id');
        localStorage.removeItem('marcat_team_member_pro_id');
      }
    });
    return () => unsub();
  }, []);

  // Prevent logged in users from seeing landing or demo screens
  useEffect(() => {
    if (currentUser && (mainScreen === 'landing' || mainScreen === 'demo')) {
      setMainScreen('app');
    }
  }, [currentUser, mainScreen]);

  // Reload local state when activeSalonId changes
  useEffect(() => {
    if (authLoading || viewMode === 'public') return;
    const data = loadStorageData(activeSalonId);
    setSalonConfig(data.config);
    setProfessionals(data.professionals);
    setServices(data.services);
    setProducts(data.products);
    setAppointments(data.appointments);
    setFinancialRecords(data.financial);
    setClients(data.clients);
    setStockTransactions(data.stockTransactions);
    setPromotions(data.promotions);
    if (data.notifications) setNotifications(data.notifications);
    if (data.notificationSettings) setNotificationSettings(data.notificationSettings);
  }, [activeSalonId, authLoading]);

  const isPublicView = viewMode === 'public';
  const canAccessFullSalon = Boolean(currentUser) && !isPublicView && (
    isTeamMember ? teamMemberSalonId === activeSalonId : currentUser!.uid === activeSalonId
  );

  // Visitante: assina SOMENTE o documento público enxuto.
  // Sem financeiro/clientes/custo/token e sem gravar o salão no aparelho.
  useEffect(() => {
    if (!isPublicView) return;
    setPublicProfileLoaded(false);
    if (activeSalonId === 'demo' || activeSalonId === 'default') {
      const demo = loadStorageData('demo');
      setPublicProfile(buildPublicSalonProfile({
        config: demo.config,
        professionals: demo.professionals,
        services: demo.services,
        appointments: demo.appointments,
        promotions: demo.promotions
      }));
      setPublicProfileLoaded(true);
      return;
    }
    return subscribeToPublicSalonProfile(activeSalonId, (profile) => {
      setPublicProfile(profile);
      setPublicProfileLoaded(true);
    });
  }, [isPublicView, activeSalonId]);

  // Dono/profissional vinculado republica o documento público
  // sempre que os dados internos mudam.
  useEffect(() => {
    if (!canAccessFullSalon || !salonConfig?.name) return;
    const timer = setTimeout(() => {
      // Migração: agendamento antigo sem entrada na trava ganha a
      // entrada agora (só futuros que ocupam horário).
      ensureAppointmentSlotLocks(appointments, activeSalonId);
      publishPublicSalonProfile(activeSalonId, {
        config: salonConfig,
        professionals,
        services,
        appointments,
        promotions
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [canAccessFullSalon, activeSalonId, salonConfig, professionals, services, appointments, promotions]);

  // Seed & Subscribe to Firestore real-time updates for activeSalonId
  // Só para dono/profissional vinculado logado. Visitante e demo
  // não assinam as coleções internas.
  useEffect(() => {
    if (authLoading || !canAccessFullSalon) return;
    let unsubscribe: (() => void) | null = null;

    seedInitialFirestoreDataIfEmpty(activeSalonId, {
      email: currentUser?.email,
      displayName: currentUser?.displayName
    }).then(() => {
      unsubscribe = subscribeToSalonData(activeSalonId, {
        onConfig: (cfg) => {
          if (cfg && cfg.name) {
            setSalonConfig(cfg);
            saveStorageData('beauty_salon_config_v1', cfg, activeSalonId);
          }
        },
        onProfessionals: (pros) => {
          setProfessionals(pros);
          saveStorageData('beauty_salon_professionals_v1', pros, activeSalonId);
        },
        onServices: (srvs) => {
          setServices(srvs);
          saveStorageData('beauty_salon_services_v1', srvs, activeSalonId);
        },
        onProducts: (prods) => {
          setProducts(prods);
          saveStorageData('beauty_salon_products_v1', prods, activeSalonId);
        },
        onAppointments: (apts) => {
          setAppointments(apts);
          saveStorageData('beauty_salon_appointments_v1', apts, activeSalonId);
        },
        onFinancial: (fin) => {
          setFinancialRecords(fin);
          saveStorageData('beauty_salon_financial_v1', fin, activeSalonId);
        },
        onClients: (clis) => {
          setClients(clis);
          saveStorageData('beauty_salon_clients_v1', clis, activeSalonId);
        },
        onStockTx: (txs) => {
          setStockTransactions(txs);
          saveStorageData('beauty_salon_stock_tx_v1', txs, activeSalonId);
        },
        onPromotions: (promos) => {
          setPromotions(promos);
          saveStorageData('beauty_salon_promotions_v1', promos, activeSalonId);
        },
        onNotifications: (notifs) => {
          setNotifications(notifs);
          saveStorageData('beauty_salon_notifications_v1', notifs, activeSalonId);
        },
        onNotificationSettings: (settings) => {
          setNotificationSettings(settings);
          saveStorageData('beauty_salon_notif_settings_v1', settings, activeSalonId);
        }
      });
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [activeSalonId, currentUser, authLoading, canAccessFullSalon]);

  // Check URL parameters on mount for public link or QR Code navigation
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'public') {
      setViewMode('public');
      const proParam = params.get('pro');
      if (proParam) {
        setPreSelectedProId(proParam);
      }
    }
  }, []);

  // Dynamically update document title based on salon name
  useEffect(() => {
    const titleName = viewMode === 'public' ? publicProfile?.config?.name : (currentUser || mainScreen === 'demo' ? salonConfig?.name : undefined);
    document.title = titleName ? `Marcaí - ${titleName}` : 'Marcaí - Sistema de Agendamento';
  }, [salonConfig?.name, publicProfile?.config?.name, viewMode, currentUser, mainScreen]);

  // Sync state to LocalStorage and Firestore scoped to activeSalonId
  const updateConfig = (newConfig: SalonConfig) => {
    setSalonConfig(newConfig);
    saveStorageData('beauty_salon_config_v1', newConfig, activeSalonId);
    saveConfigToFirestore(newConfig, activeSalonId);
    showToast('Informações do salão salvas com sucesso!', 'success');
  };

  const updateProfessionals = (newPros: Professional[]) => {
    setProfessionals(newPros);
    saveStorageData('beauty_salon_professionals_v1', newPros, activeSalonId);
  };

  const updateServices = (newSrvs: Service[]) => {
    setServices(newSrvs);
    saveStorageData('beauty_salon_services_v1', newSrvs, activeSalonId);
  };

  const updateProducts = (newProds: Product[]) => {
    setProducts(newProds);
    saveStorageData('beauty_salon_products_v1', newProds, activeSalonId);
  };

  const updateAppointments = (newApts: Appointment[]) => {
    setAppointments(newApts);
    saveStorageData('beauty_salon_appointments_v1', newApts, activeSalonId);
  };

  const updateFinancial = (newFin: FinancialRecord[]) => {
    setFinancialRecords(newFin);
    saveStorageData('beauty_salon_financial_v1', newFin, activeSalonId);
  };

  const updateClientsList = (newClients: Client[]) => {
    setClients(newClients);
    saveStorageData('beauty_salon_clients_v1', newClients, activeSalonId);
  };

  const updateStockTxList = (newTx: StockTransaction[]) => {
    setStockTransactions(newTx);
    saveStorageData('beauty_salon_stock_tx_v1', newTx, activeSalonId);
  };

  // HANDLERS: Appointments
  // Criação manual do dono respeita a trava: salva primeiro (transação
  // confere sobreposição); em conflito, avisa e relança para a tela
  // manter o formulário aberto. Notificação/cliente só depois de gravar.
  const handleAddAppointment = async (rawApt: Appointment) => {
    const newApt = {
      ...rawApt,
      clientName: (rawApt.clientName || '').trim(),
      clientPhone: (rawApt.clientPhone || '').trim(),
      clientEmail: rawApt.clientEmail ? rawApt.clientEmail.trim() : undefined,
    };
    try {
      await saveAppointmentToFirestore(newApt, activeSalonId);
    } catch (err) {
      showToast(
        isSlotTakenError(err)
          ? 'Esse horário acabou de ser reservado. Escolha outro horário.'
          : 'Não foi possível salvar o agendamento. Confira a conexão e tente de novo.',
        'warning'
      );
      throw err;
    }
    const updated = [newApt, ...appointments];
    updateAppointments(updated);

    // Push notifications for BOTH Professional and Client
    const srvName = services.find((s) => s.id === newApt.serviceId)?.name || 'Serviço';
    const proName = professionals.find((p) => p.id === newApt.professionalId)?.name || 'Profissional';

    dispatchPushNotification(
      'professional',
      '🔔 Novo Agendamento!',
      `${newApt.clientName} agendou ${srvName} para ${formatDateBR(newApt.date)} às ${newApt.time}.`,
      'appointment_new',
      { professionalId: newApt.professionalId }
    );

    dispatchPushNotification(
      'client',
      '✅ Agendamento Solicitado!',
      `Seu agendamento de ${srvName} com ${proName} para ${formatDateBR(newApt.date)} às ${newApt.time} foi recebido.`,
      'appointment_new',
      { clientId: newApt.clientPhone }
    );

    // Sync or create Client Record
    const existingClientIndex = clients.findIndex(
      (c) => (c.phone || '').replace(/\D/g, '') === (newApt.clientPhone || '').replace(/\D/g, '')
    );

    if (existingClientIndex >= 0) {
      const updatedClients = [...clients];
      updatedClients[existingClientIndex] = {
        ...updatedClients[existingClientIndex],
        name: newApt.clientName, // update name
        email: newApt.clientEmail || updatedClients[existingClientIndex].email,
        notes: newApt.notes || updatedClients[existingClientIndex].notes,
        totalVisits: updatedClients[existingClientIndex].totalVisits, // do not increment here
        lastVisit: newApt.date
      };
      updateClientsList(updatedClients);
      saveClientToFirestore(updatedClients[existingClientIndex], activeSalonId);
    } else {
      const newClientObj: Client = {
        id: 'cli-' + Date.now(),
        name: newApt.clientName,
        phone: newApt.clientPhone,
        email: newApt.clientEmail,
        notes: newApt.notes,
        totalVisits: 0, // start at 0, increment on checkout
        totalSpent: 0,
        lastVisit: newApt.date,
        createdAt: newApt.date
      };
      updateClientsList([newClientObj, ...clients]);
      saveClientToFirestore(newClientObj, activeSalonId);
    }
  };

  // Pedido do visitante: grava só o pedido 'pending' validado, com a
  // trava de horário na mesma transação. Não cria cliente, não
  // notifica como confirmado e não lê nada interno. Erro (inclusive
  // SlotTakenError) sobe para a página pública mostrar e pedir outro
  // horário — nada de tela de "confirmado" sem ter gravado.
  const handlePublicAddAppointment = async (rawApt: Appointment) => {
    const pendingApt: Appointment = { ...rawApt, status: 'pending', origin: 'public' };
    if (activeSalonId === 'demo' || activeSalonId === 'default') {
      if (appointments.some((a) => a.id !== pendingApt.id && appointmentsOverlap(a, pendingApt))) {
        throw new SlotTakenError();
      }
      setAppointments((prev) => [pendingApt, ...prev]);
      return;
    }
    await createPublicAppointmentRequest(pendingApt, activeSalonId);
  };


  // Devolve ao estoque os produtos de um atendimento com baixa feita,
  // uma única vez (stockReturnedAt + tx determinística). Usado ao
  // cancelar, excluir o agendamento ou excluir o lançamento de venda
  // de produtos — excluir o lançamento sem devolver deixava o saldo
  // menor para sempre (teste profundo 02/01/2027).
  const returnStockForAppointment = (apt: Appointment, reason: string, persistAppointment = true): boolean => {
    if (!alreadyDeducted(apt, stockTransactions) || alreadyReturned(apt, stockTransactions)) return false;
    const items = aggregateItems(apt.itemsPurchased || []);
    if (items.length === 0) return false;
    const returnedApt = { ...apt, stockReturnedAt: new Date().toISOString() };
    if (persistAppointment) {
      updateAppointments(appointments.map((a) => (a.id === returnedApt.id ? returnedApt : a)));
      saveAppointmentToFirestore(returnedApt, activeSalonId);
    }
    let prods = [...products];
    let txs = [...stockTransactions];
    items.forEach((item) => {
      const idx = prods.findIndex((prod) => prod.id === item.productId);
      if (idx >= 0) {
        prods[idx] = { ...prods[idx], stock: prods[idx].stock + item.quantity };
        saveProductToFirestore(prods[idx], activeSalonId);
        const tx: StockTransaction = {
          id: returnTxId(apt.id, item.productId),
          productId: item.productId, productName: item.productName, type: 'in',
          quantity: item.quantity,
          date: new Date().toISOString().replace('T', ' ').substring(0, 16),
          note: `Devolução ${reason} do agendamento ${apt.id}`,
          appointmentId: apt.id
        };
        txs.unshift(tx); saveStockTxToFirestore(tx, activeSalonId);
      }
    });
    updateProducts(prods); updateStockTxList(txs);
    return true;
  };

  // Atualizar (confirmar/cancelar/recusar/reagendar/concluir) passa
  // pela trava: confirmar duplicado sobreposto recusa; cancelar,
  // recusar e concluir liberam a entrada na mesma transação. Em erro,
  // a tela continua mostrando o estado anterior e quem chamou recebe
  // a exceção (ex.: não mandar WhatsApp de confirmado).
  const handleUpdateAppointment = async (rawApt: Appointment) => {
    const updatedApt = {
      ...rawApt,
      clientName: (rawApt.clientName || '').trim(),
      clientPhone: (rawApt.clientPhone || '').trim(),
      clientEmail: rawApt.clientEmail ? rawApt.clientEmail.trim() : undefined,
    };
    const originalApt = appointments.find((a) => a.id === updatedApt.id);

    // Trava de decisão: confirmar/recusar só uma vez e nunca mexer
    // em agendamento finalizado (concluído/cancelado/recusado).
    // Vale aqui no app e também nas regras do Firestore.
    if (
      originalApt &&
      !canTransitionAppointmentStatus(originalApt.status, updatedApt.status)
    ) {
      showToast(
        `Este agendamento já está "${APPOINTMENT_STATUS_LABELS[originalApt.status] || originalApt.status}" e não pode mudar para "${APPOINTMENT_STATUS_LABELS[updatedApt.status] || updatedApt.status}".`,
        'warning'
      );
      // Lança para quem chamou não avisar o cliente (WhatsApp) de
      // uma decisão que não foi salva.
      throw new Error('invalid-appointment-transition');
    }

    try {
      await saveAppointmentToFirestore(updatedApt, activeSalonId);
    } catch (err) {
      showToast(
        isSlotTakenError(err)
          ? 'Esse horário acabou de ser reservado por outro agendamento. Cancele ou recuse um dos dois.'
          : 'Não foi possível salvar a alteração. Confira a conexão e tente de novo.',
        'warning'
      );
      throw err;
    }
    const updated = appointments.map((a) => (a.id === updatedApt.id ? updatedApt : a));
    updateAppointments(updated);

    // Cancelar atendimento com baixa feita devolve o estoque uma única vez.
    if (originalApt && updatedApt.status === 'cancelled' && originalApt.status !== 'cancelled') {
      returnStockForAppointment({ ...originalApt, status: 'cancelled' }, 'por cancelamento');
    }

    if (originalApt && originalApt.status !== updatedApt.status) {
      const srvName = services.find((s) => s.id === updatedApt.serviceId)?.name || 'Serviço';
      const statusLabel = APPOINTMENT_STATUS_LABELS[updatedApt.status] || updatedApt.status;
      const isDecision =
        updatedApt.status === 'confirmed' || updatedApt.status === 'rejected';
      const notifType =
        updatedApt.status === 'cancelled' || updatedApt.status === 'rejected'
          ? 'appointment_cancel'
          : 'appointment_status';

      dispatchPushNotification(
        'client',
        updatedApt.status === 'confirmed'
          ? '✅ Agendamento Confirmado!'
          : updatedApt.status === 'rejected'
            ? '🙏 Pedido Não Confirmado'
            : '✨ Atualização do Agendamento',
        updatedApt.status === 'confirmed'
          ? `Seu agendamento de ${srvName} para ${formatDateBR(updatedApt.date)} às ${updatedApt.time} foi confirmado.`
          : updatedApt.status === 'rejected'
            ? `Não conseguimos confirmar seu pedido de ${srvName} para ${formatDateBR(updatedApt.date)} às ${updatedApt.time}. Escolha outro horário, por favor.`
            : `Seu agendamento de ${srvName} foi atualizado para "${statusLabel}".`,
        notifType,
        { clientId: updatedApt.clientPhone }
      );

      dispatchPushNotification(
        'professional',
        isDecision
          ? updatedApt.status === 'confirmed'
            ? '✅ Pedido Confirmado'
            : '🚫 Pedido Recusado'
          : '📌 Status Alterado',
        isDecision
          ? `Pedido de ${updatedApt.clientName} (${srvName}, ${formatDateBR(updatedApt.date)} às ${updatedApt.time}) foi ${updatedApt.status === 'confirmed' ? 'confirmado' : 'recusado'}.`
          : `Agendamento de ${updatedApt.clientName} alterado para "${statusLabel}".`,
        notifType,
        { professionalId: updatedApt.professionalId }
      );
    }

    // Sync Client Name if updated via Agenda
    if (originalApt && originalApt.clientName !== updatedApt.clientName) {
      const existingClientIndex = clients.findIndex(
        (c) => (c.phone || '').replace(/\D/g, '') === (updatedApt.clientPhone || '').replace(/\D/g, '')
      );
      if (existingClientIndex >= 0) {
        const updatedClients = [...clients];
        updatedClients[existingClientIndex] = {
          ...updatedClients[existingClientIndex],
          name: updatedApt.clientName
        };
        updateClientsList(updatedClients);
        saveClientToFirestore(updatedClients[existingClientIndex], activeSalonId);
      }
    }
  };

  // Checkout Appointment (Complete & Pay)
  // Concluir libera a trava; grava o agendamento antes de financeiro/
  // estoque para não lançar receita de checkout que não salvou.
  const handleCheckoutAppointment = async (
    appointment: Appointment,
    paymentMethod: PaymentMethod,
    itemsPurchased: PurchasedProductItem[]
  ) => {
    const currentApt = appointments.find((a) => a.id === appointment.id);
    if (currentApt && isTerminalAppointmentStatus(currentApt.status)) {
      showToast(
        `Este agendamento já está "${APPOINTMENT_STATUS_LABELS[currentApt.status] || currentApt.status}" e não pode ser finalizado de novo.`,
        'warning'
      );
      return;
    }
    // Baixa uma vez só: checkout repetido não baixa de novo nem duplica financeiro.
    if (appointment.status === 'completed' || alreadyDeducted(appointment, stockTransactions)) {
      showToast('Este atendimento já foi finalizado e o estoque já foi baixado.', 'warning');
      return;
    }
    // Estoque insuficiente bloqueia ANTES de gravar qualquer coisa
    // (mesmo padrão do StockMovementModal: sem saldo negativo).
    const shortages = findShortages(products, itemsPurchased);
    if (shortages.length > 0) {
      const first = shortages[0];
      showToast(`Estoque insuficiente de ${first.productName}: pediu ${first.requested}, tem ${first.available}. Não é permitido saldo negativo.`, 'error');
      return;
    }
    const pro = professionals.find((p) => p.id === appointment.professionalId);
    const serviceFee = appointment.price;
    const commissionPct = pro ? pro.commissionRate : 50;
    const commissionAmount = (serviceFee * commissionPct) / 100;

    const productFee = itemsPurchased.reduce(
      (acc, item) => acc + item.quantity * item.unitPrice,
      0
    );
    const totalRevenue = serviceFee + productFee;

    // 1. Update Appointment Status to completed & paid
    const completedApt: Appointment = {
      ...appointment,
      status: 'completed',
      isPaid: true,
      paymentMethod,
      itemsPurchased,
      commissionAmount,
      stockDeductedAt: itemsPurchased.length > 0 ? new Date().toISOString() : appointment.stockDeductedAt
    };

    try {
      await saveAppointmentToFirestore(completedApt, activeSalonId);
    } catch (err) {
      showToast('Não foi possível concluir o atendimento. Confira a conexão e tente de novo.', 'warning');
      throw err;
    }
    const updatedApts = appointments.map((a) => (a.id === appointment.id ? completedApt : a));
    updateAppointments(updatedApts);

    dispatchPushNotification(
      'client',
      '🧾 Comprovante de Atendimento',
      `Obrigado pela visita, ${appointment.clientName}! Atendimento concluído no valor de R$ ${totalRevenue.toFixed(2)}.`,
      'financial',
      { clientId: appointment.clientPhone }
    );

    dispatchPushNotification(
      'professional',
      '💰 Atendimento Finalizado',
      `Atendimento de ${appointment.clientName} finalizado. Comissão gerada: R$ ${commissionAmount.toFixed(2)}.`,
      'financial',
      { professionalId: appointment.professionalId }
    );

    // 2. Financial Entry for Service Income
    const serviceIncomeRecord: FinancialRecord = {
      id: 'fin-' + Date.now(),
      type: 'income',
      category: 'servicos',
      description: `Serviço: ${services.find((s) => s.id === appointment.serviceId)?.name || 'Atendimento'} - ${appointment.clientName}`,
      amount: serviceFee,
      date: appointment.date,
      paymentMethod,
      relatedAppointmentId: appointment.id,
      professionalId: appointment.professionalId
    };

    let newFinancialRecords = [serviceIncomeRecord, ...financialRecords];
    saveFinancialToFirestore(serviceIncomeRecord, activeSalonId);

    // 3. Financial Entry for Product Income (if items attached)
    if (productFee > 0) {
      const productIncomeRecord: FinancialRecord = {
        id: 'fin-prod-' + Date.now(),
        type: 'income',
        category: 'venda_produtos',
        description: `Venda de Produtos (${itemsPurchased.map((i) => i.productName).join(', ')}) - ${appointment.clientName}`,
        amount: productFee,
        date: appointment.date,
        paymentMethod,
        relatedAppointmentId: appointment.id
      };
      newFinancialRecords.unshift(productIncomeRecord);
      saveFinancialToFirestore(productIncomeRecord, activeSalonId);
    }

    updateFinancial(newFinancialRecords);

    // 4. Deduct Product Stock & Log Stock Transactions
    if (itemsPurchased.length > 0) {
      let updatedProds = [...products];
      let newStockTxs = [...stockTransactions];

      aggregateItems(itemsPurchased).forEach((item) => {
        const prodIndex = updatedProds.findIndex((p) => p.id === item.productId);
        if (prodIndex >= 0) {
          updatedProds[prodIndex] = { ...updatedProds[prodIndex], stock: updatedProds[prodIndex].stock - item.quantity };
          saveProductToFirestore(updatedProds[prodIndex], activeSalonId);

          const stTx: StockTransaction = {
            id: saleTxId(appointment.id, item.productId),
            productId: item.productId,
            productName: item.productName,
            type: 'sale',
            quantity: item.quantity,
            date: new Date().toISOString().replace('T', ' ').substring(0, 16),
            note: `Venda atrelada ao agendamento ${appointment.id}`,
            appointmentId: appointment.id
          };
          newStockTxs.unshift(stTx);
          saveStockTxToFirestore(stTx, activeSalonId);
        }
      });

      updateProducts(updatedProds);
      updateStockTxList(newStockTxs);
    }

    // 5. Update Client Total Spent & Visits
    const clientIndex = clients.findIndex(
      (c) => (c.phone || '').replace(/\D/g, '') === (appointment.clientPhone || '').replace(/\D/g, '')
    );
    if (clientIndex >= 0) {
      const updatedClients = [...clients];
      updatedClients[clientIndex].totalSpent += totalRevenue;
      updatedClients[clientIndex].totalVisits += 1; // Increment on checkout
      updateClientsList(updatedClients);
      saveClientToFirestore(updatedClients[clientIndex], activeSalonId);
    }
  };

  // HANDLERS: Products & Stock
  const handleAddProduct = (prod: Product) => {
    const duplicate = findDuplicateProductByBarcode(products, prod.sku || '');
    if (duplicate) {
      showToast(`Já existe "${duplicate.name}" com esse código de barras. Edite o existente ou some ao estoque dele.`, 'error');
      return;
    }
    updateProducts([prod, ...products]);
    saveProductToFirestore(prod, activeSalonId);
    showToast('Produto cadastrado com sucesso!', 'success');
  };

  const handleUpdateProduct = (prod: Product) => {
    const duplicate = findDuplicateProductByBarcode(products, prod.sku || '', prod.id);
    if (duplicate) {
      showToast(`Já existe "${duplicate.name}" com esse código de barras. Edite o existente ou some ao estoque dele.`, 'error');
      return;
    }
    updateProducts(products.map((p) => (p.id === prod.id ? prod : p)));
    saveProductToFirestore(prod, activeSalonId);
    showToast('Produto atualizado com sucesso!', 'success');
  };

  const handleStockMovement = async (
    productId: string,
    type: 'in' | 'out' | 'adjustment' | 'loss' | 'return',
    qty: number,
    note?: string
  ) => {
    // 1. Centralized lookup: Try Firestore first to get authoritative product document
    let targetProd: Product | null = null;
    try {
      targetProd = await fetchProductFromFirestore(productId, activeSalonId);
    } catch (e) {
      console.warn('[handleStockMovement] Firestore fetch error, fallback to local cache:', e);
    }

    // Fallback to local state if not found in Firestore or during offline/transient state
    if (!targetProd) {
      const localFound = products.find((p) => p.id === productId || p.sku === productId);
      if (localFound) {
        targetProd = { ...localFound };
      }
    }

    if (!targetProd) {
      showToast('Produto não encontrado para movimentação.', 'error');
      return;
    }

    const previousStock = Number(targetProd.stock) || 0;
    let nextStock = previousStock;

    if (type === 'in' || type === 'return') {
      nextStock += qty;
    } else if (type === 'out' || type === 'loss') {
      nextStock = Math.max(0, targetProd.stock - qty);
    } else if (type === 'adjustment') {
      nextStock = Math.max(0, qty);
    }

    targetProd.stock = nextStock;

    // 2. Persist updated product to Firestore (Primary) & update local cache/state
    await saveProductToFirestore(targetProd, activeSalonId);

    const updatedProds = products.map((p) => (p.id === targetProd!.id || p.sku === targetProd!.sku ? targetProd! : p));
    if (!updatedProds.some((p) => p.id === targetProd!.id)) {
      updatedProds.push(targetProd);
    }
    updateProducts(updatedProds);

    // 3. Log and persist Stock Transaction to Firestore
    const newTx: StockTransaction = {
      id: 'st-' + Date.now(),
      productId: targetProd.id,
      productName: targetProd.name,
      type: type === 'in' ? 'in' : type === 'out' ? 'out' : 'adjustment',
      quantity: type === 'adjustment' ? Math.abs(nextStock - previousStock) : qty,
      date: new Date().toISOString().replace('T', ' ').substring(0, 16),
      note: note || (type === 'in' ? 'Entrada manual' : type === 'out' ? 'Saída manual' : type === 'loss' ? 'Perda / Avaria' : type === 'return' ? 'Devolução' : 'Ajuste de inventário')
    };

    updateStockTxList([newTx, ...stockTransactions]);
    await saveStockTxToFirestore(newTx, activeSalonId);

    const typeLabel =
      type === 'in'
        ? 'Entrada'
        : type === 'out'
        ? 'Saída'
        : type === 'loss'
        ? 'Perda / Avaria'
        : type === 'return'
        ? 'Devolução'
        : 'Ajuste';

    showToast(`Movimentação de estoque (${typeLabel}) realizada! Saldo atualizado: ${nextStock}`, 'success');
  };

  // Direct Product Sale
  const handleDirectSale = (
    clientName: string,
    items: { product: Product; qty: number }[],
    paymentMethod: PaymentMethod
  ): DirectSaleResult => {
    const shortages = findShortages(products, items.map((i) => ({ productId: i.product.id, productName: i.product.name, quantity: i.qty, unitPrice: i.product.sellingPrice })));
    if (shortages.length > 0) {
      const error = `Estoque insuficiente de ${shortages[0].productName}: pediu ${shortages[0].requested}, tem ${shortages[0].available}. Não é permitido saldo negativo.`;
      showToast(error, 'error');
      return { ok: false, error };
    }
    const totalSale = items.reduce((acc, curr) => acc + curr.product.sellingPrice * curr.qty, 0);
    const saleId = 'venda-' + Date.now();

    // 1. Financial Income Entry
    const newFin: FinancialRecord = {
      id: 'fin-' + saleId,
      type: 'income',
      category: 'venda_produtos',
      description: `Venda Direta (${items.map((i) => `${i.qty}x ${i.product.name}`).join(', ')}) - ${clientName}`,
      amount: totalSale,
      date: TODAY_STR,
      paymentMethod
    };
    updateFinancial([newFin, ...financialRecords]);
    saveFinancialToFirestore(newFin, activeSalonId);

    // 2. Deduct Stock & Log Tx
    let updatedProds = [...products];
    let newTxList = [...stockTransactions];

    items.forEach((i) => {
      const pIdx = updatedProds.findIndex((p) => p.id === i.product.id);
      if (pIdx >= 0) {
        updatedProds[pIdx].stock = Math.max(0, updatedProds[pIdx].stock - i.qty);
        saveProductToFirestore(updatedProds[pIdx], activeSalonId);

        const stTx: StockTransaction = {
          id: 'st-' + saleId + '-' + i.product.id,
          productId: i.product.id,
          productName: i.product.name,
          type: 'sale',
          quantity: i.qty,
          date: new Date().toISOString().replace('T', ' ').substring(0, 16),
          note: `Venda Direta para ${clientName}`
        };
        newTxList.unshift(stTx);
        saveStockTxToFirestore(stTx, activeSalonId);
      }
    });

    updateProducts(updatedProds);
    updateStockTxList(newTxList);
    return { ok: true, saleId, total: totalSale };
  };

  // HANDLERS: Team & Services
  const handleAddProfessional = (pro: Professional) => {
    updateProfessionals([...professionals, pro]);
    saveProfessionalToFirestore(pro, activeSalonId);
    // Cadastrar NÃO libera acesso: o vínculo só nasce quando o
    // profissional aceita o convite (link de 7 dias, uso único)
    // logado com o e-mail cadastrado. Ver botão Convidar na Equipe.
    showToast('Profissional cadastrado! Gere o convite dele na Equipe para liberar o acesso.', 'success');
  };

  const handleUpdateProfessional = (pro: Professional) => {
    const previous = professionals.find((p) => p.id === pro.id);
    updateProfessionals(professionals.map((p) => (p.id === pro.id ? pro : p)));
    saveProfessionalToFirestore(pro, activeSalonId);
    // Trocou o e-mail: o vínculo do e-mail antigo cai e o novo
    // precisa aceitar um convite novo.
    if (
      previous?.email &&
      previous.email.trim().toLowerCase() !== (pro.email || '').trim().toLowerCase() &&
      currentUser && currentUser.uid === activeSalonId
    ) {
      unlinkProfessionalAccount(previous.email);
    }
    showToast('Profissional atualizado com sucesso!', 'success');
  };

  const handleDeleteProfessional = (proId: string) => {
    const previous = professionals.find((p) => p.id === proId);
    updateProfessionals(professionals.filter((p) => p.id !== proId));
    deleteProfessionalFromFirestore(proId, activeSalonId);
    if (previous?.email && currentUser && currentUser.uid === activeSalonId) {
      unlinkProfessionalAccount(previous.email);
    }
    showToast('Profissional excluído com sucesso!', 'success');
  };

  // Aceite do convite confirmado no Firestore: registra a sessão de
  // equipe (a navegação para a área do profissional é o botão da tela).
  const handleInviteAccepted = (link: { salonId: string; proId: string }) => {
    setIsTeamMember(true);
    setTeamMemberSalonId(link.salonId);
    setTeamMemberProId(link.proId);
    localStorage.setItem('marcat_is_team_member', 'true');
    localStorage.setItem('marcat_team_member_salon_id', link.salonId);
    localStorage.setItem('marcat_team_member_pro_id', link.proId);
    setViewMode('professional');
    setPreSelectedProId(link.proId);
  };

  const handleDeleteService = (srvId: string) => {
    updateServices(services.filter((s) => s.id !== srvId));
    deleteServiceFromFirestore(srvId, activeSalonId);
    showToast('Serviço excluído com sucesso!', 'success');
  };

  const handleDeleteClient = (clientId: string) => {
    updateClientsList(clients.filter((c) => c.id !== clientId));
    deleteClientFromFirestore(clientId, activeSalonId);
    showToast('Cliente excluído com sucesso!', 'success');
  };

  const handleDeleteProduct = (prodId: string) => {
    updateProducts(products.filter((p) => p.id !== prodId));
    deleteProductFromFirestore(prodId, activeSalonId);
    showToast('Produto excluído com sucesso!', 'success');
  };

  const handleDeleteFinancialRecord = (recordId: string) => {
    const record = financialRecords.find((r) => r.id === recordId);
    // Excluir a venda de produtos devolve o estoque (uma única vez).
    if (record?.category === 'venda_produtos' && record.relatedAppointmentId) {
      const apt = appointments.find((a) => a.id === record.relatedAppointmentId);
      if (apt) returnStockForAppointment(apt, 'por exclusão do lançamento de venda');
    }
    updateFinancial(financialRecords.filter((r) => r.id !== recordId));
    deleteFinancialRecordFromFirestore(recordId, activeSalonId);
    showToast('Lançamento financeiro excluído com sucesso!', 'success');
  };

  const handleAddService = (srv: Service) => {
    updateServices([...services, srv]);
    saveServiceToFirestore(srv, activeSalonId);
    showToast('Serviço cadastrado com sucesso!', 'success');
  };

  const handleUpdateService = (srv: Service) => {
    updateServices(services.map((s) => (s.id === srv.id ? srv : s)));
    saveServiceToFirestore(srv, activeSalonId);
    showToast('Serviço atualizado com sucesso!', 'success');
  };

  const handleAddFinancialRecord = (rec: FinancialRecord) => {
    updateFinancial([rec, ...financialRecords]);
    saveFinancialToFirestore(rec, activeSalonId);
  };

  const handleAddClient = (cli: Client) => {
    updateClientsList([cli, ...clients]);
    saveClientToFirestore(cli, activeSalonId);
  };

  const handleCompleteOnboarding = (
    newConfig: SalonConfig,
    firstPro: Professional,
    initialSrvs: Service[]
  ) => {
    updateConfig(newConfig);

    updateProfessionals([firstPro]);
    saveProfessionalToFirestore(firstPro, activeSalonId);

    updateServices(initialSrvs);
    initialSrvs.forEach((srv) => saveServiceToFirestore(srv, activeSalonId));

    setMainScreen('app');
  };

  const executeClearDemoData = async () => {
    await clearSalonDemoDataInFirestore(activeSalonId);
    setAppointments([]);
    setFinancialRecords([]);
    setClients([]);
    setStockTransactions([]);
    saveStorageData('beauty_salon_appointments_v1', [], activeSalonId);
    saveStorageData('beauty_salon_financial_v1', [], activeSalonId);
    saveStorageData('beauty_salon_clients_v1', [], activeSalonId);
    saveStorageData('beauty_salon_stock_tx_v1', [], activeSalonId);
    showToast('Dados de teste redefinidos com sucesso!', 'success');
  };

  const handleClearDemoData = () => {
    setShowClearDemoConfirm(true);
  };

  if (mainScreen === 'landing') {
    return (
      <>
        <LandingPage
          onStartDemo={() => setMainScreen('demo')}
          onOpenAuth={(mode) => {
            setAuthModalMode(mode || 'login');
            setIsAuthModalOpen(true);
          }}
          onOpenProJoin={() => setMainScreen('pro-join')}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          currentUser={currentUser}
          initialMode={authModalMode}
          onAuthSuccess={(isNewUser) => {
            setCurrentUser(auth.currentUser);
            setIsAuthModalOpen(false);
            setMainScreen(isNewUser ? 'onboarding' : 'app');
          }}
        />
      </>
    );
  }

  if (mainScreen === 'onboarding') {
    return (
      <OnboardingPage
        initialConfig={EMPTY_SALON_CONFIG}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  if (mainScreen === 'pro-join') {
    return (
      <>
        <ProJoinPage
          salonId={getSalonIdFromUrl() || activeSalonId}
          onInviteAccepted={handleInviteAccepted}
          onGoToMainApp={() => setMainScreen('app')}
          onOpenAuth={(mode) => {
            setAuthModalMode(mode || 'login');
            setIsAuthModalOpen(true);
          }}
          currentUser={currentUser}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          currentUser={currentUser}
          initialMode={authModalMode}
          onAuthSuccess={() => {
            // Fica na tela do convite para aceitar (nada de onboarding
            // de salão novo para quem veio pelo convite).
            setCurrentUser(auth.currentUser);
            setIsAuthModalOpen(false);
          }}
        />
      </>
    );
  }

  return (
    <div className={`min-h-screen bg-slate-100 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 selection:bg-amber-400 selection:text-slate-950 transition-colors duration-300 ${viewMode !== 'public' ? 'flex flex-col lg:flex-row' : ''}`}>
      {/* Dynamic Theme Styles Overrides */}
      <style>{`
        :root {
          --brand-primary: ${appPalette.primary};
          --brand-primary-hover: ${appPalette.primaryHover};
          --brand-primary-light: ${appPalette.primaryLight};
          --brand-bg: ${appPalette.bg};
          --brand-card-bg: ${appPalette.cardBg};
          --brand-card-border: ${appPalette.cardBorder};
          --brand-text: ${appPalette.text};
          --brand-text-muted: ${appPalette.textMuted};
          --brand-button-bg: ${appPalette.buttonBg};
          --brand-button-text: ${appPalette.buttonText};
          --brand-accent: ${appPalette.accent};
        }

        /* Selection highlight */
        ::selection {
          background-color: var(--brand-primary) !important;
          color: #ffffff !important;
        }

        /* Primary Action Buttons across all pages & modals */
        .bg-amber-300,
        .bg-amber-400,
        .bg-amber-500,
        .bg-amber-600,
        .bg-amber-700 {
          background-color: var(--brand-button-bg, var(--brand-primary)) !important;
          color: var(--brand-button-text, #ffffff) !important;
        }

        .bg-amber-300 *,
        .bg-amber-400 *,
        .bg-amber-500 *,
        .bg-amber-600 *,
        .bg-amber-700 * {
          color: inherit !important;
        }

        /* Hover states for primary buttons */
        .hover\\:bg-amber-400:hover,
        .hover\\:bg-amber-500:hover,
        .hover\\:bg-amber-600:hover,
        .hover\\:bg-amber-700:hover {
          background-color: var(--brand-primary-hover) !important;
        }

        /* Accent Text & Titles across headers, titles, icons, active tabs */
        .text-amber-300,
        .text-amber-400,
        .text-amber-500,
        .text-amber-600,
        .text-amber-700,
        .text-amber-800,
        .text-amber-900 {
          color: var(--brand-primary) !important;
        }

        .hover\\:text-amber-300:hover,
        .hover\\:text-amber-400:hover,
        .hover\\:text-amber-500:hover,
        .hover\\:text-amber-600:hover {
          color: var(--brand-primary-hover) !important;
        }

        /* Accent Borders & Focus Rings */
        .border-amber-300,
        .border-amber-400,
        .border-amber-500,
        .border-amber-600 {
          border-color: var(--brand-primary) !important;
        }

        .border-amber-500\\/10,
        .border-amber-500\\/20,
        .border-amber-500\\/30,
        .border-amber-400\\/20,
        .border-amber-400\\/30 {
          border-color: color-mix(in srgb, var(--brand-primary) 30%, transparent) !important;
        }

        .focus\\:border-amber-500:focus,
        .focus\\:ring-amber-400:focus,
        .focus\\:ring-amber-500:focus,
        .ring-amber-400,
        .ring-amber-500 {
          border-color: var(--brand-primary) !important;
          --tw-ring-color: var(--brand-primary) !important;
        }

        /* Opacity Tints & Badges */
        .bg-amber-500\\/5,
        .bg-amber-400\\/5 {
          background-color: color-mix(in srgb, var(--brand-primary) 5%, transparent) !important;
        }
        .bg-amber-500\\/10,
        .bg-amber-400\\/10 {
          background-color: color-mix(in srgb, var(--brand-primary) 10%, transparent) !important;
        }
        .bg-amber-500\\/15,
        .bg-amber-400\\/15,
        .bg-amber-500\\/20,
        .bg-amber-400\\/20 {
          background-color: color-mix(in srgb, var(--brand-primary) 20%, transparent) !important;
        }
        .bg-amber-500\\/30,
        .bg-amber-400\\/30 {
          background-color: color-mix(in srgb, var(--brand-primary) 30%, transparent) !important;
        }

        /* Botão primário em gradiente: o fundo vira a cor da marca
           (ex.: azul), então o texto/ícone acompanha a cor calculada
           para o botão — sem isto ficava preto sobre azul (print 02/01/2027) */
        .from-amber-300, .from-amber-400, .from-amber-500, .from-amber-600 {
          color: var(--brand-button-text, #ffffff) !important;
        }
        .from-amber-300 *, .from-amber-400 *, .from-amber-500 *, .from-amber-600 * {
          color: inherit !important;
        }

        /* Gradients */
        .from-amber-500,
        .from-amber-400,
        .from-amber-600 {
          --tw-gradient-from: var(--brand-primary) !important;
          --tw-gradient-to: rgb(255 255 255 / 0) !important;
          --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to) !important;
        }
        .to-amber-300,
        .to-amber-400,
        .to-amber-500,
        .to-amber-600 {
          --tw-gradient-to: var(--brand-primary-hover) !important;
        }
        .via-amber-400,
        .via-amber-500 {
          --tw-gradient-stops: var(--tw-gradient-from), var(--brand-primary), var(--tw-gradient-to) !important;
        }

        /* Ensure Sidebar & Drawer background is strictly solid & non-transparent */
        aside {
          opacity: 1 !important;
        }
        .dark aside,
        aside.bg-slate-950,
        .dark .bg-slate-950 {
          background-color: #0b0f19 !important;
        }
      `}</style>

      {/* Main Container View */}
      {viewMode === 'public' ? (
        <PublicBookingPage
          salonConfig={publicProfile?.config || EMPTY_SALON_CONFIG}
          professionals={publicProfile?.professionals || []}
          services={publicProfile?.services || []}
          appointments={(publicProfile?.busySlots || []).map((slot, i) => ({
            id: `busy-${i}`,
            clientName: '',
            clientPhone: '',
            serviceId: '',
            professionalId: slot.professionalId,
            date: slot.date,
            time: slot.time,
            durationMinutes: slot.durationMinutes,
            price: 0,
            status: 'scheduled' as const,
            createdAt: '',
            marginBeforeMinutes: slot.marginBeforeMinutes,
            marginAfterMinutes: slot.marginAfterMinutes
          }))}
          clients={[]}
          promotions={publicProfile?.promotions || []}
          onAddAppointment={handlePublicAddAppointment}
          onAddClient={() => {}}
          onUpdateAppointment={undefined}
          preSelectedProId={preSelectedProId}
          isLoading={!publicProfileLoaded}
          salonNotFound={publicProfileLoaded && !publicProfile}
          salonId={activeSalonId}
          onBackToAdmin={currentUser ? () => setViewMode('admin') : undefined}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
        />
      ) : (
        <Navbar
          notificationCenter={
            <NotificationCenter
              notifications={notifications}
              settings={notificationSettings}
              notificationSettings={notificationSettings}
              onUpdateSettings={(newSettings) => {
                setNotificationSettings(newSettings);
                saveStorageData('beauty_salon_notif_settings_v1', newSettings, activeSalonId);
                saveNotificationSettingsToFirestore(newSettings, activeSalonId);
              }}
              onMarkAsRead={(id) => {
                const updated = notifications.map((n) => (n.id === id ? { ...n, read: true, isRead: true } : n));
                setNotifications(updated);
                saveStorageData('beauty_salon_notifications_v1', updated, activeSalonId);
                markNotificationAsReadInFirestore(id, activeSalonId);
              }}
              onClearAll={() => {
                setNotifications([]);
                saveStorageData('beauty_salon_notifications_v1', [], activeSalonId);
                clearAllNotificationsFromFirestore(activeSalonId);
              }}
              onDeleteNotification={(id) => {
                const updated = notifications.filter((n) => n.id !== id);
                setNotifications(updated);
                saveStorageData('beauty_salon_notifications_v1', updated, activeSalonId);
                deleteNotificationFromFirestore(id, activeSalonId);
              }}
              onMarkAllAsRead={() => {
                const updated = notifications.map((n) => ({ ...n, read: true, isRead: true }));
                setNotifications(updated);
                saveStorageData('beauty_salon_notifications_v1', updated, activeSalonId);
                markAllNotificationsAsReadInFirestore(activeSalonId);
              }}
              onMarkAllRead={() => {
                const updated = notifications.map((n) => ({ ...n, read: true, isRead: true }));
                setNotifications(updated);
                saveStorageData('beauty_salon_notifications_v1', updated, activeSalonId);
                markAllNotificationsAsReadInFirestore(activeSalonId);
              }}
              onSendTestNotification={(role, title, message, type) => {
                dispatchPushNotification(role, title, message, type);
              }}
              onTriggerTestPush={(title, body, role) => {
                dispatchPushNotification(role, title, body, 'system');
              }}
              viewMode={viewMode}
            />
          }
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          salonConfig={salonConfig}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onResetDemo={resetToDemoData}
          viewMode={viewMode}
          setViewMode={setViewMode}
          currentUser={currentUser}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          mainScreen={mainScreen}
          setMainScreen={setMainScreen}
          isDemoMode={mainScreen === 'demo' || activeSalonId === 'demo'}
          isTeamMember={isTeamMember}
        >
          {viewMode === 'professional' ? (
            <main className="w-full px-4 sm:px-6 lg:px-8 py-6 flex-1">
              <ProfessionalPanelPage
                professionals={professionals}
                appointments={appointments}
                services={services}
                clients={clients}
                salonConfig={salonConfig}
                salonId={activeSalonId}
                onAddProfessional={handleAddProfessional}
                onUpdateProfessional={handleUpdateProfessional}
                onUpdateService={handleUpdateService}
                onCheckoutAppointment={handleCheckoutAppointment}
                onUpdateAppointment={handleUpdateAppointment}
                isTeamMember={isTeamMember}
                teamMemberProId={teamMemberProId}
              />
            </main>
          ) : (
            <main className="w-full px-4 sm:px-6 lg:px-8 py-6 flex-1">
              {currentTab === 'dashboard' && (
                <DashboardPage
                  appointments={appointments}
                  financialRecords={financialRecords}
                  services={services}
                  professionals={professionals}
                  products={products}
                  clients={clients}
                  salonConfig={salonConfig}
                  salonId={activeSalonId}
                  onNavigateTab={setCurrentTab}
                  onUpdateAppointment={handleUpdateAppointment}
                  onOpenNewAppointment={() => setCurrentTab('agenda')}
                  onOpenQuickSale={() => { setAutoOpenSale(true); setCurrentTab('inventory'); }}
                />
              )}

              {currentTab === 'agenda' && (
                <AgendaPage
                  appointments={appointments}
                  professionals={professionals}
                  services={services}
                  clients={clients}
                  products={products}
                  promotions={promotions}
                  salonConfig={salonConfig}
                  salonId={activeSalonId}
                  onAddAppointment={handleAddAppointment}
                  onUpdateAppointment={handleUpdateAppointment}
                  onDeleteAppointment={(id) => {
                    setAppointmentIdToDelete(id);
                  }}
                  onCompleteAppointment={handleCheckoutAppointment}
                />
              )}

              {currentTab === 'professionals' && (
                <ProfessionalsPage
                  professionals={professionals}
                  services={services}
                  salonConfig={salonConfig}
                  salonId={activeSalonId}
                  onAddProfessional={handleAddProfessional}
                  onUpdateProfessional={handleUpdateProfessional}
                  onUpdateSalonConfig={updateConfig}
                  onDeleteProfessional={handleDeleteProfessional}
                />
              )}

              {currentTab === 'services' && (
                <ServicesPage
                  services={services}
                  professionals={professionals}
                  salonId={activeSalonId}
                  onAddService={handleAddService}
                  onUpdateService={handleUpdateService}
                  onDeleteService={handleDeleteService}
                />
              )}

              {currentTab === 'inventory' && (
                <InventoryPage
                  products={products}
                  clients={clients}
                  stockTransactions={stockTransactions}
                  salonConfig={salonConfig}
                  salonId={activeSalonId}
                  onAddProduct={handleAddProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onDeleteProduct={handleDeleteProduct}
                  onStockMovement={handleStockMovement}
                  onDirectSale={handleDirectSale}
                  autoOpenSale={autoOpenSale}
                  onAutoOpenSaleConsumed={() => setAutoOpenSale(false)}
                />
              )}

              {currentTab === 'financial' && (
                <FinancialPage
                  financialRecords={financialRecords}
                  professionals={professionals}
                  appointments={appointments}
                  services={services}
                  products={products}
                  salonConfig={salonConfig}
                  salonId={activeSalonId}
                  onAddRecord={handleAddFinancialRecord}
                  onDeleteRecord={handleDeleteFinancialRecord}
                />
              )}

              {currentTab === 'clients' && (
                <ClientsPage
                  clients={clients}
                  appointments={appointments}
                  salonId={activeSalonId}
                  onAddClient={handleAddClient}
                  onDeleteClient={handleDeleteClient}
                  promotions={promotions}
                  onUpdateClient={(updatedClient) => {
                    const updatedClients = clients.map((c) => (c.id === updatedClient.id ? updatedClient : c));
                    setClients(updatedClients);
                    saveStorageData('beauty_salon_clients_v1', updatedClients, activeSalonId);
                  }}
                />
              )}

              {currentTab === 'promotions' && (
                <PromotionsView
                  promotions={promotions}
                  services={services}
                  onAddPromotion={(newPromo) => {
                    const updated = [newPromo, ...promotions];
                    setPromotions(updated);
                    saveStorageData('beauty_salon_promotions_v1', updated, activeSalonId);
                    savePromotionToFirestore(newPromo, activeSalonId);
                    showToast('Promoção criada com sucesso!', 'success');
                  }}
                  onUpdatePromotion={(updatedPromo) => {
                    const updated = promotions.map((p) => (p.id === updatedPromo.id ? updatedPromo : p));
                    setPromotions(updated);
                    saveStorageData('beauty_salon_promotions_v1', updated, activeSalonId);
                    savePromotionToFirestore(updatedPromo, activeSalonId);
                    showToast('Promoção atualizada!', 'success');
                  }}
                  onDeletePromotion={(promoId) => {
                    const updated = promotions.filter((p) => p.id !== promoId);
                    setPromotions(updated);
                    saveStorageData('beauty_salon_promotions_v1', updated, activeSalonId);
                    deletePromotionFromFirestore(promoId, activeSalonId);
                    showToast('Promoção removida!', 'warning');
                  }}
                />
              )}

              {currentTab === 'marketing' && (
                <MarketingPage
                  salonConfig={salonConfig}
                  professionals={professionals}
                  salonId={activeSalonId}
                />
              )}
            </main>
          )}
        </Navbar>
      )}

      {/* Salon Settings Modal */}
      <SalonSettingsModal
        salonConfig={salonConfig}
        salonId={activeSalonId}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={updateConfig}
      />

      {/* Firebase Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        initialMode={authModalMode}
        onAuthSuccess={(isNewUser) => {
          setCurrentUser(auth.currentUser);
          setIsAuthModalOpen(false);
          setMainScreen(isNewUser ? 'onboarding' : 'app');
        }}
      />

      {/* PWA Install Modal Prompt */}
      <PwaInstallModal
        isOpen={showPwaInstallModal}
        onClose={() => {
          setShowPwaInstallModal(false);
          setPwaPrompted(true);
          localStorage.setItem('marcat_pwa_prompted', 'true');
        }}
        deferredPrompt={deferredPrompt}
      />

      {/* Floating Toasts/Alerts Notification Container */}
      <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl shadow-xl border backdrop-blur-md transition-all duration-300 transform translate-y-0 animate-fade-in ${
              toast.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/30 text-emerald-200'
                : toast.type === 'warning'
                ? 'bg-amber-950/90 border-amber-500/30 text-amber-200'
                : toast.type === 'error'
                ? 'bg-rose-950/90 border-rose-500/30 text-rose-200'
                : 'bg-slate-900/90 border-slate-700/50 text-slate-100'
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-emerald-400" />}
              {toast.type === 'warning' && <AlertCircle className="w-5 h-5 text-amber-400" />}
              {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-400" />}
              {toast.type === 'info' && <Bell className="w-5 h-5 text-sky-400" />}
            </div>
            <div className="flex-1 text-sm font-medium leading-tight">
              {toast.message}
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="shrink-0 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* RESET/CLEAR DEMO DATA CONFIRMATION MODAL */}
      {showClearDemoConfirm && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[200] flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto py-4 sm:py-8 my-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center text-white my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="space-y-2">
              <div className="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6 text-amber-500 animate-pulse" />
              </div>
              <h3 className="text-base font-black">Zerar Dados de Teste?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Esta ação apagará todos os agendamentos, clientes e lançamentos financeiros cadastrados neste salão de demonstração para você começar do zero. Esta ação é irreversível.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowClearDemoConfirm(false)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-xs font-bold transition-all border border-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowClearDemoConfirm(false);
                  await executeClearDemoData();
                }}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 py-2.5 rounded-xl text-xs font-black transition-all"
              >
                Sim, zerar dados
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE APPOINTMENT CONFIRMATION MODAL */}
      {appointmentIdToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[200] flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto py-4 sm:py-8 my-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center text-white my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="space-y-2">
              <div className="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6 text-rose-500 animate-pulse" />
              </div>
              <h3 className="text-base font-black">Excluir Agendamento?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Tem certeza de que deseja deletar este agendamento permanentemente? Ele será removido da sua agenda e do histórico do cliente.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAppointmentIdToDelete(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-xs font-bold transition-all border border-slate-700"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = appointmentIdToDelete;
                  const aptToDelete = appointments.find((a) => a.id === id);
                  setAppointmentIdToDelete(null);
                  if (!aptToDelete) return;
                  try {
                    await deleteAppointmentFromFirestore(aptToDelete, activeSalonId);
                  } catch {
                    showToast('Não foi possível excluir o agendamento. Confira a conexão e tente de novo.', 'warning');
                    return;
                  }
                  returnStockForAppointment(aptToDelete, 'por exclusão do agendamento', false);
                  const updated = appointments.filter((a) => a.id !== id);
                  setAppointments(updated);
                  saveStorageData('beauty_salon_appointments_v1', updated, activeSalonId);
                  showToast('Agendamento excluído com sucesso!', 'success');
                }}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl text-xs font-bold transition-all"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
