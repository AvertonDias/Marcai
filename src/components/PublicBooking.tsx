import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Scissors,
  Calendar,
  Clock,
  User,
  CheckCircle,
  Phone,
  MapPin,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  MessageCircle,
  QrCode,
  Info,
  Download,
  Search,
  X,
  XCircle,
  ShieldCheck,
  Tag,
  Gift,
  CreditCard,
  Banknote
} from 'lucide-react';
import {
  SalonConfig,
  Professional,
  Service,
  Appointment,
  Promotion,
  Client,
} from '../types';
import { generateGoogleCalendarUrl, generateIcsDataUrl } from '../utils/calendarUtils';
import {
  generateAvailableTimeSlots,
  formatCurrency,
  formatDateBR,
  formatWhatsAppNumber
} from '../utils/storage';
import { formatPhone } from '../utils/phoneMask';
import { checkIsTimeOff, getHolidayInfo } from '../utils/holidaysUtils';
import { findMatchingHappyHour, calculateDiscount } from '../utils/promoUtils';
import { LoyaltyCard } from './LoyaltyCard';
import { isSlotTakenError } from '../utils/slotLock';
import { PixPaymentDisplay } from './PixPaymentDisplay';
import { useTheme } from '../context/ThemeContext';
import {
  todayStr,
  addDaysStr,
  isPastSlot,
  validateBookingClient,
  couponProblem,
  type BookingClientErrors
} from '../utils/publicBooking';

interface PublicBookingProps {
  salonConfig: SalonConfig;
  professionals: Professional[];
  services: Service[];
  existingAppointments: Appointment[];
  promotions: Promotion[];
  clients?: Client[];
  onAddAppointment: (newApt: Appointment) => Promise<void>;
  onUpdateAppointment?: (updatedApt: Appointment) => Promise<void>;
  preSelectedProId?: string;
  /** Documento público ainda carregando: não mostrar salão vazio. */
  isLoading?: boolean;
  /** Link de salão inexistente/sem página pública publicada. */
  salonNotFound?: boolean;
  onBackToAdmin?: () => void;
  onOpenAuthModal?: () => void;
}

export const PublicBooking: React.FC<PublicBookingProps> = ({
  salonConfig = { name: 'Salão', slogan: '', address: '', phone: '', whatsapp: '' } as SalonConfig,
  professionals = [],
  services = [],
  existingAppointments = [],
  promotions = [],
  clients = [],
  onAddAppointment,
  onUpdateAppointment,
  preSelectedProId,
  isLoading = false,
  salonNotFound = false,
  onBackToAdmin,
  onOpenAuthModal
}) => {
  // Booking State Steps: 1: Service, 2: Professional, 3: Date & Time, 4: Client Info, 5: Confirmed
  const [step, setStep] = useState<number>(1);

  // Passo novo começa do topo (no celular, tocar num serviço no fim
  // da lista não pode abrir o passo seguinte já rolado para baixo).
  const firstStepRender = useRef<boolean>(true);
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);
  const [selectedProId, setSelectedProId] = useState<string>(preSelectedProId || 'any');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [serviceSearch, setServiceSearch] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayStr());
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [bookingError, setBookingError] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<BookingClientErrors>({});
  const [logoError, setLogoError] = useState<boolean>(false);
  const [isSubmittingBooking, setIsSubmittingBooking] = useState<boolean>(false);
  // Trava síncrona contra duplo clique/Enter repetido no envio
  // (o estado sozinho demora um render para desabilitar o botão).
  const submittingRef = useRef<boolean>(false);

  // Selected Service & Pro objects
  const currentService = services.find((s) => s.id === selectedServiceId);
  const currentPro = professionals.find((p) => p.id === selectedProId);

  const [useLoyaltyReward, setUseLoyaltyReward] = useState<boolean>(false);

  // Client Info State
  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('');
  const [clientEmail, setClientEmail] = useState<string>('');
  const [clientNotes, setClientNotes] = useState<string>('');

  // Payment Options State
  const isPixConfigured = Boolean(salonConfig?.pixKey && salonConfig?.pixKey.trim().length > 0);
  // Pix só aparece se o dono configurou E não desligou no agendamento.
  const isPixEnabled = salonConfig?.pixEnabledForBooking !== false && isPixConfigured;
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'pix' | 'in_person'>('in_person');

  useEffect(() => {
    if (!isPixEnabled && selectedPaymentMethod === 'pix') {
      setSelectedPaymentMethod('in_person');
    }
  }, [isPixEnabled, selectedPaymentMethod]);

  // Coupon / Promotion States
  const [couponInput, setCouponInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoMessage, setPromoMessage] = useState<string>('');
  const [promoError, setPromoError] = useState<string>('');

  const checkIfPromotionAlreadyUsed = (promo: Promotion, phoneStr: string): boolean => {
    if (!phoneStr || !promo) return false;
    const cleanPhone = phoneStr.replace(/\D/g, '');
    if (cleanPhone.length < 10) return false;

    let useCount = 0;
    existingAppointments.forEach((apt) => {
      if (apt.status === 'cancelled' || apt.status === 'rejected') return;
      const cleanAptPhone = (apt.clientPhone || '').replace(/\D/g, '');
      if (cleanAptPhone !== cleanPhone) return;

      const aptPromoCode = (apt.promotionCode || '').trim().toUpperCase();
      const promoCode = (promo.code || '').trim().toUpperCase();
      const promoTitle = (promo.title || '').trim().toUpperCase();

      if (promoCode && (aptPromoCode === promoCode || aptPromoCode.includes(promoCode))) {
        useCount++;
      } else if (promoTitle && (aptPromoCode === promoTitle || aptPromoCode.includes(promoTitle))) {
        useCount++;
      }
    });

    const maxUses = promo.maxUsesPerClient || (promo.type === 'first_visit' ? 1 : 0);
    if (maxUses > 0 && useCount >= maxUses) {
      return true;
    }
    
    return false;
  };

  const applyCouponCode = (code: string) => {
    setPromoError('');
    setPromoMessage('');
    if (!code.trim()) {
      setAppliedPromo(null);
      return;
    }

    const promo = promotions.find(
      (p) =>
        p.active &&
        p.code &&
        p.code.trim().toUpperCase() === code.trim().toUpperCase()
    );

    if (!promo) {
      setPromoError('Cupom inválido ou expirado.');
      setAppliedPromo(null);
      return;
    }

    const problem = couponProblem(promo, currentService);
    if (problem) {
      setPromoError(
        promo.minSpend && currentService && currentService.price < promo.minSpend
          ? `Este cupom exige um valor mínimo de agendamento de ${formatCurrency(promo.minSpend)}.`
          : problem
      );
      setAppliedPromo(null);
      return;
    }

    if (clientPhone && checkIfPromotionAlreadyUsed(promo, clientPhone)) {
      setPromoError('Você já atingiu o limite de usos para esta promoção.');
      setAppliedPromo(null);
      return;
    }

    setAppliedPromo(promo);
    setPromoMessage('Cupom aplicado com sucesso!');
  };

  // Trocou de serviço depois de aplicar: cupom que deixou de valer
  // sai na hora, em vez de dar desconto no serviço errado.
  useEffect(() => {
    if (!appliedPromo) return;
    const problem = couponProblem(appliedPromo, currentService);
    if (problem) {
      setAppliedPromo(null);
      setPromoMessage('');
      setPromoError(problem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentService?.id]);

  useEffect(() => {
    if (appliedPromo && clientPhone) {
      const cleanPhone = clientPhone.replace(/\D/g, '');
      if (cleanPhone.length >= 10) {
        if (checkIfPromotionAlreadyUsed(appliedPromo, clientPhone)) {
          setAppliedPromo(null);
          setPromoMessage('');
          setPromoError('Você já atingiu o limite de usos para esta promoção.');
        }
      }
    }
  }, [clientPhone, appliedPromo, existingAppointments]);

  const matchedHappyHourPromo = useMemo(() => {
    return findMatchingHappyHour(promotions, currentService, selectedDate, selectedTime);
  }, [promotions, currentService, selectedDate, selectedTime]);

  const loyaltyPromo = useMemo(() => {
    return promotions.find((p) => p.active && p.type === 'loyalty');
  }, [promotions]);

  const { customerStamps, hasUnclaimedLoyaltyReward } = useMemo(() => {
    if (!clientPhone || !loyaltyPromo) return { customerStamps: 0, hasUnclaimedLoyaltyReward: false };
    const cleanPhone = clientPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) return { customerStamps: 0, hasUnclaimedLoyaltyReward: false };
    
    const matchedClient = clients.find(c => (c.phone || '').replace(/\D/g, '') === cleanPhone);
    const databaseVisits = matchedClient ? matchedClient.totalVisits : 0;

    const completedCount = Math.max(databaseVisits, existingAppointments.filter(
      (apt) =>
        apt.status === 'completed' &&
        (apt.clientPhone || '').replace(/\D/g, '') === cleanPhone
    ).length);
    
    const redeemedCount = existingAppointments.filter(
      (apt) =>
        apt.status !== 'cancelled' &&
        apt.status !== 'rejected' &&
        (apt.clientPhone || '').replace(/\D/g, '') === cleanPhone &&
        (apt.promotionCode || '').toUpperCase().includes('FIDELIDADE')
    ).length;

    const target = loyaltyPromo.loyaltyTargetVisits || 10;
    const currentStamps = Math.max(0, completedCount - (redeemedCount * target));
    const eligible = currentStamps >= target;

    return {
      customerStamps: currentStamps,
      hasUnclaimedLoyaltyReward: eligible
    };
  }, [existingAppointments, clientPhone, loyaltyPromo, clients]);

  const { discountAmount, finalPrice, appliedHappyHour } = useMemo(() => {
    const originalPrice = currentService?.price || 0;
    
    if (useLoyaltyReward && hasUnclaimedLoyaltyReward && loyaltyPromo) {
      let discount = 0;
      if (loyaltyPromo.discountType === 'percentage') {
        discount = (originalPrice * loyaltyPromo.discountValue) / 100;
      } else if (loyaltyPromo.discountType === 'fixed') {
        discount = loyaltyPromo.discountValue;
      } else if (loyaltyPromo.discountType === 'free_service') {
        discount = originalPrice;
      }
      discount = Math.min(discount, originalPrice);
      return {
        discountAmount: discount,
        finalPrice: originalPrice - discount,
        appliedHappyHour: null
      };
    }

    let promoToApply = appliedPromo;
    let isHappyHour = false;

    if (matchedHappyHourPromo) {
      if (!appliedPromo) {
        promoToApply = matchedHappyHourPromo;
        isHappyHour = true;
      } else {
        const getPromoDiscount = (p: Promotion) => {
          if (p.discountType === 'percentage') return (originalPrice * p.discountValue) / 100;
          if (p.discountType === 'fixed') return p.discountValue;
          if (p.discountType === 'free_service') return originalPrice;
          return 0;
        };
        if (getPromoDiscount(matchedHappyHourPromo) > getPromoDiscount(appliedPromo)) {
          promoToApply = matchedHappyHourPromo;
          isHappyHour = true;
        }
      }
    }

    if (!promoToApply) {
      return { discountAmount: 0, finalPrice: originalPrice, appliedHappyHour: null };
    }

    const { discountAmount: discount, finalPrice: calculatedPrice } = calculateDiscount(promoToApply, originalPrice);
    return {
      discountAmount: discount,
      finalPrice: calculatedPrice,
      appliedHappyHour: isHappyHour ? promoToApply : null
    };
  }, [appliedPromo, matchedHappyHourPromo, currentService, useLoyaltyReward, hasUnclaimedLoyaltyReward, loyaltyPromo]);

  useEffect(() => {
    if (useLoyaltyReward && !hasUnclaimedLoyaltyReward) setUseLoyaltyReward(false);
  }, [useLoyaltyReward, hasUnclaimedLoyaltyReward]);

  // Confirmation modal data
  const [createdApt, setCreatedApt] = useState<Appointment | null>(null);

  // PWA & MyAppointments State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);

  useEffect(() => {
    // Check if already installed
    const mqStandAlone = window.matchMedia('(display-mode: standalone)');
    if (mqStandAlone.matches || (navigator as any).standalone) {
      setIsStandalone(true);
    }

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setShowInstallModal(false);
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Sem popup automático: instalar é opção do cliente pelo botão,
  // sem interromper quem só veio agendar.

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      setShowInstallModal(true);
    }
  };

  // Active professionals filter
  const activeProfessionals = professionals.filter((p) => p.active);

  // Profissional do link (?pro=) só vale se existir e estiver ativo;
  // link velho não pode travar a página numa grade vazia para sempre.
  const effectivePreSelectedProId =
    preSelectedProId && activeProfessionals.some((pro) => pro.id === preSelectedProId)
      ? preSelectedProId
      : undefined;

  // Filter services by category, search and optionally pre-selected professional
  const filteredServices = useMemo(() => {
    return services.filter((srv) => {
      if (!srv.active) return false;

      // Search query filter
      if (serviceSearch.trim()) {
        const query = serviceSearch.toLowerCase().trim();
        const matchesName = srv.name.toLowerCase().includes(query);
        const matchesDesc = (srv.description || '').toLowerCase().includes(query);
        if (!matchesName && !matchesDesc) return false;
      }

      // Category filter
      if (selectedCategory !== 'todos' && srv.category !== selectedCategory) {
        return false;
      }

      // If a professional was pre-selected, only show services they provide
      if (effectivePreSelectedProId) {
        return (srv.professionalIds || []).includes(effectivePreSelectedProId);
      }

      return true;
    });
  }, [services, selectedCategory, serviceSearch, effectivePreSelectedProId]);

  // Filter professionals eligible for the selected service
  const eligibleProfessionals = useMemo(() => {
    if (!currentService) return activeProfessionals;
    return activeProfessionals.filter((pro) =>
      (currentService.professionalIds || []).includes(pro.id)
    );
  }, [activeProfessionals, currentService]);

  // Available Time Slots for selected date & service
  const availableSlots = useMemo(() => {
    if (!currentService || !selectedDate) return [];

    if (selectedProId !== 'any') {
      if (!currentPro) return [];
      return generateAvailableTimeSlots(
        selectedDate,
        currentPro,
        currentService.durationMinutes,
        existingAppointments
      );
    }

    // If 'any' professional selected, aggregate available slots across all eligible professionals
    const allSlotsSet = new Set<string>();
    eligibleProfessionals.forEach((pro) => {
      const proSlots = generateAvailableTimeSlots(
        selectedDate,
        pro,
        currentService.durationMinutes,
        existingAppointments
      );
      proSlots.forEach((slot) => allSlotsSet.add(slot));
    });

    return Array.from(allSlotsSet).sort((a, b) => a.localeCompare(b));
  }, [selectedDate, selectedProId, currentPro, eligibleProfessionals, currentService, existingAppointments]);

  // Categorias que realmente têm serviço ativo (a lista fixa antiga
  // tinha ids que nenhum serviço usa e escondia estética/sobrancelha).
  const availableCategories = useMemo(() => {
    const labels: Record<string, string> = {
      cabelo: 'Cabelo',
      barba: 'Barba',
      unhas: 'Unhas / Manicure',
      estetica: 'Estética & Facial',
      sobrancelha: 'Sobrancelha',
      outros: 'Outros'
    };
    const present = new Set(
      services.filter((srv) => srv.active).map((srv) => srv.category || 'outros')
    );
    return [
      { id: 'todos', label: 'Todos' },
      ...Object.keys(labels)
        .filter((id) => present.has(id as Service['category']))
        .map((id) => ({ id, label: labels[id] }))
    ];
  }, [services]);

  const activeServicesCount = services.filter((srv) => srv.active).length;

  // Quick 7-days strip helper (recalculado: página aberta na virada
  // do dia não pode continuar oferecendo ontem como "Hoje")
  const nextDays = (() => {
    const days: { dateStr: string; dayName: string; dayNumber: string; isToday: boolean; isTomorrow: boolean }[] = [];
    const today = new Date();
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      days.push({
        dateStr,
        dayName: dayNames[d.getDay()],
        dayNumber: dd,
        isToday: i === 0,
        isTomorrow: i === 1
      });
    }
    return days;
  })();

  // Grade completa do dia (sem olhar agendamentos) para mostrar o
  // horário OCUPADO riscado, não só sumir com ele. Ocupado = está na
  // grade mas não está livre (busySlots do documento público).
  const candidateSlots = useMemo(() => {
    if (!currentService || !selectedDate) return [];
    if (selectedProId !== 'any') {
      if (!currentPro) return [];
      return generateAvailableTimeSlots(selectedDate, currentPro, currentService.durationMinutes, []);
    }
    const all = new Set<string>();
    eligibleProfessionals.forEach((pro) => {
      generateAvailableTimeSlots(selectedDate, pro, currentService.durationMinutes, [])
        .forEach((slot) => all.add(slot));
    });
    return Array.from(all).sort((a, b) => a.localeCompare(b));
  }, [selectedDate, selectedProId, currentPro, eligibleProfessionals, currentService]);

  const occupiedSlots = useMemo(() => {
    const free = new Set(availableSlots);
    return new Set(candidateSlots.filter((slot) => !free.has(slot)));
  }, [candidateSlots, availableSlots]);

  // Time slot periods: Manhã, Tarde, Noite
  const categorizedSlots = useMemo(() => {
    const morning: string[] = [];
    const afternoon: string[] = [];
    const evening: string[] = [];

    candidateSlots.forEach((slot) => {
      const [h] = slot.split(':').map(Number);
      if (h < 12) morning.push(slot);
      else if (h < 18) afternoon.push(slot);
      else evening.push(slot);
    });

    return { morning, afternoon, evening };
  }, [candidateSlots]);

  const selectService = (serviceId: string) => {
    if (serviceId !== selectedServiceId) {
      // Outro serviço = outra duração/preço: horário e cupom antigos
      // podem não valer mais.
      setSelectedTime('');
      setBookingError('');
      const srv = services.find((item) => item.id === serviceId);
      if (
        selectedProId !== 'any' &&
        !effectivePreSelectedProId &&
        srv &&
        !(srv.professionalIds || []).includes(selectedProId)
      ) {
        setSelectedProId('any');
      }
    }
    setSelectedServiceId(serviceId);
    setStep(effectivePreSelectedProId ? 3 : 2);
  };

  const selectProfessional = (proId: string) => {
    if (proId !== selectedProId) {
      setSelectedTime('');
      setBookingError('');
    }
    setSelectedProId(proId);
    setStep(3);
  };

  // Horário escolhido deixou de estar livre (ocuparam enquanto
  // escolhia, ou trocou serviço/profissional): limpa no passo 3 para
  // o botão "continuar" não levar um horário inválido adiante.
  useEffect(() => {
    if (step === 3 && selectedTime && currentService && !availableSlots.includes(selectedTime)) {
      setSelectedTime('');
      setBookingError('Esse horário não está mais disponível. Escolha outro horário.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, selectedTime, availableSlots]);

  // Serviço/profissional sumiu do documento público no meio do fluxo
  // (dono desativou): volta ao passo certo em vez de travar.
  useEffect(() => {
    if (isLoading || step >= 5) return;
    if (step > 1 && services.length > 0 && selectedServiceId && !currentService) {
      setSelectedServiceId('');
      setSelectedTime('');
      setStep(1);
    } else if (
      professionals.length > 0 &&
      selectedProId !== 'any' &&
      !activeProfessionals.some((pro) => pro.id === selectedProId)
    ) {
      setSelectedProId('any');
      setSelectedTime('');
      if (step > 2) setStep(2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, services, professionals]);

  // Profissional que o resumo mostra: quem de fato atenderia no
  // horário escolhido (não simplesmente o primeiro da lista).
  const summaryPro = useMemo(() => {
    if (createdApt) return professionals.find((pro) => pro.id === createdApt.professionalId);
    if (selectedProId !== 'any') return currentPro;
    if (currentService && selectedTime) {
      return eligibleProfessionals.find((pro) =>
        generateAvailableTimeSlots(
          selectedDate,
          pro,
          currentService.durationMinutes,
          existingAppointments
        ).includes(selectedTime)
      );
    }
    return undefined;
  }, [createdApt, professionals, selectedProId, currentPro, currentService, selectedTime, eligibleProfessionals, selectedDate, existingAppointments]);

  // Handle final submission
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return; // duplo clique / Enter repetido
    const cleanClientName = clientName.trim();
    const cleanClientPhone = clientPhone.trim();
    const cleanClientEmail = clientEmail ? clientEmail.trim() : undefined;
    const cleanClientNotes = clientNotes ? clientNotes.trim() : undefined;

    if (!currentService || !selectedDate || !selectedTime) {
      setBookingError('Escolha o serviço e o horário antes de enviar.');
      setStep(currentService ? 3 : 1);
      return;
    }

    const errors = validateBookingClient(cleanClientName, cleanClientPhone, cleanClientEmail);
    setFieldErrors(errors);
    if (errors.name || errors.phone || errors.email) {
      setBookingError('Confira os campos destacados e tente de novo.');
      const firstId = errors.name ? 'booking-name' : errors.phone ? 'booking-phone' : 'booking-email';
      document.getElementById(firstId)?.focus();
      return;
    }

    if (appliedPromo) {
      const problem = couponProblem(appliedPromo, currentService);
      if (problem) {
        setAppliedPromo(null);
        setPromoMessage('');
        setPromoError(problem);
        setBookingError('O cupom não vale mais para este pedido. Confira o valor e envie de novo.');
        return;
      }
      if (checkIfPromotionAlreadyUsed(appliedPromo, cleanClientPhone)) {
        setPromoError('Você já atingiu o limite de usos para esta promoção.');
        setBookingError('Confira o cupom e tente de novo.');
        return;
      }
    }

    // Página aberta há horas: horário de hoje que já passou não envia.
    if (isPastSlot(selectedDate, selectedTime)) {
      setBookingError('Esse horário já passou. Escolha outro horário.');
      setSelectedTime('');
      setSelectedDate((prev) => (prev < todayStr() ? todayStr() : prev));
      setStep(3);
      return;
    }

    setBookingError('');

    // Determine pro (if 'any', pick the first eligible professional who is actually available at selectedTime)
    let finalProId = selectedProId;
    if (selectedProId === 'any') {
      const availablePro = eligibleProfessionals.find((pro) => {
        const slots = generateAvailableTimeSlots(
          selectedDate,
          pro,
          currentService.durationMinutes,
          existingAppointments
        );
        return slots.includes(selectedTime);
      });
      finalProId = availablePro ? availablePro.id : '';
    } else if (!availableSlots.includes(selectedTime)) {
      finalProId = '';
    }

    // Horário pode ter sido reservado enquanto preenchia os dados
    // (busySlots atualiza ao vivo): volta para escolher outro.
    if (!finalProId) {
      setBookingError('Esse horário acabou de ser reservado. Escolha outro horário.');
      setSelectedTime('');
      setStep(3);
      return;
    }

    const loyaltyApplied = useLoyaltyReward && hasUnclaimedLoyaltyReward;
    const newApt: Appointment = {
      id: 'apt-' + Date.now(),
      clientName: cleanClientName.slice(0, 120),
      clientPhone: cleanClientPhone.slice(0, 25),
      clientEmail: cleanClientEmail ? cleanClientEmail.slice(0, 120) : undefined,
      serviceId: currentService.id,
      professionalId: finalProId,
      date: selectedDate,
      time: selectedTime,
      durationMinutes: currentService.durationMinutes,
      price: finalPrice,
      originalPrice: currentService.price,
      promotionCode: loyaltyApplied
        ? 'FIDELIDADE: ' + (loyaltyPromo?.title || 'Recompensa')
        : (appliedPromo
          ? (appliedPromo.code || appliedPromo.title)
          : (appliedHappyHour ? (appliedHappyHour.code || appliedHappyHour.title) : undefined)),
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      status: 'pending', // aguardando confirmação do dono
      origin: 'public',
      // Pix só se o dono habilitou; senão o pedido nasce presencial.
      paymentMethod: isPixEnabled && selectedPaymentMethod === 'pix' ? 'pix' : 'cash',
      notes: cleanClientNotes ? cleanClientNotes.slice(0, 500) : undefined,
      createdAt: new Date().toISOString()
    };

    // Save: pedido nasce 'pending' com trava de horário na mesma
    // transação. NENHUM WhatsApp de confirmado aqui; o aviso ao
    // cliente sai quando o dono confirmar na agenda. Só mostra a
    // tela de recebido depois de gravar de verdade.
    submittingRef.current = true;
    setIsSubmittingBooking(true);
    try {
      await onAddAppointment(newApt);
    } catch (err) {
      if (isSlotTakenError(err)) {
        setBookingError('Esse horário acabou de ser reservado. Escolha outro horário.');
        setSelectedTime('');
        setStep(3);
      } else {
        setBookingError('Não foi possível enviar o pedido. Confira a conexão e tente de novo, ou chame o salão no WhatsApp.');
      }
      return;
    } finally {
      submittingRef.current = false;
      setIsSubmittingBooking(false);
    }
    setCreatedApt(newApt);
    setStep(5); // Pedido recebido, aguardando confirmação do salão
  };

  // Generate WhatsApp Message
  const getWhatsAppLink = () => {
    if (!createdApt || !currentService) return '#';
    const proName = summaryPro?.name || salonConfig?.name || 'Salão';

    const msg = `Olá! Acabei de solicitar um agendamento no ${salonConfig?.name || 'Salão'}:
- *Serviço:* ${currentService.name} (${formatCurrency(createdApt.price)})
- *Profissional:* ${proName}
- *Data:* ${formatDateBR(createdApt.date)} às ${createdApt.time}
- *Cliente:* ${createdApt.clientName} (${createdApt.clientPhone})

Por favor, confirmem o meu agendamento! Obrigado.`;

    const encoded = encodeURIComponent(msg);
    const rawPhone = salonConfig?.whatsapp || salonConfig?.phone || '';
    const formattedPhone = formatWhatsAppNumber(rawPhone);
    return `https://wa.me/${formattedPhone}?text=${encoded}`;
  };

  const salonWhatsAppDigits = (salonConfig?.whatsapp || salonConfig?.phone || '').replace(/\D/g, '');
  const hasSalonWhatsApp = salonWhatsAppDigits.length >= 10;

  // Claro/escuro é a escolha salva no aparelho (PR #17), não a
  // configuração do salão.
  const { isDark } = useTheme();
  const isLight = !isDark;

  const renderSlotButton = (slot: string) => {
    const isOccupied = occupiedSlots.has(slot);
    const isSelected = selectedTime === slot && !isOccupied;
    return (
      <button
        key={slot}
        type="button"
        disabled={isOccupied}
        aria-label={isOccupied ? `${slot}, horário ocupado` : `Agendar às ${slot}`}
        aria-pressed={isSelected}
        title={isOccupied ? 'Horário ocupado' : undefined}
        onClick={() => {
          if (isOccupied) return;
          setBookingError('');
          setSelectedTime(slot);
          setStep(4);
        }}
        className={`min-h-[54px] py-2.5 px-2 rounded-2xl text-sm font-bold transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0183ad] ${
          isOccupied
            ? isLight
              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-slate-800/50 border-slate-700/60 text-slate-500 cursor-not-allowed'
            : isSelected
              ? 'bg-[#0183ad] text-white border-[#0183ad] shadow-md font-black'
              : isLight
                ? 'bg-white text-slate-800 border-slate-300 hover:border-[#0183ad] hover:bg-cyan-50 active:bg-cyan-100'
                : 'bg-slate-800 text-slate-100 border-slate-600 hover:border-cyan-400 hover:bg-slate-700 active:bg-slate-600'
        }`}
      >
        <span className={isOccupied ? 'line-through' : undefined}>{slot}</span>
        {isOccupied && <span className="block text-[11px] font-semibold">ocupado</span>}
      </button>
    );
  };

  // Dynamic theme-aware classes
  const tCard = isLight ? 'bg-white border-slate-200/80 shadow-md text-slate-900' : 'bg-slate-800/90 border-slate-700/80 shadow-2xl text-slate-100';
  const tTextPrimary = isLight ? 'text-slate-900' : 'text-white';
  const tTextSecondary = isLight ? 'text-slate-600' : 'text-slate-300';
  const tTextMuted = isLight ? 'text-slate-500' : 'text-slate-400';
  const tInput = isLight ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white' : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500';

  if (isLoading || salonNotFound) {
    return (
      <div className={`min-h-screen px-4 font-sans flex items-center justify-center pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-900 text-slate-100'}`}>
        <div className={`w-full max-w-md rounded-3xl p-8 border text-center space-y-4 ${tCard}`} role={salonNotFound ? 'alert' : 'status'}>
          <img src="/icon-192.png" alt="Marcaí" className="w-20 h-20 rounded-3xl mx-auto shadow-lg" />
          {isLoading ? (
            <>
              <div className="w-8 h-8 mx-auto rounded-full border-4 border-[#0183ad]/25 border-t-[#0183ad] animate-spin" aria-hidden="true" />
              <p className={`text-base font-bold ${tTextPrimary}`}>Carregando o salão…</p>
              <p className={`text-sm ${tTextSecondary}`}>Um instante, estamos buscando os serviços e horários.</p>
            </>
          ) : (
            <>
              <p className={`text-lg font-extrabold ${tTextPrimary}`}>Não encontramos este salão</p>
              <p className={`text-sm leading-relaxed ${tTextSecondary}`}>
                Confira se o link ou o QR Code está completo. Se o salão acabou de criar a página, tente de novo em alguns instantes.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full min-h-[52px] bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white font-bold rounded-2xl shadow-lg hover:brightness-110 transition-all"
              >
                Tentar de novo
              </button>
            </>
          )}
          {onBackToAdmin && (
            <button type="button" onClick={onBackToAdmin} className="text-sm font-bold text-[#01779e] dark:text-cyan-300 underline">
              Voltar ao Painel do Salão
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen px-4 sm:px-6 lg:px-8 font-sans pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-900 text-slate-100'}`}>
      <div className="max-w-3xl mx-auto space-y-5">
        {onBackToAdmin && (
          <div className={`flex items-center justify-between px-4 py-2 rounded-2xl border text-xs ${isLight ? 'bg-cyan-50 border-cyan-200 text-[#015e7a]' : 'bg-slate-800/60 border-slate-700/60 text-slate-400'}`}>
            <span className="flex items-center gap-1.5 text-[#016d8f] dark:text-cyan-200 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Você está na visão pública do cliente
            </span>
            <button
              onClick={onBackToAdmin}
              className="bg-[#0183ad] hover:bg-[#0298c4] text-white px-3 py-1 rounded-xl font-bold transition-all shadow-sm"
            >
              Voltar ao Painel do Salão
            </button>
          </div>
        )}

        {/* Salon Header Card */}
        <div className={`rounded-3xl p-5 sm:p-6 border relative overflow-hidden ${tCard}`}>
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#0183ad] to-[#0a9d76]" aria-hidden="true" />
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-40 h-40 bg-[#0183ad]/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            <div className="w-20 h-20 rounded-3xl overflow-hidden shadow-lg shadow-[#0183ad]/25 shrink-0">
              <img
                src={salonConfig?.logoUrl && !logoError ? salonConfig.logoUrl : '/icon-192.png'}
                alt={salonConfig?.logoUrl && !logoError ? (salonConfig?.name || 'Salão') : 'Marcaí'}
                onError={() => setLogoError(true)}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 bg-[#0183ad]/20 text-[#016d8f] dark:text-cyan-200 text-xs px-3 py-1 rounded-full border border-[#0183ad]/30 font-semibold mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                Agendamento Online via Marcaí
              </span>
              <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${tTextPrimary}`}>
                {salonConfig?.name || 'Salão de Beleza'}
              </h1>
              {salonConfig?.slogan && (
                <p className={`text-sm mt-1 ${tTextSecondary}`}>{salonConfig.slogan}</p>
              )}
              {(salonConfig?.address || salonConfig?.phone) && (
                <div className={`flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5 mt-3 text-sm ${tTextMuted}`}>
                  {salonConfig?.address && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#01779e] shrink-0" />
                      {salonConfig.address}
                    </span>
                  )}
                  {salonConfig?.phone && (
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-[#01779e] shrink-0" />
                      {salonConfig.phone}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Install PWA (sem 'meus agendamentos': visitante não lê agendamento de ninguém) */}
        {!isStandalone && (
          <button
            onClick={handleInstallClick}
            className={`w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl font-bold text-sm border transition-all ${isLight ? 'bg-white border-cyan-200 text-[#015e7a] hover:bg-cyan-50' : 'bg-slate-800/70 border-slate-700 text-cyan-200 hover:bg-slate-800'}`}
          >
            <Download className="w-4 h-4" />
            Instalar o app do salão neste celular
          </button>
        )}

        {/* Progress Step Bar */}
        {step < 5 && (
          <nav aria-label="Passos do agendamento" className={`px-3 py-3.5 sm:px-5 rounded-3xl border ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-800/60 border-slate-700/60'}`}>
            <ol className="flex items-start">
              {[
                { n: 1, label: 'Serviço' },
                { n: 2, label: 'Profissional' },
                { n: 3, label: 'Data e hora' },
                { n: 4, label: 'Seus dados' }
              ].map((item, idx) => {
                const done = step > item.n;
                const current = step === item.n;
                const canGoBack = done && !(effectivePreSelectedProId && item.n === 2);
                return (
                  <li key={item.n} className="flex-1 flex items-start last:flex-none">
                    <button
                      type="button"
                      disabled={!canGoBack}
                      onClick={() => canGoBack && setStep(item.n)}
                      aria-current={current ? 'step' : undefined}
                      aria-label={`Passo ${item.n}: ${item.label}${current ? ' (atual)' : done ? ' (concluído, tocar para voltar)' : ''}`}
                      className="flex flex-col items-center gap-1.5 w-16 sm:w-20 shrink-0 disabled:cursor-default"
                    >
                      <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black border-2 transition-all ${
                        current
                          ? 'bg-gradient-to-tr from-[#0183ad] to-[#0a9d76] border-transparent text-white shadow-md scale-110'
                          : done
                            ? 'bg-[#0183ad]/15 border-[#0183ad] text-[#016d8f] dark:text-cyan-200'
                            : isLight
                              ? 'bg-slate-100 border-slate-200 text-slate-400'
                              : 'bg-slate-800 border-slate-700 text-slate-500'
                      }`}>
                        {done ? <Check className="w-4 h-4" /> : item.n}
                      </span>
                      <span className={`text-[11px] leading-tight text-center font-bold ${current ? 'text-[#016d8f] dark:text-cyan-200' : tTextMuted}`}>
                        {item.label}
                      </span>
                    </button>
                    {idx < 3 && (
                      <span aria-hidden="true" className={`flex-1 h-0.5 mt-[18px] rounded-full ${done ? 'bg-[#0183ad]' : isLight ? 'bg-slate-200' : 'bg-slate-700'}`} />
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        {/* STEP 1: SELECT SERVICE */}
        {step === 1 && (
          <div className={`rounded-3xl p-5 sm:p-7 border ${tCard} space-y-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#01779e] block mb-1">
                  Passo 1 de 4
                </span>
                <h2 className={`text-xl sm:text-2xl font-extrabold flex items-center gap-2 ${tTextPrimary}`}>
                  <Scissors className="w-6 h-6 text-[#01779e] shrink-0" />
                  Qual serviço você deseja?
                </h2>
                {effectivePreSelectedProId && currentPro ? (
                  <p className={`text-xs mt-1 ${tTextMuted}`}>
                    Profissional selecionado:{' '}
                    <span className="text-[#01779e] font-bold">
                      {currentPro.name}
                    </span>
                  </p>
                ) : (
                  <p className={`text-xs mt-1 ${tTextMuted}`}>
                    Toque no serviço desejado para ver os horários disponíveis
                  </p>
                )}
              </div>
            </div>

            {/* Search Bar for Services */}
            <div className="relative">
              <input
                type="text"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Buscar serviço (ex.: corte, barba…)"
                autoComplete="off"
                className={`w-full min-h-[52px] border rounded-2xl pl-11 pr-11 py-3 text-base focus:outline-none focus:border-[#0183ad] focus:ring-2 focus:ring-[#0183ad]/25 transition-all ${tInput}`}
              />
              <Search className={`w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${tTextMuted}`} />
              {serviceSearch && (
                <button
                  onClick={() => setServiceSearch('')}
                  aria-label="Limpar busca"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Category Filter Pills (só categorias com serviço) */}
            {availableCategories.length > 2 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1.5 -mx-1 px-1 scrollbar-none" role="group" aria-label="Filtrar por categoria">
                {availableCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={selectedCategory === cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all ${
                      selectedCategory === cat.id
                        ? 'bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white shadow-md'
                        : isLight
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}

            {/* Services List */}
            <div className="space-y-3 pt-1">
              {filteredServices.length === 0 ? (
                <div className={`text-center py-10 px-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-800/60 border-slate-700 text-slate-400'}`}>
                  <Scissors className="w-8 h-8 text-[#01779e]/50 mx-auto mb-2" />
                  {activeServicesCount === 0 ? (
                    <>
                      <p className={`text-base font-bold ${tTextPrimary}`}>Este salão ainda não liberou serviços para agendar online.</p>
                      <p className="text-sm mt-1">Tente de novo mais tarde{hasSalonWhatsApp ? ' ou chame o salão no WhatsApp.' : '.'}</p>
                      {hasSalonWhatsApp && (
                        <a
                          href={`https://wa.me/${formatWhatsAppNumber(salonConfig?.whatsapp || salonConfig?.phone || '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-flex min-h-[48px] items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm px-5 rounded-2xl"
                        >
                          <MessageCircle className="w-4 h-4" /> Chamar no WhatsApp
                        </a>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold">Nenhum serviço encontrado com esse filtro ou busca.</p>
                      <button
                        type="button"
                        onClick={() => { setSelectedCategory('todos'); setServiceSearch(''); }}
                        className="mt-2 min-h-[44px] px-3 text-sm text-[#016d8f] dark:text-cyan-300 font-bold underline"
                      >
                        Limpar filtros e ver todos
                      </button>
                    </>
                  )}
                </div>
              ) : (
                filteredServices.map((srv) => {
                  const isSelected = selectedServiceId === srv.id;
                  return (
                    <button
                      type="button"
                      key={srv.id}
                      aria-pressed={isSelected}
                      onClick={() => selectService(srv.id)}
                      className={`w-full min-h-[88px] text-left p-4 sm:p-5 rounded-3xl border transition-all flex items-center justify-between gap-4 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0183ad] ${
                        isSelected
                          ? 'border-[#0183ad] bg-[#0183ad]/10 ring-2 ring-[#0183ad] shadow-lg'
                          : isLight 
                            ? 'border-slate-200 bg-white hover:border-cyan-400 hover:bg-cyan-50/30 hover:shadow-md' 
                            : 'border-slate-700 bg-slate-800/90 hover:border-cyan-400/80 hover:bg-slate-800'
                      }`}
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold text-base leading-snug group-hover:text-[#016d8f] dark:group-hover:text-cyan-300 transition-colors ${tTextPrimary}`}>
                            {srv.name}
                          </span>
                        </div>
                        {srv.description && (
                          <span className={`block text-sm line-clamp-2 leading-relaxed ${tTextSecondary}`}>
                            {srv.description}
                          </span>
                        )}
                        <div className="flex items-center gap-3 pt-0.5">
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold ${tTextMuted}`}>
                            <Clock className="w-3.5 h-3.5 text-[#01779e]" />
                            {srv.durationMinutes} min
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex flex-col items-end justify-center">
                        <span className="text-lg sm:text-xl font-black text-[#016d8f] dark:text-cyan-300 block tracking-tight">
                          {formatCurrency(srv.price)}
                        </span>
                        <span className="mt-2 bg-gradient-to-r from-[#0183ad] to-[#0a9d76] group-hover:brightness-110 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-sm flex items-center gap-1">
                          <span>Escolher</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* STEP 2: SELECT PROFESSIONAL */}
        {step === 2 && (
          <div className={`rounded-3xl p-5 sm:p-7 border ${tCard} space-y-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#01779e] block mb-1">
                  Passo 2 de 4
                </span>
                <h2 className={`text-xl sm:text-2xl font-extrabold flex items-center gap-2 ${tTextPrimary}`}>
                  <User className="w-6 h-6 text-[#01779e] shrink-0" />
                  Com quem você deseja agendar?
                </h2>
                <p className={`text-xs mt-1 ${tTextMuted}`}>
                  Serviço escolhido:{' '}
                  <span className="text-[#016d8f] dark:text-cyan-200 font-bold">
                    {currentService?.name}
                  </span>{' '}
                  ({formatCurrency(currentService?.price || 0)})
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                className={`min-h-[44px] text-sm flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold transition-all shrink-0 ${
                  isLight 
                    ? 'bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200' 
                    : 'text-slate-300 hover:text-white bg-slate-800 border border-slate-700'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                Trocar Serviço
              </button>
            </div>

            {eligibleProfessionals.length === 0 ? (
              <div className={`text-center py-10 px-4 rounded-3xl border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-800/60 border-slate-700 text-slate-400'}`}>
                <User className="w-8 h-8 text-[#01779e]/60 mx-auto mb-2" />
                <p className={`text-base font-bold ${tTextPrimary}`}>Nenhum profissional disponível para este serviço no momento.</p>
                <p className="text-sm mt-1">Escolha outro serviço ou chame o salão{hasSalonWhatsApp ? ' no WhatsApp' : ''}.</p>
                <button type="button" onClick={() => setStep(1)} className="mt-3 min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white font-bold text-sm">
                  Ver outros serviços
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* Option: Any Available Professional */}
              <button
                type="button"
                aria-pressed={selectedProId === 'any'}
                onClick={() => selectProfessional('any')}
                className={`w-full min-h-[88px] text-left p-4 sm:p-5 rounded-3xl border transition-all flex items-center justify-between gap-4 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0183ad] ${
                  selectedProId === 'any'
                    ? 'border-[#0183ad] bg-[#0183ad]/10 ring-2 ring-[#0183ad] shadow-lg'
                    : isLight 
                      ? 'border-slate-200 bg-white hover:border-cyan-400 hover:bg-cyan-50/30 hover:shadow-md' 
                      : 'border-slate-700 bg-slate-800/90 hover:border-cyan-400/80 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-13 h-13 rounded-2xl flex items-center justify-center font-bold shrink-0 shadow-sm ${
                    isLight ? 'bg-cyan-50 text-[#016d8f]' : 'bg-[#0183ad]/20 text-cyan-300'
                  }`}>
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`block font-bold text-base whitespace-nowrap group-hover:text-[#016d8f] dark:group-hover:text-cyan-300 transition-colors ${tTextPrimary}`}>
                        Primeiro Disponível
                      </span>
                      <span className="text-[11px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-extrabold uppercase whitespace-nowrap shrink-0">
                        Mais Rápido
                      </span>
                    </div>
                    <span className={`block text-sm mt-0.5 ${tTextMuted}`}>
                      Encontre o horário mais próximo com qualquer profissional
                    </span>
                  </div>
                </div>

                <span className="bg-[#0183ad]/10 group-hover:bg-[#0183ad] group-hover:text-white text-[#01779e] dark:text-cyan-300 p-2.5 rounded-xl transition-all shrink-0">
                  <ArrowRight className="w-5 h-5" />
                </span>
              </button>

              {/* Individual Eligible Professionals */}
              {eligibleProfessionals.map((pro) => (
                <button
                  type="button"
                  key={pro.id}
                  aria-pressed={selectedProId === pro.id}
                  onClick={() => selectProfessional(pro.id)}
                  className={`w-full min-h-[88px] text-left p-4 sm:p-5 rounded-3xl border transition-all flex items-center justify-between gap-4 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0183ad] ${
                    selectedProId === pro.id
                      ? 'border-[#0183ad] bg-[#0183ad]/10 ring-2 ring-[#0183ad] shadow-lg'
                      : isLight 
                        ? 'border-slate-200 bg-white hover:border-cyan-400 hover:bg-cyan-50/30 hover:shadow-md' 
                        : 'border-slate-700 bg-slate-800/90 hover:border-cyan-400/80 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {pro.avatar ? (
                      <img
                        src={pro.avatar}
                        alt=""
                        loading="lazy"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        className={`w-13 h-13 rounded-2xl object-cover shrink-0 border-2 ${
                          isLight ? 'border-cyan-200' : 'border-[#0183ad]/40'
                        }`}
                      />
                    ) : (
                      <div className={`w-13 h-13 rounded-2xl font-black text-base flex items-center justify-center shrink-0 border-2 ${
                        isLight ? 'bg-cyan-50 text-[#015e7a] border-cyan-200' : 'bg-[#0183ad]/20 text-cyan-200 border-[#0183ad]/40'
                      }`}>
                        {pro.name?.charAt(0) || 'P'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className={`block font-bold text-base group-hover:text-[#016d8f] dark:group-hover:text-cyan-300 transition-colors truncate ${tTextPrimary}`}>
                        {pro.name}
                      </span>
                      <span className="text-[11px] text-[#016d8f] dark:text-cyan-300 font-semibold block">
                        {pro.role}
                      </span>
                      {pro.bio && (
                        <span className={`block text-xs line-clamp-2 mt-0.5 ${tTextMuted}`}>
                          {pro.bio}
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="bg-[#0183ad]/10 group-hover:bg-[#0183ad] group-hover:text-white text-[#01779e] dark:text-cyan-300 p-2.5 rounded-xl transition-all shrink-0">
                    <ArrowRight className="w-5 h-5" />
                  </span>
                </button>
              ))}
            </div>
            )}
          </div>
        )}

        {/* STEP 3: SELECT DATE & TIME */}
        {step === 3 && (
          <div className={`rounded-3xl p-5 sm:p-7 border ${tCard} space-y-6`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#01779e] block mb-1">
                  Passo 3 de 4
                </span>
                <h2 className={`text-xl sm:text-2xl font-extrabold flex items-center gap-2 ${tTextPrimary}`}>
                  <Calendar className="w-6 h-6 text-[#01779e] shrink-0" />
                  Qual data e horário você prefere?
                </h2>
                <div className={`flex flex-wrap items-center gap-2 text-xs mt-1.5 ${tTextMuted}`}>
                  <span className="bg-[#0183ad]/10 text-[#016d8f] dark:text-cyan-200 font-bold px-2.5 py-0.5 rounded-lg border border-[#0183ad]/20">
                    {currentService?.name} ({currentService?.durationMinutes} min)
                  </span>
                  <span>•</span>
                  <span>
                    Profissional: <strong className="text-[#01779e]">{selectedProId === 'any' ? 'Qualquer Disponível' : currentPro?.name}</strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (effectivePreSelectedProId) {
                    setStep(1);
                  } else {
                    setStep(2);
                  }
                }}
                className={`min-h-[44px] text-sm flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold transition-all shrink-0 ${
                  isLight 
                    ? 'bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200' 
                    : 'text-slate-300 hover:text-white bg-slate-800 border border-slate-700'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                {effectivePreSelectedProId ? 'Trocar Serviço' : 'Trocar Profissional'}
              </button>
            </div>

            {/* Quick 7-Day Horizontal Selector */}
            <div className="space-y-2">
              <label className={`block text-xs font-bold ${tTextSecondary}`}>
                Escolha o dia:
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {nextDays.map((day) => {
                  const isSelected = selectedDate === day.dateStr;
                  return (
                    <button
                      key={day.dateStr}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${day.isToday ? 'Hoje' : day.isTomorrow ? 'Amanhã' : day.dayName}, dia ${day.dayNumber}`}
                      onClick={() => {
                        setSelectedDate(day.dateStr);
                        setSelectedTime('');
                        setBookingError('');
                      }}
                      className={`min-h-[64px] p-2.5 rounded-2xl flex flex-col items-center justify-center transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0183ad] ${
                        isSelected
                          ? 'bg-gradient-to-tr from-[#0183ad] to-[#0a9d76] text-white border-cyan-400 shadow-md font-bold scale-105 ring-2 ring-[#0183ad]/30'
                          : isLight
                            ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                            : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      <span className={`text-[11px] uppercase tracking-wider ${isSelected ? 'text-white font-black' : tTextMuted}`}>
                        {day.isToday ? 'Hoje' : day.isTomorrow ? 'Amanhã' : day.dayName}
                      </span>
                      <span className={`text-base sm:text-lg font-black mt-0.5 ${isSelected ? 'text-white' : tTextPrimary}`}>
                        {day.dayNumber}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Or Pick another custom date */}
              <div className="flex items-center justify-end pt-1">
                <label className="text-sm font-semibold text-[#016d8f] dark:text-cyan-300 flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>Outra data:</span>
                  <input
                    type="date"
                    value={selectedDate}
                    min={todayStr()}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (!value) return; // limpar o campo não apaga a escolha
                      if (value < todayStr()) {
                        setBookingError('Essa data já passou. Escolha hoje ou um dia depois.');
                        return;
                      }
                      setBookingError('');
                      setSelectedDate(value);
                      setSelectedTime('');
                    }}
                    className={`min-h-[48px] text-base border rounded-xl px-3 py-2 font-sans focus:outline-none focus:border-[#0183ad] ${tInput}`}
                  />
                </label>
              </div>
            </div>

            {bookingError && (
              <p role="alert" className="bg-rose-500/10 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-sm font-bold rounded-2xl px-4 py-3">
                {bookingError}
              </p>
            )}

            {/* Available Time Slot Grid grouped by Period */}
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between">
                <span className={`text-sm font-bold flex items-center gap-1.5 ${tTextSecondary}`}>
                  <Clock className="w-4 h-4 text-[#01779e]" />
                  Horários em {formatDateBR(selectedDate)}:
                </span>
                <span className="text-xs bg-[#0183ad]/10 text-[#016d8f] dark:text-cyan-200 font-bold px-2.5 py-1 rounded-full border border-[#0183ad]/25 whitespace-nowrap">
                  {availableSlots.length} disponíveis
                </span>
              </div>

              {/* Date Special Hours Banner if active */}
              {currentPro?.dateOverrides?.[selectedDate]?.isWorkingDay && (
                <div className="p-2.5 rounded-xl bg-[#0183ad]/10 border border-[#0183ad]/30 text-xs text-[#015e7a] dark:text-cyan-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#01779e] shrink-0" />
                  <span>
                    <strong>Horário Especial nesta data:</strong> Atendimento das{' '}
                    <strong>{currentPro.dateOverrides[selectedDate].workStart || '09:00'}</strong> às{' '}
                    <strong>{currentPro.dateOverrides[selectedDate].workEnd || '18:00'}</strong>
                    .
                  </span>
                </div>
              )}

              {candidateSlots.length === 0 ? (
                (() => {
                  const dateOverride = currentPro?.dateOverrides?.[selectedDate];
                  if (dateOverride && !dateOverride.isWorkingDay) {
                    return (
                      <div className="p-6 bg-rose-500/10 rounded-2xl border border-rose-500/30 text-center">
                        <Info className="w-8 h-8 text-rose-500 mx-auto mb-2" />
                        <p className="text-sm font-bold text-rose-600 dark:text-rose-300">
                          {currentPro ? currentPro.name : 'O profissional'} não atenderá nesta data.
                        </p>
                        <p className={`text-sm mt-1 ${tTextSecondary}`}>Folga nesta data.</p>
                        <p className={`text-xs mt-2 ${tTextMuted}`}>
                          Por favor, selecione outro dia nos botões acima.
                        </p>
                      </div>
                    );
                  }

                  const timeOff = currentPro ? checkIsTimeOff(selectedDate, currentPro.timeOffPeriods) : { isTimeOff: false };
                  const holiday = getHolidayInfo(selectedDate, currentPro?.customHolidays);

                  if (timeOff.isTimeOff) {
                    return (
                      <div className="p-6 bg-[#0183ad]/10 rounded-2xl border border-[#0183ad]/30 text-center">
                        <Info className="w-8 h-8 text-[#01779e] mx-auto mb-2" />
                        <p className="text-sm font-bold text-[#016d8f] dark:text-cyan-200">
                          {currentPro ? currentPro.name : 'O profissional'} está indisponível nesta data.
                        </p>
                        <p className={`text-sm mt-1 ${tTextSecondary}`}>Folga ou férias nesta data.</p>
                        <p className={`text-xs mt-2 ${tTextMuted}`}>
                          Por favor, selecione outro dia nos botões acima.
                        </p>
                      </div>
                    );
                  }

                  if (holiday) {
                    return (
                      <div className="p-6 bg-rose-500/10 rounded-2xl border border-rose-500/30 text-center">
                        <Info className="w-8 h-8 text-rose-500 mx-auto mb-2" />
                        <p className="text-sm font-bold text-rose-600 dark:text-rose-300">
                          {holiday.name} ({formatDateBR(selectedDate)})
                        </p>
                        <p className={`text-xs mt-1.5 ${tTextSecondary}`}>
                          Não haverá atendimento neste feriado para o profissional selecionado.
                        </p>
                        <p className={`text-xs mt-2 ${tTextMuted}`}>
                          Por favor, escolha outro dia ou selecione outro profissional.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className={`p-8 rounded-2xl border text-center ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-700'}`}>
                      <Clock className="w-10 h-10 text-[#01779e]/50 mx-auto mb-2" />
                      <p className={`text-sm font-bold ${tTextSecondary}`}>
                        Sem horários disponíveis para esta data.
                      </p>
                      <p className={`text-sm mt-1 ${tTextMuted}`}>
                        {selectedDate === todayStr()
                          ? 'Os horários de hoje já passaram ou estão ocupados.'
                          : 'Toque em outro dia acima ou escolha outro profissional.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => { setSelectedDate(addDaysStr(selectedDate, 1)); setSelectedTime(''); setBookingError(''); }}
                        className="mt-4 min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white font-bold text-sm shadow-md"
                      >
                        Ver o dia seguinte
                      </button>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-4">
                  {availableSlots.length === 0 && (
                    <div role="status" className={`p-4 rounded-2xl border text-center space-y-3 ${isLight ? 'bg-cyan-50 border-cyan-200' : 'bg-slate-900/60 border-slate-700'}`}>
                      <p className={`text-sm font-bold ${tTextPrimary}`}>Todos os horários deste dia estão ocupados.</p>
                      <button
                        type="button"
                        onClick={() => { setSelectedDate(addDaysStr(selectedDate, 1)); setSelectedTime(''); setBookingError(''); }}
                        className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white font-bold text-sm shadow-md"
                      >
                        Ver o dia seguinte
                      </button>
                    </div>
                  )}
                  {/* Manhã */}
                  {categorizedSlots.morning.length > 0 && (
                    <div className="space-y-2">
                      <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${tTextSecondary}`}>
                        Manhã ({categorizedSlots.morning.filter((slot) => !occupiedSlots.has(slot)).length} livres)
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {categorizedSlots.morning.map(renderSlotButton)}
                      </div>
                    </div>
                  )}

                  {/* Tarde */}
                  {categorizedSlots.afternoon.length > 0 && (
                    <div className="space-y-2">
                      <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${tTextSecondary}`}>
                        Tarde ({categorizedSlots.afternoon.filter((slot) => !occupiedSlots.has(slot)).length} livres)
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {categorizedSlots.afternoon.map(renderSlotButton)}
                      </div>
                    </div>
                  )}

                  {/* Noite */}
                  {categorizedSlots.evening.length > 0 && (
                    <div className="space-y-2">
                      <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${tTextSecondary}`}>
                        Noite ({categorizedSlots.evening.filter((slot) => !occupiedSlots.has(slot)).length} livres)
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {categorizedSlots.evening.map(renderSlotButton)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Advance Button if already selected (fixo enquanto rola a grade) */}
            {selectedTime && availableSlots.includes(selectedTime) && (
              <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="w-full min-h-[56px] bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white font-bold py-3.5 px-4 rounded-2xl shadow-xl hover:brightness-110 transition-all flex items-center justify-center gap-2 text-base"
                >
                  Continuar com {selectedTime} ({formatDateBR(selectedDate)})
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: CLIENT INFO FORM */}
        {step === 4 && (
          <form
            onSubmit={handleConfirmBooking}
            className={`rounded-3xl p-5 sm:p-7 border ${tCard} space-y-6`} noValidate
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#01779e] dark:text-cyan-300 block mb-1">Passo 4 de 4</span>
                <h2 className={`text-xl sm:text-2xl font-extrabold flex items-center gap-2 ${tTextPrimary}`}>
                  <User className="w-6 h-6 text-[#01779e] shrink-0" />
                  Seus dados
                </h2>
                <p className={`text-sm mt-1 ${tTextMuted}`}>
                  Confira o resumo e informe nome e WhatsApp. O pedido vai para o salão confirmar.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(3)}
                className={`min-h-[44px] text-sm flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold transition-all shrink-0 ${
                  isLight 
                    ? 'bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200' 
                    : 'text-slate-400 hover:text-white bg-slate-700/50 border border-slate-600'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Trocar Horário
              </button>
            </div>

            {/* Booking Summary Card */}
            <div className={`p-4 sm:p-5 rounded-3xl border space-y-2.5 text-sm ${isLight ? 'bg-cyan-50/60 border-cyan-100' : 'bg-slate-900/80 border-slate-700'}`}>
              <div className={`flex justify-between ${tTextSecondary}`}>
                <span className={tTextMuted}>Serviço:</span>
                <span className={`font-bold ${tTextPrimary}`}>{currentService?.name}</span>
              </div>
              <div className={`flex justify-between gap-4 ${tTextSecondary}`}>
                <span className={tTextMuted}>Profissional:</span>
                <span className="font-bold text-right text-[#016d8f] dark:text-cyan-200">
                  {summaryPro?.name || 'Primeiro disponível'}
                </span>
              </div>
              <div className={`flex justify-between gap-4 ${tTextSecondary}`}>
                <span className={tTextMuted}>Data e hora:</span>
                <span className={`font-bold text-right ${tTextPrimary}`}>
                  {formatDateBR(selectedDate)} às {selectedTime}
                  {currentService ? ` (${currentService.durationMinutes} min)` : ''}
                </span>
              </div>
              <div className={`flex justify-between gap-4 ${tTextSecondary}`}>
                <span className={tTextMuted}>Pagamento:</span>
                <span className={`font-bold text-right ${tTextPrimary}`}>
                  {isPixEnabled && selectedPaymentMethod === 'pix' ? 'Pix' : 'No salão'}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between gap-4 text-emerald-700 dark:text-emerald-300">
                  <span>Desconto:</span>
                  <span className="font-bold">− {formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className={`flex justify-between pt-2.5 border-t font-bold text-base ${isLight ? 'border-cyan-100 text-slate-800' : 'border-slate-700 text-slate-100'}`}>
                <span>Valor Total:</span>
                <div>
                  {discountAmount > 0 && (
                    <span className={`${tTextMuted} line-through mr-2 text-xs`}>
                      {formatCurrency(currentService?.price || 0)}
                    </span>
                  )}
                  <span className="text-[#016d8f] dark:text-cyan-300">{formatCurrency(finalPrice)}</span>
                </div>
              </div>
              {appliedHappyHour && (
                <div className="bg-cyan-500/10 border border-cyan-500/20 p-2.5 rounded-xl flex flex-col gap-0.5 mt-1">
                  <span className="font-bold text-[#016d8f] dark:text-cyan-300 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Happy Hour Ativo!
                  </span>
                  <span className={`${tTextSecondary} text-xs leading-relaxed`}>
                    Desconto automático aplicado para este dia e horário! ({appliedHappyHour.title})
                  </span>
                </div>
              )}
            </div>

            {/* Cupom / Código Promocional Section */}
            <div className={`p-4 rounded-2xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-700/80'}`}>
              <div className="flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#01779e]" />
                <label htmlFor="booking-coupon" className={`text-sm font-bold ${tTextPrimary}`}>Tem cupom de desconto?</label>
              </div>
              
              <div className="flex gap-2">
                <input
                  id="booking-coupon"
                  type="text"
                  value={couponInput}
                  autoComplete="off"
                  autoCapitalize="characters"
                  maxLength={40}
                  onChange={(e) => {
                    setCouponInput(e.target.value);
                    if (appliedPromo && e.target.value.trim().toUpperCase() !== (appliedPromo.code || '').trim().toUpperCase()) {
                      setAppliedPromo(null);
                      setPromoMessage('');
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault(); // Enter no cupom aplica, não envia o pedido
                      applyCouponCode(couponInput);
                    }
                  }}
                  placeholder="Código do cupom"
                  className={`flex-1 min-w-0 min-h-[52px] border rounded-2xl px-4 py-3 text-base focus:outline-none focus:border-[#0183ad] focus:ring-2 focus:ring-[#0183ad]/25 uppercase font-semibold ${tInput}`}
                />
                <button
                  type="button"
                  onClick={() => applyCouponCode(couponInput)}
                  className="min-h-[52px] bg-[#0183ad] hover:bg-[#016d8f] text-white font-bold px-5 py-2 rounded-2xl text-sm transition-colors shrink-0"
                >
                  Aplicar
                </button>
              </div>

              {promoError && (
                <p role="alert" className="text-sm text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 shrink-0" /> {promoError}
                </p>
              )}

              {promoMessage && (
                <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 shrink-0" /> {promoMessage}
                </p>
              )}

              {appliedPromo && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-2xl flex items-center justify-between text-sm">
                  <div className="pr-4">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{appliedPromo.code || appliedPromo.title}</span>
                    <span className={`${tTextSecondary} block mt-0.5 text-xs leading-relaxed`}>{appliedPromo.description}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedPromo(null);
                      setCouponInput('');
                      setPromoMessage('');
                    }}
                    aria-label="Remover cupom"
                    className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Form Inputs */}
            <div className="space-y-4">
              <div>
                <label htmlFor="booking-name" className={`block text-sm font-bold mb-1.5 ${tTextSecondary}`}>
                  Seu nome *
                </label>
                <input
                  id="booking-name"
                  type="text"
                  required
                  autoComplete="name"
                  maxLength={120}
                  value={clientName}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'booking-name-error' : undefined}
                  onChange={(e) => { setClientName(e.target.value); if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined })); }}
                  placeholder="Ex.: Maria Silva"
                  className={`w-full min-h-[54px] border rounded-2xl px-4 py-3 text-base focus:outline-none focus:border-[#0183ad] focus:ring-2 focus:ring-[#0183ad]/25 ${fieldErrors.name ? 'border-rose-500' : ''} ${tInput}`}
                />
                {fieldErrors.name && <p id="booking-name-error" role="alert" className="text-sm text-rose-700 dark:text-rose-300 font-semibold mt-1.5">{fieldErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="booking-phone" className={`block text-sm font-bold mb-1.5 ${tTextSecondary}`}>
                  Telefone / WhatsApp *
                </label>
                <input
                  id="booking-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength={16}
                  value={clientPhone}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? 'booking-phone-error' : undefined}
                  onChange={(e) => { setClientPhone(formatPhone(e.target.value)); if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined })); }}
                  placeholder="Ex.: (11) 99999-8888"
                  className={`w-full min-h-[54px] border rounded-2xl px-4 py-3 text-base focus:outline-none focus:border-[#0183ad] focus:ring-2 focus:ring-[#0183ad]/25 ${fieldErrors.phone ? 'border-rose-500' : ''} ${tInput}`}
                />
                {fieldErrors.phone && <p id="booking-phone-error" role="alert" className="text-sm text-rose-700 dark:text-rose-300 font-semibold mt-1.5">{fieldErrors.phone}</p>}
              </div>

              {/* Promo Banner for Unclaimed Loyalty Reward */}
              {hasUnclaimedLoyaltyReward && loyaltyPromo && (
                <div className="bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white p-4 rounded-2xl border border-cyan-300 shadow-lg space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Gift className="w-5 h-5 text-white mt-0.5 shrink-0" />
                    <div className="text-xs">
                      <p className="font-black text-white text-base">Recompensa de fidelidade disponível!</p>
                      <p className="font-bold text-white leading-tight">
                        Você completou seu cartão fidelidade de {loyaltyPromo.loyaltyTargetVisits} selos e tem direito a: 
                        <span className="underline block mt-1 text-white font-black">{loyaltyPromo.loyaltyRewardDescription || 'Desconto Especial'}!</span>
                      </p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2.5 bg-white/15 hover:bg-white/25 px-3.5 py-3 min-h-[52px] rounded-2xl cursor-pointer select-none border border-white/30 transition-all">
                    <input
                      type="checkbox"
                      checked={useLoyaltyReward}
                      onChange={(e) => setUseLoyaltyReward(e.target.checked)}
                      className="w-5 h-5 accent-[#015e7a] rounded cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-black text-white">
                      Resgatar Recompensa neste agendamento (Grátis/Desconto)
                    </span>
                  </label>
                </div>
              )}

              {/* Live Loyalty Card Preview */}
              {clientPhone.replace(/\D/g, '').length >= 10 && (
                <div className="pt-1">
                  <LoyaltyCard
                    clientName={(() => {
                      const cleanPhone = clientPhone.replace(/\D/g, '');
                      const matchedClient = clients.find(c => (c.phone || '').replace(/\D/g, '') === cleanPhone);
                      return matchedClient?.name || clientName || 'Seu Nome';
                    })()}
                    clientPhone={clientPhone}
                    totalVisits={(() => {
                      const cleanPhone = clientPhone.replace(/\D/g, '');
                      const matchedClient = clients.find(c => (c.phone || '').replace(/\D/g, '') === cleanPhone);
                      const databaseVisits = matchedClient ? matchedClient.totalVisits : 0;
                      const apptCount = existingAppointments.filter(
                        (apt) =>
                          apt.status === 'completed' &&
                          (apt.clientPhone || '').replace(/\D/g, '') === cleanPhone
                       ).length;
                       return Math.max(databaseVisits, apptCount);
                    })()}
                    loyaltyPromotion={promotions.find((p) => p.active && p.type === 'loyalty')}
                    theme={isLight ? 'light' : 'dark'}
                  />
                  <p className={`text-xs mt-2 text-center px-2 ${tTextMuted}`}>
                    * O selo desta visita será adicionado automaticamente após a conclusão do atendimento no salão.
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="booking-email" className={`block text-sm font-bold mb-1.5 ${tTextSecondary}`}>
                  E-mail (opcional)
                </label>
                <input
                  id="booking-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  maxLength={120}
                  value={clientEmail}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'booking-email-error' : undefined}
                  onChange={(e) => { setClientEmail(e.target.value); if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined })); }}
                  placeholder="voce@email.com"
                  className={`w-full min-h-[54px] border rounded-2xl px-4 py-3 text-base focus:outline-none focus:border-[#0183ad] focus:ring-2 focus:ring-[#0183ad]/25 ${fieldErrors.email ? 'border-rose-500' : ''} ${tInput}`}
                />
                {fieldErrors.email && <p id="booking-email-error" role="alert" className="text-sm text-rose-700 dark:text-rose-300 font-semibold mt-1.5">{fieldErrors.email}</p>}
              </div>

              <div>
                <label htmlFor="booking-notes" className={`block text-sm font-bold mb-1.5 ${tTextSecondary}`}>
                  Observações (opcional)
                </label>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={500}
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  placeholder="Alguma preferência para o atendimento?"
                  className={`w-full min-h-[54px] border rounded-2xl px-4 py-3 text-base focus:outline-none focus:border-[#0183ad] focus:ring-2 focus:ring-[#0183ad]/25 resize-none ${tInput}`}
                />
              </div>

              {/* PAYMENT METHOD SECTION */}
              <div className={`p-4 rounded-2xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/70 border-slate-700/80'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-emerald-500" />
                    <span className={`text-sm font-bold ${tTextPrimary}`}>Como você quer pagar?</span>
                  </div>
                  {isPixEnabled && (
                    <span className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                      PIX com QR Code
                    </span>
                  )}
                </div>

                {isPixEnabled ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedPaymentMethod('pix')}
                      aria-pressed={selectedPaymentMethod === 'pix'}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                        selectedPaymentMethod === 'pix'
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                          : isLight
                          ? 'border-slate-200 hover:bg-slate-100/70 text-slate-700'
                          : 'border-slate-800 hover:bg-slate-800/60 text-slate-300'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        selectedPaymentMethod === 'pix'
                          ? 'bg-emerald-500 text-white'
                          : isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                      }`}>
                        <QrCode className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 font-bold text-sm">
                          <span>PIX Instantâneo</span>
                          <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full font-extrabold uppercase">
                            Rápido
                          </span>
                        </div>
                        <p className={`text-xs mt-1 leading-snug ${tTextMuted}`}>
                          O QR Code aparece depois de enviar o pedido, para pagar pelo celular
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPaymentMethod('in_person')}
                      aria-pressed={selectedPaymentMethod === 'in_person'}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                        selectedPaymentMethod === 'in_person'
                          ? 'border-[#0183ad] bg-[#0183ad]/10 text-[#015e7a] dark:text-cyan-200 ring-2 ring-[#0183ad]/20'
                          : isLight
                          ? 'border-slate-200 hover:bg-slate-100/70 text-slate-700'
                          : 'border-slate-800 hover:bg-slate-800/60 text-slate-300'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        selectedPaymentMethod === 'in_person'
                          ? 'bg-[#0183ad] text-white'
                          : isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                      }`}>
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-sm">Pagar no salão</div>
                        <p className={`text-xs mt-1 leading-snug ${tTextMuted}`}>
                          Cartão ou dinheiro no dia do atendimento
                        </p>
                      </div>
                    </button>
                  </div>
                ) : (
                  <div className={`p-4 rounded-2xl border flex items-center gap-2.5 text-sm ${isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-800/40 border-slate-700 text-slate-200'}`}>
                    <CreditCard className="w-4 h-4 text-[#01779e] shrink-0" />
                    <span>Pagamento no salão, no dia do atendimento (cartão ou dinheiro).</span>
                  </div>
                )}

                {selectedPaymentMethod === 'pix' && isPixEnabled && (
                  <p className={`text-xs leading-relaxed ${tTextMuted}`}>
                    Envie o pedido primeiro: o QR Code do Pix aparece na tela seguinte. Pague só depois que o salão confirmar o horário.
                  </p>
                )}
              </div>
            </div>

            {bookingError && (
              <p role="alert" className="bg-rose-500/10 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-sm font-bold rounded-2xl px-4 py-3">
                {bookingError}
              </p>
            )}

            <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10">
              <button
                type="submit"
                disabled={isSubmittingBooking}
                aria-busy={isSubmittingBooking}
                className="w-full min-h-[56px] bg-gradient-to-r from-[#0183ad] to-[#0a9d76] disabled:opacity-60 text-white font-bold py-3.5 px-4 rounded-2xl shadow-xl hover:brightness-110 transition-all text-base flex items-center justify-center gap-2"
              >
                {isSubmittingBooking ? (
                  <span className="w-5 h-5 rounded-full border-[3px] border-white/35 border-t-white animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="w-5 h-5" />
                )}
                {isSubmittingBooking ? 'Enviando pedido…' : 'Enviar pedido de agendamento'}
              </button>
            </div>
            <p className={`text-xs text-center ${tTextMuted}`}>
              O horário só fica confirmado quando o salão confirmar.
            </p>
          </form>
        )}

        {/* STEP 5: BOOKING CONFIRMED */}
        {step === 5 && createdApt && (
          <div className={`rounded-3xl p-5 sm:p-8 border border-emerald-500/50 shadow-2xl text-center space-y-6 ${tCard}`} role="status">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
              isLight ? 'bg-emerald-100 text-emerald-600 border-emerald-200' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
            }`}>
              <CheckCircle className="w-10 h-10" />
            </div>

            <div>
              <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${
                isLight ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
              }`}>
                Pedido Recebido!
              </span>
              <h2 className={`text-2xl font-bold mt-3 ${tTextPrimary}`}>
                Obrigado, {createdApt.clientName}!
              </h2>
              <p className={`text-sm leading-relaxed mt-2 max-w-md mx-auto ${tTextSecondary}`}>
                Seu pedido foi enviado e está <strong>aguardando a confirmação do salão</strong>. Ainda não é horário confirmado: o salão avisa você quando confirmar.
              </p>
            </div>

            {/* Summary Box */}
            <div className={`p-5 rounded-3xl border text-left space-y-2.5 text-sm ${isLight ? 'bg-cyan-50/60 border-cyan-100' : 'bg-slate-900 border-slate-700'}`}>
              <div className="flex justify-between gap-4">
                <span className={tTextMuted}>Serviço:</span>
                <span className={`font-bold ${tTextPrimary}`}>{currentService?.name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={tTextMuted}>Profissional:</span>
                <span className="font-bold text-[#016d8f] dark:text-cyan-200">
                  {summaryPro?.name || 'Primeiro disponível'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={tTextMuted}>Data e Horário:</span>
                <span className={`font-bold ${tTextPrimary}`}>
                  {formatDateBR(createdApt.date)} às {createdApt.time}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={tTextMuted}>Valor Total:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(createdApt.price)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={tTextMuted}>Forma de Pagamento:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {createdApt.paymentMethod === 'pix' ? 'Pix' : 'Pagar no salão'}
                </span>
              </div>
            </div>

            {/* PIX Payment in Step 5 if selected or available */}
            {createdApt.paymentMethod === 'pix' && isPixEnabled && (
              <div className="text-left space-y-2">
                <p className={`text-sm font-semibold text-center ${tTextSecondary}`}>
                  Pix do salão — pague só depois que o salão confirmar o horário.
                </p>
                <PixPaymentDisplay
                  amount={createdApt.price}
                  salonName={salonConfig?.name || 'Salão'}
                  pixKey={salonConfig?.pixKey}
                  pixKeyType={salonConfig?.pixKeyType}
                  pixBeneficiaryName={salonConfig?.pixBeneficiaryName || salonConfig?.name}
                  pixCity={salonConfig?.pixCity}
                  clientName={createdApt.clientName}
                  serviceName={currentService?.name}
                  theme={isLight ? 'light' : 'dark'}
                />
              </div>
            )}

            {/* Security & Reminders Info Box */}
            <div className={`rounded-2xl p-4 text-left space-y-2 border ${
              isLight ? 'bg-emerald-50 border-emerald-200/65 text-emerald-900' : 'bg-emerald-950/40 border-emerald-500/30'
            }`}>
              <div className={`flex items-center gap-2 font-bold text-sm ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>Pedido aguardando confirmação</span>
              </div>
              <p className={`text-sm leading-relaxed ${isLight ? 'text-emerald-900' : 'text-slate-200'}`}>
                O salão ainda vai confirmar seu horário e avisar você. Se não receber resposta, chame o salão{hasSalonWhatsApp ? ' no WhatsApp pelo botão abaixo' : ''}.
              </p>
            </div>


            {/* Calendar Buttons */}
            {createdApt && currentService && (
              <div className={`p-4 rounded-2xl border space-y-2.5 text-left ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-700'}`}>
                <div>
                  <p className={`text-sm font-bold flex items-center gap-1.5 ${tTextPrimary}`}>
                    <Calendar className="w-4 h-4 text-[#01779e]" />
                    Salvar na sua agenda pessoal:
                  </p>
                  <p className={`text-xs mt-1 ${tTextMuted}`}>
                    Se quiser, já deixe anotado na sua agenda (lembretes de 24h e 1h incluídos no evento). Vale mesmo enquanto aguarda a confirmação:
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <a
                    href={generateGoogleCalendarUrl({
                      title: `${currentService.name} - ${salonConfig?.name || 'Salão'}`,
                      description: `Agendamento de ${currentService.name}.\nProfissional: ${summaryPro?.name || 'Primeiro disponível'} (pedido aguardando confirmação do salão)\nCliente: ${createdApt.clientName}`,
                      location: salonConfig?.address || salonConfig?.name || '',
                      date: createdApt.date,
                      time: createdApt.time,
                      durationMinutes: createdApt.durationMinutes || currentService.durationMinutes || 60
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[52px] bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-3 rounded-2xl text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <Calendar className="w-4 h-4" />
                    Google Agenda
                  </a>
                  <a
                    href={generateIcsDataUrl({
                      title: `${currentService.name} - ${salonConfig?.name || 'Salão'}`,
                      description: `Agendamento de ${currentService.name}.\nProfissional: ${summaryPro?.name || 'Primeiro disponível'} (pedido aguardando confirmação do salão)\nCliente: ${createdApt.clientName}`,
                      location: salonConfig?.address || salonConfig?.name || '',
                      date: createdApt.date,
                      time: createdApt.time,
                      durationMinutes: createdApt.durationMinutes || currentService.durationMinutes || 60
                    })}
                    download={`agendamento-${createdApt.date}.ics`}
                    className={`min-h-[52px] font-bold py-3 px-3 rounded-2xl text-sm flex items-center justify-center gap-2 transition-all shadow-sm ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300' : 'bg-slate-700 hover:bg-slate-600 text-slate-100'
                    }`}
                  >
                    <Download className="w-4 h-4 text-[#01779e]" />
                    Calendário do Celular (.ics)
                  </a>
                </div>
              </div>
            )}

            {/* WhatsApp Direct Confirmation Button */}
            <div className="space-y-3 pt-2">
              {hasSalonWhatsApp && (
                <a
                  href={getWhatsAppLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[56px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 px-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 text-base"
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                  Avisar o salão no WhatsApp
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setCreatedApt(null);
                  setSelectedServiceId('');
                  setSelectedProId(effectivePreSelectedProId || 'any');
                  setSelectedDate(todayStr());
                  setSelectedTime('');
                  setAppliedPromo(null);
                  setCouponInput('');
                  setPromoMessage('');
                  setPromoError('');
                  setUseLoyaltyReward(false);
                  setBookingError('');
                  setFieldErrors({});
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[48px] px-4 text-sm font-bold underline block mx-auto ${tTextSecondary}`}
              >
                Fazer outro agendamento
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Instalação manual (iPhone não tem caixinha nativa) */}
      {showInstallModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          role="dialog"
          aria-modal="true"
          aria-label="Instalar o app do salão"
          onClick={() => setShowInstallModal(false)}
        >
          <div
            className={`w-full max-w-md rounded-3xl border p-6 space-y-4 ${isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-slate-100'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4">
              <img src="/icon-192.png" alt="" className="w-14 h-14 rounded-2xl shrink-0" />
              <div>
                <h2 className="text-lg font-extrabold">Instalar o app do salão</h2>
                <p className={`text-sm mt-1 leading-relaxed ${tTextSecondary}`}>
                  {/iphone|ipad|ipod/i.test(navigator.userAgent)
                    ? 'No iPhone: toque em Compartilhar (quadrado com seta para cima) e depois em “Adicionar à Tela de Início”.'
                    : 'Toque no menu do navegador (três pontinhos) e depois em “Instalar app” ou “Adicionar à tela inicial”.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowInstallModal(false)}
              className="w-full min-h-[52px] bg-gradient-to-r from-[#0183ad] to-[#0a9d76] text-white font-bold rounded-2xl shadow-lg"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
