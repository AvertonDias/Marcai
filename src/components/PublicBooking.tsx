import React, { useState, useMemo, useEffect } from 'react';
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
  Smartphone,
  Share2,
  Search,
  X,
  XCircle,
  Bell,
  ShieldCheck,
  Tag,
  Gift,
  CreditCard,
  Wallet,
  Building2,
  Banknote
} from 'lucide-react';
import {
  SalonConfig,
  Professional,
  Service,
  Appointment,
  ServiceCategory,
  Promotion,
  Client,
  PaymentMethod
} from '../types';
import { generateGoogleCalendarUrl, generateIcsDataUrl } from '../utils/calendarUtils';
import {
  generateAvailableTimeSlots,
  formatCurrency,
  formatDateBR,
  generateQrCodeDataUrl,
  TODAY_STR,
  formatWhatsAppNumber
} from '../utils/storage';
import { formatPhone } from '../utils/phoneMask';
import { sendWhatsAppNotification } from '../utils/whatsappUtils';
import { AppointmentStatusBadge } from './DashboardView';
import { checkIsTimeOff, checkIsNationalHoliday, getHolidayInfo } from '../utils/holidaysUtils';
import { findMatchingHappyHour, calculateDiscount } from '../utils/promoUtils';
import { LoyaltyCard } from './LoyaltyCard';
import { PixPaymentDisplay } from './PixPaymentDisplay';

interface PublicBookingProps {
  salonConfig: SalonConfig;
  professionals: Professional[];
  services: Service[];
  existingAppointments: Appointment[];
  promotions: Promotion[];
  clients?: Client[];
  onAddAppointment: (newApt: Appointment) => void;
  onUpdateAppointment?: (updatedApt: Appointment) => void;
  preSelectedProId?: string;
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
  onBackToAdmin,
  onOpenAuthModal
}) => {
  // Booking State Steps: 1: Service, 2: Professional, 3: Date & Time, 4: Client Info, 5: Confirmed
  const [step, setStep] = useState<number>(1);
  const [selectedProId, setSelectedProId] = useState<string>(preSelectedProId || 'any');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [serviceSearch, setServiceSearch] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(TODAY_STR);
  const [selectedTime, setSelectedTime] = useState<string>('');

  // Selected Service & Pro objects
  const currentService = services.find((s) => s.id === selectedServiceId);
  const currentPro = professionals.find((p) => p.id === selectedProId);

  const [useLoyaltyReward, setUseLoyaltyReward] = useState<boolean>(false);
  const [cancelApt, setCancelApt] = useState<Appointment | null>(null);

  // Client Info State
  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('');
  const [clientEmail, setClientEmail] = useState<string>('');
  const [clientNotes, setClientNotes] = useState<string>('');

  // Payment Options State
  const isPixConfigured = Boolean(salonConfig?.pixKey && salonConfig?.pixKey.trim().length > 0);
  const isPixEnabled = salonConfig?.pixEnabledForBooking !== false && isPixConfigured;
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'pix' | 'in_person'>('pix');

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
      if (apt.status === 'cancelled') return;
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

    if (clientPhone) {
      if (checkIfPromotionAlreadyUsed(promo, clientPhone)) {
        setPromoError('Você já atingiu o limite de usos para esta promoção.');
        setAppliedPromo(null);
        return;
      }
    }

    if (promo.validUntil && new Date(promo.validUntil) < new Date(TODAY_STR)) {
      setPromoError('Este cupom já expirou.');
      setAppliedPromo(null);
      return;
    }

    if (
      promo.maxUsages !== undefined &&
      promo.usageCount !== undefined &&
      promo.usageCount >= promo.maxUsages
    ) {
      setPromoError('Este cupom atingiu o limite de usos.');
      setAppliedPromo(null);
      return;
    }

    const servicePrice = currentService?.price || 0;
    if (promo.minSpend && servicePrice < promo.minSpend) {
      setPromoError(
        `Este cupom exige um valor mínimo de agendamento de ${formatCurrency(promo.minSpend)}.`
      );
      setAppliedPromo(null);
      return;
    }

    if (promo.applicableServiceIds && promo.applicableServiceIds.length > 0 && currentService) {
      if (!promo.applicableServiceIds.includes(currentService.id)) {
        setPromoError('Este cupom não é aplicável ao serviço selecionado.');
        setAppliedPromo(null);
        return;
      }
    }

    setAppliedPromo(promo);
    setPromoMessage('Cupom aplicado com sucesso!');
  };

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
    
    if (useLoyaltyReward && loyaltyPromo) {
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
  }, [appliedPromo, matchedHappyHourPromo, currentService, useLoyaltyReward, loyaltyPromo]);

  // Confirmation modal data
  const [createdApt, setCreatedApt] = useState<Appointment | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  // PWA & MyAppointments State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);
  const [showMyAppointmentsModal, setShowMyAppointmentsModal] = useState<boolean>(false);
  const [searchPhone, setSearchPhone] = useState<string>(() => localStorage.getItem('marcat_client_phone') || '');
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

  // Auto-exibe o modal de instalação do PWA na página pública se ainda não estiver instalado (isStandalone === false) e não tiver sido exibido nesta sessão
  useEffect(() => {
    if (!isStandalone) {
      const alreadyShown = sessionStorage.getItem('pwa_prompt_shown');
      if (!alreadyShown) {
        const timer = setTimeout(() => {
          setShowInstallModal(true);
          sessionStorage.setItem('pwa_prompt_shown', 'true');
        }, 2000); // 2 segundos de delay para uma experiência fluida
        return () => clearTimeout(timer);
      }
    }
  }, [isStandalone]);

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

  const myAppointments = useMemo(() => {
    if (!searchPhone.trim()) return [];
    const cleanSearch = searchPhone.replace(/\D/g, '');
    if (cleanSearch.length < 4) return [];
    return existingAppointments.filter((apt) => {
      const cleanAptPhone = (apt.clientPhone || '').replace(/\D/g, '');
      return cleanAptPhone.includes(cleanSearch) || cleanSearch.includes(cleanAptPhone);
    }).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  }, [existingAppointments, searchPhone]);

  // Active professionals filter
  const activeProfessionals = professionals.filter((p) => p.active);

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
      if (preSelectedProId) {
        return srv.professionalIds.includes(preSelectedProId);
      }

      return true;
    });
  }, [services, selectedCategory, serviceSearch, preSelectedProId]);

  // Filter professionals eligible for the selected service
  const eligibleProfessionals = useMemo(() => {
    if (!currentService) return activeProfessionals;
    return activeProfessionals.filter((pro) => 
      currentService.professionalIds.includes(pro.id)
    );
  }, [activeProfessionals, currentService]);

  // Effective Professional for time-slot calculation
  const targetProForSlots = useMemo(() => {
    if (selectedProId !== 'any') {
      return currentPro;
    }
    // If 'any' is selected, check if current service has eligible professionals
    if (currentService) {
      return eligibleProfessionals[0] || activeProfessionals[0];
    }
    return activeProfessionals[0];
  }, [selectedProId, currentPro, currentService, eligibleProfessionals, activeProfessionals]);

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

  // Quick 7-days strip helper
  const nextDays = useMemo(() => {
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
  }, []);

  // Time slot periods: Manhã, Tarde, Noite
  const categorizedSlots = useMemo(() => {
    const morning: string[] = [];
    const afternoon: string[] = [];
    const evening: string[] = [];

    availableSlots.forEach((slot) => {
      const [h] = slot.split(':').map(Number);
      if (h < 12) morning.push(slot);
      else if (h < 18) afternoon.push(slot);
      else evening.push(slot);
    });

    return { morning, afternoon, evening };
  }, [availableSlots]);

    // Handle final submission
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanClientName = clientName.trim();
    const cleanClientPhone = clientPhone.trim();
    const cleanClientEmail = clientEmail ? clientEmail.trim() : undefined;
    const cleanClientNotes = clientNotes ? clientNotes.trim() : undefined;

    if (!cleanClientName || !cleanClientPhone || !currentService || !selectedDate || !selectedTime) {
      alert('Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    if (appliedPromo) {
      if (checkIfPromotionAlreadyUsed(appliedPromo, cleanClientPhone)) {
        alert('Você já atingiu o limite de usos para esta promoção.');
        return;
      }
    }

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
      finalProId = availablePro ? availablePro.id : (eligibleProfessionals[0]?.id || activeProfessionals[0]?.id);
    }
    const finalPro = professionals.find((p) => p.id === finalProId);

    const newApt: Appointment = {
      id: 'apt-' + Date.now(),
      clientName: cleanClientName,
      clientPhone: cleanClientPhone,
      clientEmail: cleanClientEmail,
      serviceId: currentService.id,
      professionalId: finalProId,
      date: selectedDate,
      time: selectedTime,
      durationMinutes: currentService.durationMinutes,
      price: finalPrice,
      originalPrice: currentService.price,
      promotionCode: useLoyaltyReward
        ? 'FIDELIDADE: ' + (loyaltyPromo?.title || 'Recompensa')
        : (appliedPromo 
          ? (appliedPromo.code || appliedPromo.title) 
          : (appliedHappyHour ? (appliedHappyHour.code || appliedHappyHour.title) : undefined)),
      discountAmount: discountAmount > 0 ? discountAmount : undefined,
      status: 'scheduled',
      paymentMethod: selectedPaymentMethod === 'pix' ? 'pix' : 'cash',
      notes: cleanClientNotes,
      createdAt: new Date().toISOString()
    };

    // Save
    onAddAppointment(newApt);
    setCreatedApt(newApt);

    // Automatic WhatsApp API Dispatch if Z-API or Webhook configured
    sendWhatsAppNotification({
      appointment: newApt,
      service: currentService,
      professional: finalPro,
      salonConfig,
      type: 'confirmation',
      customNote: clientNotes
    }).catch((err) => console.warn('Auto notification attempt finished:', err));

    // Generate QR Code data URL for the appointment
    const bookingSummaryUrl = `${window.location.origin}?view=public&aptId=${newApt.id}`;
    const qr = await generateQrCodeDataUrl(bookingSummaryUrl);
    setQrCodeDataUrl(qr);

    setStep(5); // Go to step 5 (Confirmed)
  };

  // Generate WhatsApp Message
  const getWhatsAppLink = () => {
    if (!createdApt || !currentService) return '#';
    const proName = professionals.find((p) => p.id === createdApt.professionalId)?.name || salonConfig?.name || 'Salão';

    const msg = `Olá! Acabei de solicitar um agendamento no ${salonConfig?.name || 'Salão'}:
- *Serviço:* ${currentService.name} (${formatCurrency(currentService.price)})
- *Profissional:* ${proName}
- *Data:* ${formatDateBR(createdApt.date)} às ${createdApt.time}
- *Cliente:* ${createdApt.clientName} (${createdApt.clientPhone})

Por favor, confirmem o meu agendamento! Obrigado.`;

    const encoded = encodeURIComponent(msg);
    const rawPhone = salonConfig?.whatsapp || salonConfig?.phone || '';
    const formattedPhone = formatWhatsAppNumber(rawPhone);
    return `https://wa.me/${formattedPhone}?text=${encoded}`;
  };

  const isLight = salonConfig?.theme?.mode === 'light';

  // Dynamic theme-aware classes
  const tCard = isLight ? 'bg-white border-slate-200/80 shadow-md text-slate-900' : 'bg-slate-800/90 border-slate-700/80 shadow-2xl text-slate-100';
  const tCardHeader = isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-850 border-slate-700';
  const tBorder = isLight ? 'border-slate-200' : 'border-slate-700/60';
  const tTextPrimary = isLight ? 'text-slate-900' : 'text-white';
  const tTextSecondary = isLight ? 'text-slate-600' : 'text-slate-300';
  const tTextMuted = isLight ? 'text-slate-500' : 'text-slate-400';
  const tBgSec = isLight ? 'bg-slate-100/80' : 'bg-slate-900/60';
  const tInput = isLight ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white' : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500';
  const tModal = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-slate-100';

  return (
    <div className={`min-h-screen py-6 px-4 sm:px-6 lg:px-8 font-sans ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-900 text-slate-100'}`}>
      <div className="max-w-3xl mx-auto space-y-6">
        {onBackToAdmin && (
          <div className={`flex items-center justify-between px-4 py-2 rounded-2xl border text-xs ${isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-800/60 border-slate-700/60 text-slate-400'}`}>
            <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-300 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Você está na visão pública do cliente
            </span>
            <button
              onClick={onBackToAdmin}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-3 py-1 rounded-xl font-bold transition-all shadow-sm"
            >
              Voltar ao Painel do Salão
            </button>
          </div>
        )}

        {/* Salon Header Card */}
        <div className={`rounded-3xl p-6 border relative overflow-hidden ${tCard}`}>
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-40 h-40 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-amber-500/20 shrink-0">
              {salonConfig?.logoUrl ? (
                <img
                  src={salonConfig.logoUrl}
                  alt={salonConfig?.name || 'Salão'}
                  className="w-full h-full object-cover rounded-2xl"
                />
              ) : (
                <Scissors className="w-10 h-10" />
              )}
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-600 dark:text-amber-300 text-xs px-3 py-1 rounded-full border border-amber-500/30 font-semibold mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                Agendamento Online via Marcaí
              </span>
              <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${tTextPrimary}`}>
                {salonConfig?.name || 'Salão de Beleza'}
              </h1>
              <p className={`text-xs sm:text-sm mt-1 ${tTextSecondary}`}>
                {salonConfig?.slogan}
              </p>
              <div className={`flex flex-wrap items-center justify-center sm:justify-start gap-4 mt-3 text-xs ${tTextMuted}`}>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-500" />
                  {salonConfig?.address || 'Endereço não informado'}
                </span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-amber-500" />
                  {salonConfig.phone}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions for Clients: Meus Agendamentos & Install PWA */}
        <div className={`grid ${!isStandalone ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-3`}>
          <button
            onClick={() => setShowMyAppointmentsModal(true)}
            className={`flex items-center justify-center gap-2 p-3.5 rounded-2xl font-bold text-xs shadow-xl transition-all ${
              isLight 
                ? 'bg-white hover:bg-slate-50 text-amber-600 border border-amber-500/30 shadow' 
                : 'bg-slate-800 hover:bg-slate-750 text-amber-300 border border-amber-500/30'
            }`}
          >
            <Calendar className="w-4 h-4 text-amber-500" />
            Ver Meus Agendamentos
          </button>
          {!isStandalone && (
            <button
              onClick={handleInstallClick}
              className="flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:brightness-110 text-slate-950 p-3.5 rounded-2xl font-bold text-xs shadow-xl transition-all"
            >
              <Download className="w-4 h-4" />
              Instalar App do Salão (PWA)
            </button>
          )}
        </div>

        {/* Progress Step Bar */}
        {step < 5 && (
          <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-800/60 border-slate-700/60'}`}>
            <div className={`flex items-center justify-between text-xs font-semibold mb-2 ${tTextMuted}`}>
              <span className={step >= 1 ? 'text-amber-500 font-bold' : ''}>1. Serviço</span>
              <span className={step >= 2 ? 'text-amber-500 font-bold' : ''}>2. Profissional</span>
              <span className={step >= 3 ? 'text-amber-500 font-bold' : ''}>3. Data e Hora</span>
              <span className={step >= 4 ? 'text-amber-500 font-bold' : ''}>4. Seus Dados</span>
            </div>
            <div className={`w-full h-2 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-700'}`}>
              <div
                className="bg-gradient-to-r from-amber-500 to-amber-300 h-full transition-all duration-300"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* STEP 1: SELECT SERVICE */}
        {step === 1 && (
          <div className={`rounded-3xl p-5 sm:p-7 border ${tCard} space-y-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500 block mb-1">
                  Passo 1 de 4
                </span>
                <h2 className={`text-xl sm:text-2xl font-extrabold flex items-center gap-2 ${tTextPrimary}`}>
                  <Scissors className="w-6 h-6 text-amber-500 shrink-0" />
                  Qual serviço você deseja?
                </h2>
                {preSelectedProId && currentPro ? (
                  <p className={`text-xs mt-1 ${tTextMuted}`}>
                    Profissional selecionado:{' '}
                    <span className="text-amber-500 font-bold">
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
                placeholder="Buscar por nome do serviço (ex: Corte, Barba, Hidratação...)"
                className={`w-full border rounded-2xl pl-10 pr-10 py-3 text-sm focus:outline-none focus:border-amber-500 transition-all ${tInput}`}
              />
              <Search className={`w-4 h-4 absolute left-3.5 top-3.5 pointer-events-none ${tTextMuted}`} />
              {serviceSearch && (
                <button
                  onClick={() => setServiceSearch('')}
                  className="absolute right-3 top-3 p-1 text-slate-400 hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none">
              {[
                { id: 'todos', label: '✨ Todos' },
                { id: 'cabelo', label: '💇 Cabelo' },
                { id: 'barba', label: '🧔 Barba' },
                { id: 'unhas', label: '💅 Unhas / Manicure' },
                { id: 'skincare', label: '✨ Skincare & Facial' },
                { id: 'acessorios', label: '🎀 Acessórios' },
                { id: 'outros', label: '🧴 Outros' }
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    selectedCategory === cat.id
                      ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 shadow-md scale-105'
                      : isLight 
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200' 
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Services List */}
            <div className="space-y-3 pt-1">
              {filteredServices.length === 0 ? (
                <div className={`text-center py-10 px-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-800/60 border-slate-700 text-slate-400'}`}>
                  <Scissors className="w-8 h-8 text-amber-500/50 mx-auto mb-2" />
                  <p className="text-sm font-semibold">
                    Nenhum serviço encontrado com esse filtro ou busca.
                  </p>
                  <button
                    onClick={() => { setSelectedCategory('todos'); setServiceSearch(''); }}
                    className="mt-3 text-xs text-amber-500 font-bold underline"
                  >
                    Limpar filtros e ver todos
                  </button>
                </div>
              ) : (
                filteredServices.map((srv) => {
                  const isSelected = selectedServiceId === srv.id;
                  return (
                    <div
                      key={srv.id}
                      onClick={() => {
                        setSelectedServiceId(srv.id);
                        if (preSelectedProId) {
                          setStep(3); // Go straight to Date & Time if professional is pre-selected
                        } else {
                          setStep(2); // Go to Professional Selection
                        }
                      }}
                      className={`p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-4 group ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500 shadow-lg'
                          : isLight 
                            ? 'border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50/30 hover:shadow-md' 
                            : 'border-slate-700 bg-slate-800/90 hover:border-amber-400/80 hover:bg-slate-800'
                      }`}
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className={`font-bold text-sm sm:text-base leading-snug group-hover:text-amber-500 transition-colors ${tTextPrimary}`}>
                            {srv.name}
                          </h3>
                        </div>
                        {srv.description && (
                          <p className={`text-xs line-clamp-2 leading-relaxed ${tTextSecondary}`}>
                            {srv.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 pt-0.5">
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold ${tTextMuted}`}>
                            <Clock className="w-3.5 h-3.5 text-amber-500" />
                            {srv.durationMinutes} min
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex flex-col items-end justify-center">
                        <span className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 block tracking-tight">
                          {formatCurrency(srv.price)}
                        </span>
                        <div className="mt-2 bg-gradient-to-r from-amber-500 to-amber-400 group-hover:brightness-110 text-slate-950 font-bold text-xs px-3.5 py-1.5 rounded-xl shadow-sm flex items-center gap-1">
                          <span>Escolher</span>
                          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    </div>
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
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500 block mb-1">
                  Passo 2 de 4
                </span>
                <h2 className={`text-xl sm:text-2xl font-extrabold flex items-center gap-2 ${tTextPrimary}`}>
                  <User className="w-6 h-6 text-amber-500 shrink-0" />
                  Com quem você deseja agendar?
                </h2>
                <p className={`text-xs mt-1 ${tTextMuted}`}>
                  Serviço escolhido:{' '}
                  <span className="text-amber-600 dark:text-amber-300 font-bold">
                    {currentService?.name}
                  </span>{' '}
                  ({formatCurrency(currentService?.price || 0)})
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                className={`text-xs flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl font-bold transition-all shrink-0 ${
                  isLight 
                    ? 'bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200' 
                    : 'text-slate-300 hover:text-white bg-slate-800 border border-slate-700'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                Trocar Serviço
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* Option: Any Available Professional */}
              <div
                onClick={() => {
                  setSelectedProId('any');
                  setStep(3);
                }}
                className={`p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-4 group ${
                  selectedProId === 'any'
                    ? 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500 shadow-lg'
                    : isLight 
                      ? 'border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50/30 hover:shadow-md' 
                      : 'border-slate-700 bg-slate-800/90 hover:border-amber-400/80 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-13 h-13 rounded-2xl flex items-center justify-center font-bold shrink-0 shadow-sm ${
                    isLight ? 'bg-amber-100 text-amber-600' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className={`font-bold text-sm sm:text-base group-hover:text-amber-500 transition-colors ${tTextPrimary}`}>
                        Primeiro Disponível
                      </h3>
                      <span className="text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-extrabold uppercase">
                        Mais Rápido
                      </span>
                    </div>
                    <p className={`text-xs mt-0.5 ${tTextMuted}`}>
                      Encontre o horário mais próximo com qualquer profissional
                    </p>
                  </div>
                </div>

                <div className="bg-amber-500/10 group-hover:bg-amber-500 group-hover:text-slate-950 text-amber-500 p-2 rounded-xl transition-all shrink-0">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>

              {/* Individual Eligible Professionals */}
              {eligibleProfessionals.map((pro) => (
                <div
                  key={pro.id}
                  onClick={() => {
                    setSelectedProId(pro.id);
                    setStep(3);
                  }}
                  className={`p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-4 group ${
                    selectedProId === pro.id
                      ? 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500 shadow-lg'
                      : isLight 
                        ? 'border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50/30 hover:shadow-md' 
                        : 'border-slate-700 bg-slate-800/90 hover:border-amber-400/80 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {pro.avatar ? (
                      <img
                        src={pro.avatar}
                        alt={pro.name}
                        className={`w-13 h-13 rounded-2xl object-cover shrink-0 border-2 ${
                          isLight ? 'border-amber-200' : 'border-amber-500/40'
                        }`}
                      />
                    ) : (
                      <div className={`w-13 h-13 rounded-2xl font-black text-base flex items-center justify-center shrink-0 border-2 ${
                        isLight ? 'bg-amber-100 text-amber-700 border-amber-200' : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      }`}>
                        {pro.name?.charAt(0) || 'P'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className={`font-bold text-sm sm:text-base group-hover:text-amber-500 transition-colors truncate ${tTextPrimary}`}>
                        {pro.name}
                      </h3>
                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold block">
                        {pro.role}
                      </span>
                      {pro.bio && (
                        <p className={`text-[11px] line-clamp-1 mt-0.5 ${tTextMuted}`}>
                          {pro.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="bg-amber-500/10 group-hover:bg-amber-500 group-hover:text-slate-950 text-amber-500 p-2 rounded-xl transition-all shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 3: SELECT DATE & TIME */}
        {step === 3 && (
          <div className={`rounded-3xl p-5 sm:p-7 border ${tCard} space-y-6`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-500 block mb-1">
                  Passo 3 de 4
                </span>
                <h2 className={`text-xl sm:text-2xl font-extrabold flex items-center gap-2 ${tTextPrimary}`}>
                  <Calendar className="w-6 h-6 text-amber-500 shrink-0" />
                  Qual data e horário você prefere?
                </h2>
                <div className={`flex flex-wrap items-center gap-2 text-xs mt-1.5 ${tTextMuted}`}>
                  <span className="bg-amber-500/10 text-amber-600 dark:text-amber-300 font-bold px-2.5 py-0.5 rounded-lg border border-amber-500/20">
                    {currentService?.name} ({currentService?.durationMinutes} min)
                  </span>
                  <span>•</span>
                  <span>
                    Profissional: <strong className="text-amber-500">{selectedProId === 'any' ? 'Qualquer Disponível' : currentPro?.name}</strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (preSelectedProId) {
                    setStep(1);
                  } else {
                    setStep(2);
                  }
                }}
                className={`text-xs flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl font-bold transition-all shrink-0 ${
                  isLight 
                    ? 'bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200' 
                    : 'text-slate-300 hover:text-white bg-slate-800 border border-slate-700'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                {preSelectedProId ? 'Trocar Serviço' : 'Trocar Profissional'}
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
                      onClick={() => {
                        setSelectedDate(day.dateStr);
                        setSelectedTime('');
                      }}
                      className={`p-2.5 rounded-2xl flex flex-col items-center justify-center transition-all border ${
                        isSelected
                          ? 'bg-gradient-to-tr from-amber-500 to-amber-400 text-slate-950 border-amber-400 shadow-md font-bold scale-105 ring-2 ring-amber-500/30'
                          : isLight
                            ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                            : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      <span className={`text-[11px] uppercase tracking-wider ${isSelected ? 'text-slate-950 font-black' : tTextMuted}`}>
                        {day.isToday ? 'Hoje' : day.isTomorrow ? 'Amanhã' : day.dayName}
                      </span>
                      <span className={`text-base sm:text-lg font-black mt-0.5 ${isSelected ? 'text-slate-950' : tTextPrimary}`}>
                        {day.dayNumber}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Or Pick another custom date */}
              <div className="flex items-center justify-end pt-1">
                <label className="text-xs font-semibold text-amber-500 hover:underline cursor-pointer flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Outra data no calendário:</span>
                  <input
                    type="date"
                    value={selectedDate}
                    min={TODAY_STR}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedTime('');
                    }}
                    className={`ml-1 text-xs border rounded-lg px-2 py-1 font-sans ${tInput}`}
                  />
                </label>
              </div>
            </div>

            {/* Available Time Slot Grid grouped by Period */}
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold flex items-center gap-1.5 ${tTextSecondary}`}>
                  <Clock className="w-4 h-4 text-amber-500" />
                  Horários disponíveis em {formatDateBR(selectedDate)}:
                </span>
                <span className="text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold px-2 py-0.5 rounded-full border border-amber-500/20">
                  {availableSlots.length} disponíveis
                </span>
              </div>

              {/* Date Special Hours Banner if active */}
              {currentPro?.dateOverrides?.[selectedDate]?.isWorkingDay && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>
                    <strong>Horário Especial nesta data:</strong> Atendimento das{' '}
                    <strong>{currentPro.dateOverrides[selectedDate].workStart || '09:00'}</strong> às{' '}
                    <strong>{currentPro.dateOverrides[selectedDate].workEnd || '18:00'}</strong>
                    {currentPro.dateOverrides[selectedDate].note ? ` (${currentPro.dateOverrides[selectedDate].note})` : ''}.
                  </span>
                </div>
              )}

              {availableSlots.length === 0 ? (
                (() => {
                  const dateOverride = currentPro?.dateOverrides?.[selectedDate];
                  if (dateOverride && !dateOverride.isWorkingDay) {
                    return (
                      <div className="p-6 bg-rose-500/10 rounded-2xl border border-rose-500/30 text-center">
                        <Info className="w-8 h-8 text-rose-500 mx-auto mb-2" />
                        <p className="text-sm font-bold text-rose-600 dark:text-rose-300">
                          {currentPro ? currentPro.name : 'O profissional'} não atenderá nesta data.
                        </p>
                        <p className={`text-xs mt-1 ${tTextSecondary}`}>
                          Motivo: <span className="font-semibold text-rose-600 dark:text-rose-400">{dateOverride.note || 'Folga pontual / Escala alternada'}</span>
                        </p>
                        <p className={`text-[11px] mt-2 ${tTextMuted}`}>
                          Por favor, selecione outro dia nos botões acima.
                        </p>
                      </div>
                    );
                  }

                  const timeOff = currentPro ? checkIsTimeOff(selectedDate, currentPro.timeOffPeriods) : { isTimeOff: false };
                  const holiday = getHolidayInfo(selectedDate, currentPro?.customHolidays);

                  if (timeOff.isTimeOff) {
                    return (
                      <div className="p-6 bg-amber-500/10 rounded-2xl border border-amber-500/30 text-center">
                        <Info className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                        <p className="text-sm font-bold text-amber-600 dark:text-amber-300">
                          {currentPro ? currentPro.name : 'O profissional'} está indisponível nesta data.
                        </p>
                        <p className={`text-xs mt-1 ${tTextSecondary}`}>
                          Motivo: <span className="font-semibold text-amber-600 dark:text-amber-400">{timeOff.period?.reason || 'Férias / Folga'}</span>
                        </p>
                        <p className={`text-[11px] mt-2 ${tTextMuted}`}>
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
                        {holiday.reason && (
                          <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mt-1 max-w-sm mx-auto">
                            Motivo do feriado: {holiday.reason}
                          </p>
                        )}
                        <p className={`text-xs mt-1.5 ${tTextSecondary}`}>
                          Não haverá atendimento neste feriado para o profissional selecionado.
                        </p>
                        <p className={`text-[11px] mt-2 ${tTextMuted}`}>
                          Por favor, escolha outro dia ou selecione outro profissional.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className={`p-8 rounded-2xl border text-center ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-700'}`}>
                      <Clock className="w-10 h-10 text-amber-500/50 mx-auto mb-2" />
                      <p className={`text-sm font-bold ${tTextSecondary}`}>
                        Sem horários disponíveis para esta data.
                      </p>
                      <p className={`text-xs mt-1 ${tTextMuted}`}>
                        Toque em outro dia acima ou escolha outro profissional.
                      </p>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-4">
                  {/* Manhã */}
                  {categorizedSlots.morning.length > 0 && (
                    <div className="space-y-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${tTextMuted}`}>
                        ☀️ Manhã ({categorizedSlots.morning.length})
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {categorizedSlots.morning.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => {
                              setSelectedTime(slot);
                              setStep(4);
                            }}
                            className={`py-3 px-2 rounded-xl text-xs font-bold transition-all border ${
                              selectedTime === slot
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md scale-105 font-black'
                                : isLight 
                                  ? 'bg-white text-slate-800 border-slate-200 hover:border-amber-500 hover:bg-amber-50/40' 
                                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-amber-400 hover:bg-slate-750'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tarde */}
                  {categorizedSlots.afternoon.length > 0 && (
                    <div className="space-y-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${tTextMuted}`}>
                        🌤️ Tarde ({categorizedSlots.afternoon.length})
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {categorizedSlots.afternoon.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => {
                              setSelectedTime(slot);
                              setStep(4);
                            }}
                            className={`py-3 px-2 rounded-xl text-xs font-bold transition-all border ${
                              selectedTime === slot
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md scale-105 font-black'
                                : isLight 
                                  ? 'bg-white text-slate-800 border-slate-200 hover:border-amber-500 hover:bg-amber-50/40' 
                                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-amber-400 hover:bg-slate-750'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Noite */}
                  {categorizedSlots.evening.length > 0 && (
                    <div className="space-y-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${tTextMuted}`}>
                        🌙 Noite ({categorizedSlots.evening.length})
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {categorizedSlots.evening.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => {
                              setSelectedTime(slot);
                              setStep(4);
                            }}
                            className={`py-3 px-2 rounded-xl text-xs font-bold transition-all border ${
                              selectedTime === slot
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md scale-105 font-black'
                                : isLight 
                                  ? 'bg-white text-slate-800 border-slate-200 hover:border-amber-500 hover:bg-amber-50/40' 
                                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-amber-400 hover:bg-slate-750'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Advance Button if already selected */}
            {selectedTime && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-bold py-3.5 rounded-2xl shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-2 text-sm"
                >
                  Continuar com {selectedTime} ({formatDateBR(selectedDate)})
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: CLIENT INFO FORM */}
        {step === 4 && (
          <form
            onSubmit={handleConfirmBooking}
            className={`rounded-3xl p-6 border ${tCard} space-y-6`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-xl font-bold flex items-center gap-2 ${tTextPrimary}`}>
                  <User className="w-5 h-5 text-amber-500" />
                  Seus Dados para Agendamento
                </h2>
                <p className={`text-xs mt-1 ${tTextMuted}`}>
                  Finalize seu agendamento informando seu nome e contato
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(3)}
                className={`text-xs flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold transition-all ${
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
            <div className={`p-4 rounded-2xl border space-y-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-700'}`}>
              <div className={`flex justify-between ${tTextSecondary}`}>
                <span className={tTextMuted}>Serviço:</span>
                <span className={`font-bold ${tTextPrimary}`}>{currentService?.name}</span>
              </div>
              <div className={`flex justify-between ${tTextSecondary}`}>
                <span className={tTextMuted}>Profissional:</span>
                <span className="font-bold text-amber-600 dark:text-amber-300">
                  {targetProForSlots?.name || 'Salão'}
                </span>
              </div>
              <div className={`flex justify-between ${tTextSecondary}`}>
                <span className={tTextMuted}>Data e Hora:</span>
                <span className={`font-bold ${tTextPrimary}`}>
                  {formatDateBR(selectedDate)} às {selectedTime}
                </span>
              </div>
              <div className={`flex justify-between pt-2 border-t font-bold text-sm ${isLight ? 'border-slate-200 text-slate-800' : 'border-slate-800 text-slate-300'}`}>
                <span>Valor Total:</span>
                <div>
                  {discountAmount > 0 && (
                    <span className={`${tTextMuted} line-through mr-2 text-xs`}>
                      {formatCurrency(currentService?.price || 0)}
                    </span>
                  )}
                  <span className="text-amber-600 dark:text-amber-400">{formatCurrency(finalPrice)}</span>
                </div>
              </div>
              {appliedHappyHour && (
                <div className="bg-amber-450/10 border border-amber-450/20 p-2.5 rounded-xl flex flex-col gap-0.5 mt-1 animate-pulse">
                  <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Happy Hour Ativo!
                  </span>
                  <span className={`${tTextMuted} text-[10px] leading-relaxed`}>
                    Desconto automático aplicado para este dia e horário! ({appliedHappyHour.title})
                  </span>
                </div>
              )}
            </div>

            {/* Cupom / Código Promocional Section */}
            <div className={`p-4 rounded-2xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-700/80'}`}>
              <div className="flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-amber-500" />
                <span className={`text-xs font-bold ${tTextPrimary}`}>Tem um Cupom de Desconto?</span>
              </div>
              
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Digite o código (Ex: BEMVINDO15)"
                  className={`flex-1 border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-amber-500 uppercase font-semibold ${tInput}`}
                />
                <button
                  type="button"
                  onClick={() => applyCouponCode(couponInput)}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs transition-colors"
                >
                  Aplicar
                </button>
              </div>

              {promoError && (
                <p className="text-[10px] text-red-500 font-medium flex items-center gap-1">
                  <XCircle className="w-3 h-3 animate-bounce" /> {promoError}
                </p>
              )}

              {promoMessage && (
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <Sparkles className="w-3 h-3 animate-pulse" /> {promoMessage}
                </p>
              )}

              {appliedPromo && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-xl flex items-center justify-between text-[11px]">
                  <div className="pr-4">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{appliedPromo.code || appliedPromo.title}</span>
                    <span className={`${tTextMuted} block mt-0.5 text-[10px] leading-relaxed`}>{appliedPromo.description}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedPromo(null);
                      setCouponInput('');
                      setPromoMessage('');
                    }}
                    className="text-slate-400 hover:text-white flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Form Inputs */}
            <div className="space-y-4">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${tTextSecondary}`}>
                  Seu Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  onBlur={() => setClientName((prev) => prev.trim())}
                  placeholder="Ex: João da Silva"
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500 ${tInput}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${tTextSecondary}`}>
                  Telefone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={clientPhone}
                  onChange={(e) => setClientPhone(formatPhone(e.target.value))}
                  placeholder="Ex: (11) 99999-8888"
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500 ${tInput}`}
                />
              </div>

              {/* Promo Banner for Unclaimed Loyalty Reward */}
              {hasUnclaimedLoyaltyReward && loyaltyPromo && (
                <div className="bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 p-4 rounded-2xl border border-amber-300 shadow-lg space-y-3 animate-pulse">
                  <div className="flex items-start gap-2.5">
                    <Gift className="w-5 h-5 text-slate-950 mt-0.5 shrink-0 animate-bounce" />
                    <div className="text-xs">
                      <p className="font-black text-slate-950 text-sm">🎉 RECOMPENSA DISPONÍVEL!</p>
                      <p className="font-bold text-slate-900 leading-tight">
                        Você completou seu cartão fidelidade de {loyaltyPromo.loyaltyTargetVisits} selos e tem direito a: 
                        <span className="underline block mt-1 text-slate-950 font-black">{loyaltyPromo.loyaltyRewardDescription || 'Desconto Especial'}!</span>
                      </p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 bg-slate-950/10 hover:bg-slate-950/20 px-3 py-2 rounded-xl cursor-pointer select-none border border-slate-950/20 transition-all">
                    <input
                      type="checkbox"
                      checked={useLoyaltyReward}
                      onChange={(e) => setUseLoyaltyReward(e.target.checked)}
                      className="w-4.5 h-4.5 accent-slate-950 rounded cursor-pointer"
                    />
                    <span className="text-xs font-black text-slate-950">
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
                  <p className={`text-[10px] mt-2 text-center px-2 ${tTextMuted}`}>
                    * O selo desta visita será adicionado automaticamente após a conclusão do atendimento no salão.
                  </p>
                </div>
              )}

              <div>
                <label className={`block text-xs font-semibold mb-1 ${tTextSecondary}`}>
                  E-mail (opcional)
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="joao@email.com"
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500 ${tInput}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${tTextSecondary}`}>
                  Observações ou preferências
                </label>
                <textarea
                  rows={2}
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  placeholder="Alguma observação especial para o seu atendimento..."
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500 resize-none ${tInput}`}
                />
              </div>

              {/* PAYMENT METHOD SECTION */}
              <div className={`p-4 rounded-2xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/70 border-slate-700/80'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-emerald-500" />
                    <span className={`text-xs font-bold ${tTextPrimary}`}>Como deseja realizar o pagamento?</span>
                  </div>
                  {isPixConfigured && (
                    <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                      PIX com QR Code
                    </span>
                  )}
                </div>

                {isPixConfigured ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedPaymentMethod('pix')}
                      className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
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
                        <div className="flex items-center gap-1.5 font-bold text-xs">
                          <span>PIX Instantâneo</span>
                          <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full font-extrabold uppercase">
                            Rápido
                          </span>
                        </div>
                        <p className={`text-[11px] mt-0.5 leading-tight ${tTextMuted}`}>
                          Gere o QR Code e código Copia e Cola para pagar pelo celular
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPaymentMethod('in_person')}
                      className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                        selectedPaymentMethod === 'in_person'
                          ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-2 ring-amber-500/20'
                          : isLight
                          ? 'border-slate-200 hover:bg-slate-100/70 text-slate-700'
                          : 'border-slate-800 hover:bg-slate-800/60 text-slate-300'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        selectedPaymentMethod === 'in_person'
                          ? 'bg-amber-500 text-slate-950'
                          : isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                      }`}>
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-xs">Pagar no Salão</div>
                        <p className={`text-[11px] mt-0.5 leading-tight ${tTextMuted}`}>
                          Cartão de crédito, débito ou dinheiro no momento do atendimento
                        </p>
                      </div>
                    </button>
                  </div>
                ) : (
                  <div className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs ${isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-800/40 border-slate-700 text-slate-300'}`}>
                    <CreditCard className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Pagamento presencial no estabelecimento (Cartão ou Dinheiro).</span>
                  </div>
                )}

                {/* Live Pix QR Code Preview in Step 4 if selected */}
                {selectedPaymentMethod === 'pix' && isPixConfigured && (
                  <div className="pt-2">
                    <PixPaymentDisplay
                      amount={finalPrice}
                      salonName={salonConfig?.name || 'Salão'}
                      pixKey={salonConfig?.pixKey}
                      pixKeyType={salonConfig?.pixKeyType}
                      pixBeneficiaryName={salonConfig?.pixBeneficiaryName || salonConfig?.name}
                      pixCity={salonConfig?.pixCity}
                      clientName={clientName || 'Cliente'}
                      serviceName={currentService?.name || 'Serviço'}
                      theme={isLight ? 'light' : 'dark'}
                    />
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-bold py-3.5 rounded-2xl shadow-xl hover:brightness-110 transition-all text-sm flex items-center justify-center gap-2"
            >
              <Check className="w-5 h-5" />
              Confirmar Agendamento Agora
            </button>
          </form>
        )}

        {/* STEP 5: BOOKING CONFIRMED */}
        {step === 5 && createdApt && (
          <div className={`rounded-3xl p-8 border border-emerald-500/50 shadow-2xl text-center space-y-6 ${tCard}`}>
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
              isLight ? 'bg-emerald-100 text-emerald-600 border-emerald-200' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
            }`}>
              <CheckCircle className="w-10 h-10" />
            </div>

            <div>
              <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${
                isLight ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
              }`}>
                Agendamento Concluído!
              </span>
              <h2 className={`text-2xl font-bold mt-3 ${tTextPrimary}`}>
                Obrigado, {createdApt.clientName}!
              </h2>
              <p className={`text-xs mt-1 ${tTextSecondary}`}>
                Seu horário está reservado e aguardando você no salão.
              </p>
            </div>

            {/* Summary Box */}
            <div className={`p-5 rounded-2xl border text-left space-y-2 text-xs ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-700'}`}>
              <div className="flex justify-between">
                <span className={tTextMuted}>Serviço:</span>
                <span className={`font-bold ${tTextPrimary}`}>{currentService?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className={tTextMuted}>Profissional:</span>
                <span className="font-bold text-amber-600 dark:text-amber-300">
                  {targetProForSlots?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={tTextMuted}>Data e Horário:</span>
                <span className={`font-bold ${tTextPrimary}`}>
                  {formatDateBR(createdApt.date)} às {createdApt.time}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={tTextMuted}>Valor Total:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(createdApt.price)}</span>
              </div>
              <div className="flex justify-between">
                <span className={tTextMuted}>Forma de Pagamento:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {createdApt.paymentMethod === 'pix' ? '📱 PIX Instantâneo' : '💳 Pagar no Salão'}
                </span>
              </div>
            </div>

            {/* PIX Payment in Step 5 if selected or available */}
            {createdApt.paymentMethod === 'pix' && isPixConfigured && (
              <div className="text-left">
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
              <div className={`flex items-center gap-2 font-bold text-xs ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Agendamento Salvo com Sucesso!</span>
              </div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-emerald-800' : 'text-slate-300'}`}>
                Seu horário está garantido em nosso sistema. Para sua maior tranquilidade e segurança, programamos lembretes automáticos do seu compromisso para <strong>24 horas</strong> e <strong>1 hora</strong> antes do atendimento.
              </p>
              <div className={`flex items-center gap-2 pt-1 text-[11px] font-semibold ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>
                <Bell className="w-3.5 h-3.5 shrink-0 animate-bounce text-amber-500" />
                <span>Lembretes pré-configurados: 24h e 1h antes do horário</span>
              </div>
            </div>


            {/* Calendar Buttons */}
            {createdApt && currentService && (
              <div className={`p-4 rounded-2xl border space-y-2.5 text-left ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-700'}`}>
                <div>
                  <p className={`text-xs font-bold flex items-center gap-1.5 ${tTextPrimary}`}>
                    <Calendar className="w-4 h-4 text-amber-500" />
                    Salvar na sua agenda pessoal:
                  </p>
                  <p className={`text-[11px] mt-0.5 ${tTextMuted}`}>
                    Adicione ao Google Agenda ou Apple/Celular com os lembretes de 24h e 1h já incluídos:
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <a
                    href={generateGoogleCalendarUrl({
                      title: `${currentService.name} - ${salonConfig?.name || 'Salão'}`,
                      description: `Agendamento de ${currentService.name}.\nProfissional: ${targetProForSlots?.name || 'Salão'}\nCliente: ${createdApt.clientName}`,
                      location: salonConfig?.address || salonConfig?.name || '',
                      date: createdApt.date,
                      time: createdApt.time,
                      durationMinutes: createdApt.durationMinutes || currentService.durationMinutes || 60
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <Calendar className="w-4 h-4" />
                    Google Agenda
                  </a>
                  <a
                    href={generateIcsDataUrl({
                      title: `${currentService.name} - ${salonConfig?.name || 'Salão'}`,
                      description: `Agendamento de ${currentService.name}.\nProfissional: ${targetProForSlots?.name || 'Salão'}\nCliente: ${createdApt.clientName}`,
                      location: salonConfig?.address || salonConfig?.name || '',
                      date: createdApt.date,
                      time: createdApt.time,
                      durationMinutes: createdApt.durationMinutes || currentService.durationMinutes || 60
                    })}
                    download={`agendamento-${createdApt.date}.ics`}
                    className={`font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-sm ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-350' : 'bg-slate-700 hover:bg-slate-600 text-slate-100'
                    }`}
                  >
                    <Download className="w-4 h-4 text-amber-500" />
                    Calendário do Celular (.ics)
                  </a>
                </div>
              </div>
            )}

            {/* WhatsApp Direct Confirmation Button */}
            <div className="space-y-3 pt-2">
              <a
                href={getWhatsAppLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 text-sm"
              >
                <MessageCircle className="w-5 h-5" />
                Enviar Confirmação via WhatsApp
              </a>

              <button
                onClick={() => {
                  setStep(1);
                  setCreatedApt(null);
                  setSelectedServiceId('');
                  setSelectedTime('');
                }}
                className="text-xs text-slate-400 hover:text-white underline block mx-auto"
              >
                Fazer Novo Agendamento
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MEUS AGENDAMENTOS MODAL */}
      {showMyAppointmentsModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto py-4 sm:py-8 my-auto">
          <div className={`border rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 max-h-[calc(100vh-2rem)] sm:max-h-[90vh] overflow-y-auto my-auto flex flex-col ${tCard}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-amber-500" />
                <h3 className={`text-lg font-bold ${tTextPrimary}`}>Meus Agendamentos</h3>
              </div>
              <button
                onClick={() => setShowMyAppointmentsModal(false)}
                className={`p-1 rounded-xl transition-colors ${
                  isLight ? 'text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className={`text-xs ${tTextSecondary}`}>
              Digite o número do seu celular para consultar todos os seus agendamentos neste salão.
            </p>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${tTextSecondary}`}>
                Celular / WhatsApp
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={searchPhone}
                  onChange={(e) => {
                    const masked = formatPhone(e.target.value);
                    setSearchPhone(masked);
                    localStorage.setItem('marcat_client_phone', masked);
                  }}
                  placeholder="(00) 00000-0000"
                  className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500 ${tInput}`}
                />
                <Search className={`w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none ${tTextMuted}`} />
              </div>
            </div>

            {/* Loyalty Card display in Search Modal */}
            {searchPhone.replace(/\D/g, '').length >= 10 && (
              <div className="pt-1">
                <LoyaltyCard
                  clientName={(() => {
                    const cleanPhone = searchPhone.replace(/\D/g, '');
                    const matchedClient = clients.find(c => (c.phone || '').replace(/\D/g, '') === cleanPhone);
                    return matchedClient?.name || myAppointments[0]?.clientName || 'Cliente Conectado';
                  })()}
                  clientPhone={searchPhone}
                  totalVisits={(() => {
                    const cleanPhone = searchPhone.replace(/\D/g, '');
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
              </div>
            )}

            <div className="space-y-3 pt-2">
              {searchPhone.replace(/\D/g, '').length < 4 ? (
                <div className={`text-center py-8 text-xs ${tTextMuted}`}>
                  Digite seu número de telefone para buscar os agendamentos.
                </div>
              ) : myAppointments.length === 0 ? (
                <div className={`text-center py-8 text-xs rounded-2xl border ${
                  isLight ? 'bg-slate-50 border-slate-205 text-slate-500' : 'bg-slate-800/50 border-slate-800 text-slate-400'
                }`}>
                  Nenhum agendamento encontrado para este número.
                </div>
              ) : (
                myAppointments.map((apt) => {
                  const srv = services.find((s) => s.id === apt.serviceId);
                  const pro = professionals.find((p) => p.id === apt.professionalId);
                  const canCancel = apt.status === 'scheduled' || apt.status === 'confirmed';

                  return (
                    <div
                      key={apt.id}
                      className={`p-4 rounded-2xl border space-y-2 text-xs ${
                        isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-bold text-sm ${tTextPrimary}`}>{srv?.name || 'Serviço'}</span>
                        <AppointmentStatusBadge status={apt.status} />
                      </div>

                      <div className={`space-y-1 ${tTextSecondary}`}>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-amber-500" />
                          Data: <strong className={tTextPrimary}>{formatDateBR(apt.date)}</strong> às <strong className={tTextPrimary}>{apt.time}</strong>
                        </p>
                        {pro && (
                          <p className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-amber-500" />
                            Profissional: <strong className={tTextPrimary}>{pro.name}</strong>
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">{formatCurrency(apt.price)}</span>
                          {apt.promotionCode && apt.promotionCode.toUpperCase().includes('FIDELIDADE') && (
                            <span className="bg-amber-500/20 text-amber-600 dark:text-amber-350 px-2 py-0.5 rounded-md font-bold text-[10px] flex items-center gap-1">
                              <Gift className="w-3 h-3 text-amber-500 animate-pulse" />
                              Recompensa Fidelidade!
                            </span>
                          )}
                        </div>
                      </div>

                      {canCancel && onUpdateAppointment && (
                        <div className="pt-2 flex justify-end">
                          <button
                            onClick={() => setCancelApt(apt)}
                            className="bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 px-3 py-1.5 rounded-xl font-semibold transition-colors flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancelar Agendamento
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2">
              <button
                onClick={() => setShowMyAppointmentsModal(false)}
                className={`w-full py-3 rounded-xl font-bold transition-all ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSTALL PWA MODAL */}
      {showInstallModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto py-4 sm:py-8 my-auto">
          <div className={`border rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 my-auto max-h-[calc(100vh-2rem)] flex flex-col overflow-y-auto ${tCard}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-amber-500" />
                <h3 className={`text-lg font-bold ${tTextPrimary}`}>Instalar App do {salonConfig?.name || 'Salão'}</h3>
              </div>
              <button
                onClick={() => setShowInstallModal(false)}
                className={`p-1 rounded-xl transition-colors ${
                  isLight ? 'text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200' : 'text-slate-400 hover:text-white bg-slate-800'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className={`text-xs ${tTextSecondary}`}>
              Facilite seus próximos agendamentos no <strong className="text-amber-600 dark:text-amber-400 font-extrabold">{salonConfig?.name || 'Salão'}</strong>! Instale nosso aplicativo e tenha acesso rápido diretamente na tela inicial do seu celular ou computador, sem precisar abrir o navegador.
            </p>

            <div className={`p-4 rounded-2xl border space-y-3 text-xs ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}>
              <p className="font-bold text-amber-600 dark:text-amber-300">Como instalar:</p>
              <ul className="space-y-2 list-disc pl-4">
                <li>
                  <strong>No Android / Chrome:</strong> Toque no menu do navegador (três pontos no canto superior direito) e selecione <strong className={isLight ? 'text-slate-850 font-bold' : 'text-white'}>"Adicionar à tela inicial"</strong> ou <strong className={isLight ? 'text-slate-850 font-bold' : 'text-white'}>"Instalar aplicativo"</strong>.
                </li>
                <li>
                  <strong>No iPhone / iPad (Safari):</strong> Toque no ícone de <strong className={isLight ? 'text-slate-850 font-bold' : 'text-white'}>Compartilhar</strong> (quadrado com seta para cima) na barra inferior e selecione <strong className={isLight ? 'text-slate-850 font-bold' : 'text-white'}>"Adicionar à Tela de Início"</strong>.
                </li>
                <li>
                  <strong>No Computador:</strong> Clique no ícone de instalação na barra de endereços do navegador (Chrome/Edge).
                </li>
              </ul>
            </div>

            <button
              onClick={() => setShowInstallModal(false)}
              className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 py-3 rounded-xl font-bold transition-all text-xs"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* CUSTOM CANCEL CONFIRMATION MODAL */}
      {cancelApt && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[100] flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto py-4 sm:py-8 my-auto">
          <div className={`border rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center my-auto max-h-[calc(100vh-2rem)] flex flex-col overflow-y-auto ${tCard}`}>
            <div className="space-y-2">
              <div className="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto">
                <XCircle className="w-6 h-6 text-rose-500 animate-pulse" />
              </div>
              <h3 className={`text-base font-black ${tTextPrimary}`}>Cancelar Agendamento?</h3>
              <p className={`text-xs leading-relaxed ${tTextSecondary}`}>
                Deseja realmente cancelar seu agendamento de <strong className={isLight ? 'text-slate-900 font-bold' : 'text-white'}>{services.find(s => s.id === cancelApt.serviceId)?.name || 'serviço'}</strong> no dia <strong className={isLight ? 'text-slate-900 font-bold' : 'text-white'}>{formatDateBR(cancelApt.date)}</strong> às <strong className={isLight ? 'text-slate-900 font-bold' : 'text-white'}>{cancelApt.time}</strong>?
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCancelApt(null)}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
              >
                Não, voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onUpdateAppointment) {
                    onUpdateAppointment({ ...cancelApt, status: 'cancelled' });
                  }
                  setCancelApt(null);
                }}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl text-xs font-bold transition-all"
              >
                Sim, cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
