import React, { useState } from 'react';
import { sanitizeProductImageUrl } from '../lib/products/productImage';
import { useTheme } from '../context/ThemeContext';
import {
  Calendar as CalendarIcon,
  PlusCircle,
  Scissors,
  User,
  Clock,
  Filter,
  CheckCircle2,
  XCircle,
  DollarSign,
  ShoppingBag,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  CalendarDays,
  Tag,
  Gift,
  Sparkles,
  Check,
  Edit2,
  UserCheck,
  Flag
} from 'lucide-react';
import {
  Appointment,
  Professional,
  Service,
  Product,
  PaymentMethod,
  PurchasedProductItem,
  SalonConfig,
  Promotion,
  Client
} from '../types';
import {
  formatCurrency,
  formatDateBR,
  formatDateLongBR,
  TODAY_STR,
  generateAvailableTimeSlots,
  timeToMinutes
} from '../utils/storage';
import { formatPhone, formatWhatsAppNumber } from '../utils/phoneMask';
import { generateGoogleCalendarUrl } from '../utils/calendarUtils';
import { buildWhatsAppMessage, getWhatsAppWebUrl, sendWhatsAppNotification, WhatsAppMessageType } from '../utils/whatsappUtils';
import { AppointmentStatusBadge } from './DashboardView';
import { PixPaymentDisplay } from './PixPaymentDisplay';
import { checkIsNationalHoliday } from '../utils/holidaysUtils';
import { findMatchingHappyHour, calculateDiscount } from '../utils/promoUtils';
import { LoyaltyCard } from './LoyaltyCard';
import { calculateProfessionalDynamicSchedule } from '../utils/dynamicScheduleUtils';
import {
  canConfirmAppointment,
  canRejectAppointment,
  isTerminalAppointmentStatus
} from '../utils/appointmentStatus';
import { isSlotTakenError } from '../utils/slotLock';

interface AgendaViewProps {
  appointments: Appointment[];
  professionals: Professional[];
  services: Service[];
  products: Product[];
  promotions: Promotion[];
  clients?: Client[];
  salonConfig?: SalonConfig;
  onAddAppointment: (apt: Appointment) => Promise<void>;
  onUpdateAppointment: (apt: Appointment) => Promise<void>;
  onCheckoutAppointment: (
    appointment: Appointment,
    paymentMethod: PaymentMethod,
    itemsPurchased: PurchasedProductItem[]
  ) => Promise<void>;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  appointments = [],
  professionals = [],
  services = [],
  products = [],
  promotions = [],
  clients = [],
  salonConfig,
  onAddAppointment,
  onUpdateAppointment,
  onCheckoutAppointment
}) => {
  const { isDark } = useTheme();
  // Filters State
  const [selectedDate, setSelectedDate] = useState<string>(TODAY_STR);
  const [selectedProFilter, setSelectedProFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [showAllPending, setShowAllPending] = useState<boolean>(false);

  // New Appointment Modal State
  const [isNewModalOpen, setIsNewModalOpen] = useState<boolean>(false);
  const [newClientName, setNewClientName] = useState<string>('');
  const [newClientPhone, setNewClientPhone] = useState<string>('');
  const [showClientDropdown, setShowClientDropdown] = useState<boolean>(false);
  const [newServiceId, setNewServiceId] = useState<string>(services[0]?.id || '');
  const [newProId, setNewProId] = useState<string>(professionals[0]?.id || '');
  const [newTime, setNewTime] = useState<string>('09:00');
  const [newNotes, setNewNotes] = useState<string>('');
  const [manualError, setManualError] = useState<string>('');
  const [isSavingManual, setIsSavingManual] = useState<boolean>(false);
  const [rescheduleError, setRescheduleError] = useState<string>('');
  const [isSavingReschedule, setIsSavingReschedule] = useState<boolean>(false);

  // Autocomplete Clients for Manual Appointment
  const autocompleteClients = React.useMemo(() => {
    if (!clients || clients.length === 0) return [];
    if (!newClientName.trim()) return clients.slice(0, 8);
    const term = newClientName.toLowerCase();
    return clients.filter(
      (c) => c.name.toLowerCase().includes(term) || (c.phone || '').includes(term)
    );
  }, [clients, newClientName]);

  // Dynamic duration / margins editing state
  const [editingDurationAptId, setEditingDurationAptId] = useState<string | null>(null);
  const [editingDurationVal, setEditingDurationVal] = useState<number>(30);
  const [editingMarginBeforeVal, setEditingMarginBeforeVal] = useState<number>(0);
  const [editingMarginAfterVal, setEditingMarginAfterVal] = useState<number>(0);

  // Checkout Modal State
  const [checkoutApt, setCheckoutApt] = useState<Appointment | null>(null);
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<PaymentMethod>('pix');
  const [selectedProductsToAttach, setSelectedProductsToAttach] = useState<PurchasedProductItem[]>([]);
  const [productToSelectId, setProductToSelectId] = useState<string>('');

  const [adminCouponInput, setAdminCouponInput] = useState<string>('');
  const [adminPromoMessage, setAdminPromoMessage] = useState<string>('');
  const [adminPromoError, setAdminPromoError] = useState<string>('');

  const loyaltyPromo = promotions.find((p) => p.active && p.type === 'loyalty');

  const hasUnclaimedLoyaltyRewardForCheckout = React.useMemo(() => {
    if (!checkoutApt?.clientPhone || !loyaltyPromo) return false;
    const cleanPhone = checkoutApt.clientPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) return false;

    const completedCount = appointments.filter(
      (apt) =>
        apt.status === 'completed' &&
        (apt.clientPhone || '').replace(/\D/g, '') === cleanPhone
    ).length;

    const redeemedCount = appointments.filter(
      (apt) =>
        apt.status !== 'cancelled' &&
        apt.status !== 'rejected' &&
        (apt.clientPhone || '').replace(/\D/g, '') === cleanPhone &&
        (apt.promotionCode || '').toUpperCase().includes('FIDELIDADE')
    ).length;

    const target = loyaltyPromo.loyaltyTargetVisits || 10;
    const currentStamps = Math.max(0, completedCount - (redeemedCount * target));
    
    return currentStamps >= target;
  }, [appointments, checkoutApt?.clientPhone, loyaltyPromo]);

  const applyLoyaltyRewardForCheckout = () => {
    if (!checkoutApt || !loyaltyPromo) return;

    const originalService = services.find(s => s.id === checkoutApt.serviceId);
    const originalPrice = originalService?.price || checkoutApt.price;

    let discount = 0;
    if (loyaltyPromo.discountType === 'percentage') {
      discount = (originalPrice * loyaltyPromo.discountValue) / 100;
    } else if (loyaltyPromo.discountType === 'fixed') {
      discount = loyaltyPromo.discountValue;
    } else if (loyaltyPromo.discountType === 'free_service') {
      discount = originalPrice;
    }

    discount = Math.min(discount, originalPrice);

    setCheckoutApt({
      ...checkoutApt,
      price: originalPrice - discount,
      discountAmount: discount,
      promotionCode: 'FIDELIDADE: ' + (loyaltyPromo.title || 'Recompensa'),
      originalPrice: originalPrice
    });

    setAdminPromoMessage('Recompensa de fidelidade aplicada!');
  };

  React.useEffect(() => {
    if (checkoutApt) {
      setAdminCouponInput(checkoutApt.promotionCode || '');
      setAdminPromoMessage(checkoutApt.promotionCode ? 'Cupom ativo neste agendamento!' : '');
      setAdminPromoError('');
    } else {
      setAdminCouponInput('');
      setAdminPromoMessage('');
      setAdminPromoError('');
    }
  }, [checkoutApt?.id]);

  const applyAdminCoupon = (code: string) => {
    setAdminPromoError('');
    setAdminPromoMessage('');
    if (!checkoutApt) return;
    
    if (!code.trim()) {
      // Clear applied promo
      const originalService = services.find(s => s.id === checkoutApt.serviceId);
      setCheckoutApt({
        ...checkoutApt,
        price: originalService?.price || checkoutApt.price,
        discountAmount: undefined,
        promotionCode: undefined,
        originalPrice: undefined
      });
      return;
    }

    const promo = promotions.find(p => p.active && p.code && p.code.trim().toUpperCase() === code.trim().toUpperCase());
    if (!promo) {
      setAdminPromoError('Cupom inválido ou expirado.');
      return;
    }

    const originalService = services.find(s => s.id === checkoutApt.serviceId);
    const originalPrice = originalService?.price || checkoutApt.price;

    // Validate min spend
    if (promo.minSpend && originalPrice < promo.minSpend) {
      setAdminPromoError(`Exige valor mínimo de ${formatCurrency(promo.minSpend)}.`);
      return;
    }

    // Validate service compatibility
    if (promo.applicableServiceIds && promo.applicableServiceIds.length > 0) {
      if (!promo.applicableServiceIds.includes(checkoutApt.serviceId)) {
        setAdminPromoError('Cupom não aplicável a este serviço.');
        return;
      }
    }

    // Calculate discount
    let discount = 0;
    if (promo.discountType === 'percentage') {
      discount = (originalPrice * promo.discountValue) / 100;
    } else if (promo.discountType === 'fixed') {
      discount = promo.discountValue;
    } else if (promo.discountType === 'free_service') {
      discount = originalPrice;
    }

    discount = Math.min(discount, originalPrice);

    setCheckoutApt({
      ...checkoutApt,
      price: originalPrice - discount,
      discountAmount: discount,
      promotionCode: promo.code || promo.title,
      originalPrice: originalPrice
    });

    setAdminPromoMessage('Cupom aplicado!');
  };

  // Decisão do pedido pendente: trava contra clique duplo enquanto o
  // WhatsApp de confirmado/recusado está sendo disparado.
  const [decidingAptIds, setDecidingAptIds] = useState<Set<string>>(new Set());
  const [rejectApt, setRejectApt] = useState<Appointment | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  // WhatsApp Confirmation Modal State
  const [whatsappModalApt, setWhatsappModalApt] = useState<Appointment | null>(null);
  const [whatsappMsgType, setWhatsappMsgType] = useState<WhatsAppMessageType>('confirmation');
  const [copiedMessage, setCopiedMessage] = useState<boolean>(false);

  // Reschedule Modal State
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(TODAY_STR);
  const [rescheduleTime, setRescheduleTime] = useState<string>('09:00');
  const [rescheduleProId, setRescheduleProId] = useState<string>('');
  const [notifyAfterReschedule, setNotifyAfterReschedule] = useState<boolean>(true);

  // Edit Client Name State
  const [editingNameAptId, setEditingNameAptId] = useState<string | null>(null);
  const [editingNameText, setEditingNameText] = useState<string>('');

  const allPendingCount = appointments.filter((a) => a.status === 'pending' || a.status === 'scheduled').length;

  // Filtered Appointments
  const filteredAppointments = appointments.filter((apt) => {
    if (apt.date !== selectedDate) return false;
    if (selectedProFilter !== 'all' && apt.professionalId !== selectedProFilter) return false;
    if (selectedStatusFilter !== 'all' && apt.status !== selectedStatusFilter) return false;
    return true;
  });

  const displayedAppointments = showAllPending
    ? appointments
        .filter((apt) => {
          if (apt.status !== 'pending' && apt.status !== 'scheduled') return false;
          if (selectedProFilter !== 'all' && apt.professionalId !== selectedProFilter) return false;
          return true;
        })
        .sort((a, b) => {
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          return timeToMinutes(a.time) - timeToMinutes(b.time);
        })
    : [...filteredAppointments].sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));

  const groupedPendingAppointments = React.useMemo(() => {
    if (!showAllPending) return {} as Record<string, Appointment[]>;
    const groups: Record<string, Appointment[]> = {};
    displayedAppointments.forEach((apt) => {
      if (!groups[apt.date]) {
        groups[apt.date] = [];
      }
      groups[apt.date].push(apt);
    });
    return groups;
  }, [showAllPending, displayedAppointments]);

  const getService = (id: string) => services.find((s) => s.id === id);
  const getPro = (id: string) => professionals.find((p) => p.id === id);

  const getClientWhatsAppLink = (apt: Appointment) => {
    const srv = getService(apt.serviceId);
    const pro = getPro(apt.professionalId);
    const gCalUrl = generateGoogleCalendarUrl({
      title: `${srv?.name || 'Atendimento'} - ${salonConfig?.name || 'Salão'}`,
      description: `Agendamento de ${srv?.name || 'Serviço'} com ${pro?.name || 'Profissional'}.\nCliente: ${apt.clientName}`,
      location: salonConfig?.address || salonConfig?.name || '',
      date: apt.date,
      time: apt.time,
      durationMinutes: apt.durationMinutes || srv?.durationMinutes || 60
    });

    const msg = `Olá, ${apt.clientName}! Seu agendamento no ${salonConfig?.name || 'Salão'} está confirmado:
- *Serviço:* ${srv?.name || 'Serviço'}
- *Data:* ${formatDateBR(apt.date)} às ${apt.time}
- *Profissional:* ${pro?.name || 'Salão'}

📅 *Salvar na sua Agenda:*
${gCalUrl}`;

    const formattedPhone = formatWhatsAppNumber(apt.clientPhone || '');
    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
  };

  // Date Navigation
  const handleDateChange = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() + days);
    const newY = dateObj.getFullYear();
    const newM = String(dateObj.getMonth() + 1).padStart(2, '0');
    const newD = String(dateObj.getDate()).padStart(2, '0');
    setSelectedDate(`${newY}-${newM}-${newD}`);
  };

  // Available Time Slots for New Manual Appointment
  const selectedProObj = professionals.find((p) => p.id === newProId);
  const selectedServiceObj = services.find((s) => s.id === newServiceId);
  const manualAvailableSlots = selectedProObj && selectedServiceObj
    ? generateAvailableTimeSlots(
        selectedDate,
        selectedProObj,
        selectedServiceObj.durationMinutes,
        appointments
      )
    : [];

  const manualSlotsKey = manualAvailableSlots.join(',');
  React.useEffect(() => {
    if (manualAvailableSlots.length > 0 && !manualAvailableSlots.includes(newTime)) {
      setNewTime(manualAvailableSlots[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualSlotsKey]);

  const manualMatchedHappyHour = selectedServiceObj
    ? findMatchingHappyHour(promotions, selectedServiceObj, selectedDate, newTime)
    : null;

  const handleCreateManualAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName || !newClientPhone || !selectedServiceObj || !selectedProObj) return;
    setManualError('');
    // Sem horário livre não cria: nada de horário "padrão" furando a trava.
    if (!manualAvailableSlots.includes(newTime)) {
      setManualError('Esse horário não está livre. Escolha um horário disponível.');
      return;
    }

    let finalPrice = selectedServiceObj.price;
    let discountAmount: number | undefined = undefined;
    let promotionCode: string | undefined = undefined;

    if (manualMatchedHappyHour) {
      const { discountAmount: discount, finalPrice: calcPrice } = calculateDiscount(manualMatchedHappyHour, selectedServiceObj.price);
      finalPrice = calcPrice;
      discountAmount = discount;
      promotionCode = manualMatchedHappyHour.code || manualMatchedHappyHour.title;
    }

    const newApt: Appointment = {
      id: 'apt-' + Date.now(),
      clientName: newClientName,
      clientPhone: newClientPhone,
      serviceId: selectedServiceObj.id,
      professionalId: selectedProObj.id,
      date: selectedDate,
      time: newTime,
      durationMinutes: selectedServiceObj.durationMinutes,
      price: finalPrice,
      originalPrice: selectedServiceObj.price,
      promotionCode,
      discountAmount,
      status: 'scheduled',
      notes: newNotes,
      createdAt: new Date().toISOString()
    };

    setIsSavingManual(true);
    try {
      await onAddAppointment(newApt);
    } catch (err) {
      setManualError(
        isSlotTakenError(err)
          ? 'Esse horário acabou de ser reservado. Escolha outro horário.'
          : 'Não foi possível salvar. Confira a conexão e tente de novo.'
      );
      return;
    } finally {
      setIsSavingManual(false);
    }
    setIsNewModalOpen(false);
    setNewClientName('');
    setNewClientPhone('');
    setNewNotes('');
  };

  // Open Reschedule Modal
  const handleOpenRescheduleModal = (apt: Appointment) => {
    setRescheduleApt(apt);
    setRescheduleDate(apt.date || selectedDate || TODAY_STR);
    setRescheduleTime(apt.time || '09:00');
    setRescheduleProId(apt.professionalId || professionals[0]?.id || '');
    setNotifyAfterReschedule(true);
  };

  // Available Time Slots for Rescheduling
  const rescheduleProObj = professionals.find((p) => p.id === rescheduleProId);
  const rescheduleServiceObj = rescheduleApt ? services.find((s) => s.id === rescheduleApt.serviceId) : null;
  const rescheduleAvailableSlots = rescheduleProObj && rescheduleServiceObj
    ? generateAvailableTimeSlots(
        rescheduleDate,
        rescheduleProObj,
        rescheduleServiceObj.durationMinutes,
        appointments.filter((a) => a.id !== rescheduleApt?.id)
      )
    : [];

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleApt || !rescheduleDate || !rescheduleTime) return;
    setRescheduleError('');

    const updatedApt: Appointment = {
      ...rescheduleApt,
      date: rescheduleDate,
      time: rescheduleTime,
      professionalId: rescheduleProId || rescheduleApt.professionalId,
      status: 'scheduled'
    };

    setIsSavingReschedule(true);
    try {
      await onUpdateAppointment(updatedApt);
    } catch (err) {
      setRescheduleError(
        isSlotTakenError(err)
          ? 'Esse horário acabou de ser reservado. Escolha outro horário.'
          : 'Não foi possível salvar. Confira a conexão e tente de novo.'
      );
      return;
    } finally {
      setIsSavingReschedule(false);
    }
    setRescheduleApt(null);

    // If notify checked, trigger WhatsApp dispatch modal with 'rescheduled' template
    if (notifyAfterReschedule && updatedApt.clientPhone) {
      setWhatsappModalApt(updatedApt);
      setWhatsappMsgType('rescheduled');
    }
  };

  const handleStartService = (apt: Appointment) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    onUpdateAppointment({
      ...apt,
      status: 'in_progress',
      actualStart: apt.actualStart || nowTime
    }).catch(() => {});
  };

  const handleFinishService = (apt: Appointment) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const updated: Appointment = {
      ...apt,
      status: 'completed',
      actualEnd: apt.actualEnd || nowTime,
      isPaid: true
    };
    onUpdateAppointment(updated).catch(() => {});
    setCheckoutApt(updated);
    setSelectedProductsToAttach(updated.itemsPurchased || []);
  };

  const handleSaveAppointmentDuration = (apt: Appointment, duration: number, marginBefore: number, marginAfter: number) => {
    onUpdateAppointment({
      ...apt,
      durationMinutes: Math.max(15, duration),
      marginBeforeMinutes: Math.max(0, marginBefore),
      marginAfterMinutes: Math.max(0, marginAfter)
    }).catch(() => {});
    setEditingDurationAptId(null);
  };

  const handleSaveClientName = (apt: Appointment) => {
    if (!editingNameText.trim()) return;
    onUpdateAppointment({
      ...apt,
      clientName: editingNameText.trim()
    }).catch(() => {});
    setEditingNameAptId(null);
  };

  // Avisa o cliente da decisão (confirmado/recusado) no WhatsApp:
  // servidor/API quando configurado; sem servidor, abre o wa.me com a
  // mensagem pronta. Sem telefone, só a notificação interna (App).
  const notifyClientDecision = async (
    updated: Appointment,
    type: 'confirmation' | 'rejected',
    reason?: string
  ) => {
    const decisionLabel = type === 'confirmation' ? 'confirmado' : 'recusado';
    if (!updated.clientPhone?.trim()) {
      alert(`Pedido ${decisionLabel}. Sem telefone cadastrado, o cliente não foi avisado no WhatsApp.`);
      return;
    }
    const res = await sendWhatsAppNotification({
      appointment: updated,
      service: getService(updated.serviceId),
      professional: getPro(updated.professionalId),
      salonConfig,
      type,
      customNote: reason?.trim() || undefined
    });
    if (res.apiSent) {
      alert(`Pedido ${decisionLabel} e mensagem enviada via WhatsApp para ${updated.clientName}!`);
    } else if (res.url) {
      window.open(res.url, '_blank');
    } else {
      setWhatsappMsgType(type);
      setWhatsappModalApt(updated);
    }
  };

  const beginDecision = (aptId: string) =>
    setDecidingAptIds((prev) => new Set(prev).add(aptId));
  const endDecision = (aptId: string) =>
    setDecidingAptIds((prev) => {
      const next = new Set(prev);
      next.delete(aptId);
      return next;
    });

  // Confirmar pedido pendente/agendado (uma vez só) + WhatsApp ao cliente
  const handleConfirmAppointment = async (apt: Appointment) => {
    if (!canConfirmAppointment(apt.status) || decidingAptIds.has(apt.id)) return;
    beginDecision(apt.id);
    try {
      const updated: Appointment = {
        ...apt,
        status: 'confirmed',
        decidedAt: new Date().toISOString()
      };
      // Salva pela função central (trava de horário na mesma
      // transação) ANTES de avisar: se a trava recusar duplicado,
      // nenhum WhatsApp de confirmado sai.
      try {
        await onUpdateAppointment(updated);
      } catch {
        return; // aviso já mostrado no App
      }
      await notifyClientDecision(updated, 'confirmation');
    } finally {
      endDecision(apt.id);
    }
  };

  // Recusar pedido pendente (uma vez só) + WhatsApp ao cliente.
  // Recusado libera o horário: a entrada sai da trava na mesma
  // transação do salvamento central e some do busySlots público.
  const handleRejectAppointment = async () => {
    const apt = rejectApt;
    if (!apt || !canRejectAppointment(apt.status) || decidingAptIds.has(apt.id)) return;
    const reason = rejectReason.trim();
    beginDecision(apt.id);
    try {
      const updated: Appointment = {
        ...apt,
        status: 'rejected',
        decidedAt: new Date().toISOString(),
        rejectionReason: reason || undefined
      };
      try {
        await onUpdateAppointment(updated);
      } catch {
        return; // aviso já mostrado no App; modal fica aberto
      }
      setRejectApt(null);
      setRejectReason('');
      await notifyClientDecision(updated, 'rejected', reason);
    } finally {
      endDecision(apt.id);
    }
  };

  // Add product to checkout bill
  const handleAddProductToCheckout = () => {
    if (!productToSelectId) return;
    const prod = products.find((p) => p.id === productToSelectId);
    if (!prod) return;

    const existingIndex = selectedProductsToAttach.findIndex((item) => item.productId === prod.id);
    if (existingIndex >= 0) {
      const updated = [...selectedProductsToAttach];
      updated[existingIndex].quantity += 1;
      setSelectedProductsToAttach(updated);
    } else {
      setSelectedProductsToAttach([
        ...selectedProductsToAttach,
        {
          productId: prod.id,
          productName: prod.name,
          quantity: 1,
          unitPrice: prod.sellingPrice
        }
      ]);
    }
  };

  const handleRemoveProductFromCheckout = (productId: string) => {
    setSelectedProductsToAttach(selectedProductsToAttach.filter((p) => p.productId !== productId));
  };

  // Complete Checkout
  const handleFinalizeCheckout = async () => {
    if (!checkoutApt) return;
    try {
      await onCheckoutAppointment(checkoutApt, checkoutPaymentMethod, selectedProductsToAttach);
    } catch {
      return; // aviso no App; modal continua aberto para tentar de novo
    }
    setCheckoutApt(null);
    setSelectedProductsToAttach([]);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Controls */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-amber-500" />
            Agenda & Horários
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gerencie os atendimentos do salão, horários vagos e receba os pagamentos
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const dayApts = filteredAppointments.filter(a => a.status === 'scheduled' && a.clientPhone);
              if (dayApts.length === 0) {
                alert('Nenhum agendamento pendente com telefone encontrado para esta data.');
                return;
              }

              let confirmSend = true;
              try {
                confirmSend = window.confirm(
                  `Deseja enviar o lembrete de agendamento para os ${dayApts.length} cliente(s) desta data?`
                );
              } catch (e) {
                confirmSend = true;
              }
              if (!confirmSend) return;

              let sentCount = 0;
              for (const apt of dayApts) {
                const res = await sendWhatsAppNotification({
                  appointment: apt,
                  service: getService(apt.serviceId),
                  professional: getPro(apt.professionalId),
                  salonConfig,
                  type: salonConfig?.whatsappReminder24h ? 'reminder_24h' : 'confirmation'
                });
                if (res.apiSent) {
                  sentCount++;
                } else if (res.url) {
                  window.open(res.url, '_blank');
                }
              }

              if (sentCount > 0) {
                alert(`Lembretes enviados com sucesso via API para ${sentCount} cliente(s)!`);
              }
            }}
            title="Enviar mensagens de lembrete do WhatsApp para todos os agendados do dia"
            className="flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Lembretes do Dia</span>
          </button>

          <button
            onClick={() => setIsNewModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <PlusCircle className="w-4 h-4" />
            Novo Agendamento Manual
          </button>
        </div>
      </div>

      {/* Date Navigation & Filters Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Date Selector with Previous/Next Day Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleDateChange(-1)}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Dia Anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-slate-900 font-bold text-xs focus:outline-none focus:border-amber-500 min-w-[148px] flex-1 sm:flex-none"
          />

          <button
            onClick={() => handleDateChange(1)}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Próximo Dia"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => setSelectedDate(TODAY_STR)}
            className="px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
          >
            Ir para Hoje
          </button>
        </div>

        {/* Filter dropdowns */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Professional Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <User className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedProFilter}
              onChange={(e) => setSelectedProFilter(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="all">Todos Profissionais</option>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="all">Todos os Status</option>
              <option value="pending">Aguardando confirmação</option>
              <option value="scheduled">Agendados</option>
              <option value="confirmed">Confirmados</option>
              <option value="in_progress">Em Atendimento</option>
              <option value="completed">Concluídos</option>
              <option value="cancelled">Cancelados</option>
              <option value="rejected">Recusados</option>
              <option value="no_show">Não compareceram</option>
            </select>
          </div>
        </div>
      </div>

      {/* Appointments List View */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-4">
        {!showAllPending && (() => {
          const holiday = checkIsNationalHoliday(selectedDate);
          if (!holiday) return null;
          return (
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center gap-3 text-amber-900 dark:text-amber-200">
              <div className="p-2 bg-amber-500 text-slate-950 rounded-xl shadow-2xs">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">Feriado Nacional</p>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">{holiday.name} ({formatDateBR(selectedDate)})</p>
              </div>
            </div>
          );
        })()}

        {!showAllPending && (() => {
          const activeProsWithOverrides = professionals.filter(
            (p) => p.active && p.dateOverrides?.[selectedDate]
          );

          if (activeProsWithOverrides.length === 0) return null;

          return (
            <div className="space-y-2">
              {activeProsWithOverrides.map((pro) => {
                const ov = pro.dateOverrides![selectedDate];
                return (
                  <div
                    key={pro.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs shadow-2xs ${
                      ov.isWorkingDay
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                      <div>
                        <span className="font-bold">{pro.name}: </span>
                        {ov.isWorkingDay ? (
                          <span>
                            Horário Especial ({ov.workStart || '09:00'} - {ov.workEnd || '18:00'})
                            {ov.note ? ` — ${ov.note}` : ''}
                          </span>
                        ) : (
                          <span>
                            Folga Programada nesta data (Escala Flexível)
                            {ov.note ? ` — ${ov.note}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        ov.isWorkingDay
                          ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                          : 'bg-rose-500/20 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      {ov.isWorkingDay ? 'Plantão / Especial' : 'Folga'}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })()}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5 gap-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            {showAllPending ? (
              <span>Todos os Agendamentos Pendentes (Outros Dias) - {displayedAppointments.length} item(s)</span>
            ) : (
              <span>Agendamentos do Dia ({formatDateBR(selectedDate)}) - {displayedAppointments.length} item(s)</span>
            )}
          </h3>

          <button
            onClick={() => setShowAllPending(!showAllPending)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs ${
              showAllPending
                ? 'bg-amber-500 text-slate-950 shadow-sm ring-2 ring-amber-400'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-amber-800" />
            {showAllPending ? 'Voltar para Agenda Diária' : `Ver Pendentes de Todos os Dias (${allPendingCount})`}
          </button>
        </div>

        {displayedAppointments.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">
              {showAllPending ? 'Nenhum agendamento pendente encontrado.' : 'Nenhum agendamento encontrado para esta data/filtro.'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {showAllPending ? 'Todos os horários estão confirmados ou concluídos!' : 'Clique em "Novo Agendamento Manual" para adicionar.'}
            </p>
          </div>
        ) : showAllPending ? (
          <div className="space-y-6">
            {(Object.entries(groupedPendingAppointments) as [string, Appointment[]][]).map(([dateStr, apts]) => (
              <div key={dateStr} className="space-y-3">
                <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-300 px-4 py-3 rounded-2xl text-amber-950 font-bold text-xs shadow-2xs">
                  <CalendarIcon className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="capitalize text-sm font-extrabold">{formatDateLongBR(dateStr)}</span>
                  <span className="ml-auto bg-amber-500 text-slate-950 px-2.5 py-1 rounded-xl text-xs font-bold shadow-2xs">
                    {apts.length} {apts.length === 1 ? 'pendente' : 'pendentes'}
                  </span>
                </div>

                <div className="space-y-3 pl-2 sm:pl-4 border-l-2 border-amber-300">
                  {apts.map((apt) => {
                    const srv = getService(apt.serviceId);
                    const pro = getPro(apt.professionalId);

                    return (
                      <div
                        key={apt.id}
                        className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-white shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div className="bg-slate-900 text-amber-400 font-bold text-xs px-3 py-2 rounded-xl flex flex-col items-center min-w-[64px] text-center shadow-sm">
                            <span>{apt.time}</span>
                            <span className="text-[10px] font-normal text-slate-300">{apt.durationMinutes}m</span>
                          </div>

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {editingNameAptId === apt.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={editingNameText}
                                    onChange={(e) => setEditingNameText(e.target.value)}
                                    className="px-2 py-0.5 border border-slate-300 rounded text-sm font-bold text-slate-900 focus:outline-none focus:border-amber-400 max-w-[150px]"
                                    autoFocus
                                    onBlur={() => handleSaveClientName(apt)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveClientName(apt);
                                      if (e.key === 'Escape') setEditingNameAptId(null);
                                    }}
                                  />
                                </div>
                              ) : (
                                <div className="flex items-center gap-1 group">
                                  <span className="font-bold text-slate-900 text-sm">{apt.clientName}</span>
                                  <button
                                    onClick={() => {
                                      setEditingNameAptId(apt.id);
                                      setEditingNameText(apt.clientName);
                                    }}
                                    title="Editar nome"
                                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-amber-600 transition-opacity"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                              <span className="text-xs text-slate-500">{apt.clientPhone}</span>
                            </div>
                            <p className="text-xs text-slate-700 font-medium mt-0.5 flex items-center gap-1">
                              <Scissors className="w-3.5 h-3.5 text-amber-500" />
                              {srv?.name || 'Serviço'} - <span className="font-bold text-slate-900">{formatCurrency(apt.price)}</span>
                            </p>
                            {pro && (
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Profissional: <span className="font-semibold text-slate-700">{pro.name}</span>
                              </p>
                            )}
                            {apt.notes && (
                              <p className="text-[11px] text-slate-400 italic mt-1">
                                Obs: "{apt.notes}"
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
                          <AppointmentStatusBadge status={apt.status} />

                          {apt.clientPhone && (
                            <button
                              type="button"
                              onClick={() => setWhatsappModalApt(apt)}
                              title="Enviar mensagem personalizada pelo WhatsApp"
                              className="text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-200 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                              <span>WhatsApp</span>
                            </button>
                          )}

                          {!isTerminalAppointmentStatus(apt.status) && (
                            <button
                              type="button"
                              onClick={() => handleOpenRescheduleModal(apt)}
                              title="Reagendar para outra data ou horário"
                              className="text-xs font-semibold bg-sky-50 text-sky-800 hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <CalendarDays className="w-3.5 h-3.5 text-sky-600" />
                              <span>Reagendar</span>
                            </button>
                          )}

                          {canConfirmAppointment(apt.status) && (
                            <button
                              onClick={() => handleConfirmAppointment(apt)}
                              disabled={decidingAptIds.has(apt.id)}
                              className="text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {decidingAptIds.has(apt.id) ? 'Aguarde...' : 'Confirmar'}
                            </button>
                          )}

                          {canRejectAppointment(apt.status) && (
                            <button
                              onClick={() => { setRejectApt(apt); setRejectReason(''); }}
                              disabled={decidingAptIds.has(apt.id)}
                              title="Recusar pedido e avisar o cliente no WhatsApp"
                              className="text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Recusar
                            </button>
                          )}

                          {(apt.status === 'scheduled' || apt.status === 'confirmed') && (
                            <button
                              onClick={() => { onUpdateAppointment({ ...apt, status: 'in_progress' }).catch(() => {}); }}
                              className="text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 transition-colors"
                            >
                              Iniciar Atendimento
                            </button>
                          )}

                          {!isTerminalAppointmentStatus(apt.status) && (
                            <button
                              onClick={() => {
                                setCheckoutApt(apt);
                                setSelectedProductsToAttach(apt.itemsPurchased || []);
                              }}
                              className="text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg transition-colors shadow-sm"
                            >
                              Concluir & Pagar
                            </button>
                          )}

                          {!isTerminalAppointmentStatus(apt.status) && apt.status !== 'pending' && (
                            <button
                              onClick={() => { onUpdateAppointment({ ...apt, status: 'cancelled' }).catch(() => {}); }}
                              title="Cancelar Agendamento"
                              className="text-xs text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg border border-transparent hover:border-rose-200"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {displayedAppointments.map((apt) => {
                const srv = getService(apt.serviceId);
                const pro = getPro(apt.professionalId);

                return (
                  <div
                    key={apt.id}
                    className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="bg-slate-900 text-amber-400 font-bold text-xs px-3 py-2 rounded-xl flex flex-col items-center min-w-[64px] text-center shadow-sm">
                        <span>{apt.time}</span>
                        <span className="text-[10px] font-normal text-slate-300">{apt.durationMinutes}m</span>
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {editingNameAptId === apt.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editingNameText}
                                onChange={(e) => setEditingNameText(e.target.value)}
                                className="px-2 py-0.5 border border-slate-300 rounded text-sm font-bold text-slate-900 focus:outline-none focus:border-amber-400 max-w-[150px]"
                                autoFocus
                                onBlur={() => handleSaveClientName(apt)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveClientName(apt);
                                  if (e.key === 'Escape') setEditingNameAptId(null);
                                }}
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 group">
                              <span className="font-bold text-slate-900 text-sm">{apt.clientName}</span>
                              <button
                                onClick={() => {
                                  setEditingNameAptId(apt.id);
                                  setEditingNameText(apt.clientName);
                                }}
                                title="Editar nome"
                                className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-amber-600 transition-opacity"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                          <span className="text-xs text-slate-500">{apt.clientPhone}</span>
                          {showAllPending && (
                            <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-300">
                              Data: {formatDateBR(apt.date)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 font-medium mt-0.5 flex items-center gap-1">
                          <Scissors className="w-3.5 h-3.5 text-amber-500" />
                          {srv?.name || 'Serviço'} - <span className="font-bold text-slate-900">{formatCurrency(apt.price)}</span>
                        </p>
                        {pro && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Profissional: <span className="font-semibold text-slate-700">{pro.name}</span>
                          </p>
                        )}
                        {apt.notes && (
                          <p className="text-[11px] text-slate-400 italic mt-1">
                            Obs: "{apt.notes}"
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
                      <AppointmentStatusBadge status={apt.status} />

                      {apt.clientPhone && (
                        <button
                          type="button"
                          onClick={() => setWhatsappModalApt(apt)}
                          title="Enviar mensagem personalizada pelo WhatsApp"
                          className="text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-200 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                          <span>WhatsApp</span>
                        </button>
                      )}

                      {!isTerminalAppointmentStatus(apt.status) && (
                        <button
                          type="button"
                          onClick={() => handleOpenRescheduleModal(apt)}
                          title="Reagendar para outra data ou horário"
                          className="text-xs font-semibold bg-sky-50 text-sky-800 hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarDays className="w-3.5 h-3.5 text-sky-600" />
                          <span>Reagendar</span>
                        </button>
                      )}

                      {/* Status Action Buttons */}
                      {canConfirmAppointment(apt.status) && (
                        <button
                          onClick={() => handleConfirmAppointment(apt)}
                          disabled={decidingAptIds.has(apt.id)}
                          className="text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {decidingAptIds.has(apt.id) ? 'Aguarde...' : 'Confirmar'}
                        </button>
                      )}

                      {canRejectAppointment(apt.status) && (
                        <button
                          onClick={() => { setRejectApt(apt); setRejectReason(''); }}
                          disabled={decidingAptIds.has(apt.id)}
                          title="Recusar pedido e avisar o cliente no WhatsApp"
                          className="text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Recusar
                        </button>
                      )}

                      {(apt.status === 'scheduled' || apt.status === 'confirmed') && (
                        <button
                          onClick={() => { onUpdateAppointment({ ...apt, status: 'in_progress' }).catch(() => {}); }}
                          className="text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 transition-colors"
                        >
                          Iniciar Atendimento
                        </button>
                      )}

                      {!isTerminalAppointmentStatus(apt.status) && (
                        <button
                          onClick={() => {
                            setCheckoutApt(apt);
                            setSelectedProductsToAttach(apt.itemsPurchased || []);
                          }}
                          className="text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg transition-colors shadow-sm"
                        >
                          Concluir & Pagar
                        </button>
                      )}

                      {!isTerminalAppointmentStatus(apt.status) && apt.status !== 'pending' && (
                        <button
                          onClick={() => { onUpdateAppointment({ ...apt, status: 'cancelled' }).catch(() => {}); }}
                          title="Cancelar Agendamento"
                          className="text-xs text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg border border-transparent hover:border-rose-200"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
            })}
          </div>
        )}
      </div>

      {/* NEW MANUAL APPOINTMENT MODAL */}
      {isNewModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-amber-500" />
                Novo Agendamento Manual
              </h3>
              <button
                onClick={() => setIsNewModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateManualAppointment} className="space-y-4 overflow-y-auto pr-1 flex-1 min-h-0">
              <div className="relative">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nome do Cliente *
                  </label>
                  {clients.length > 0 && (
                    <span className="text-[10px] text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/50">
                      {clients.length} cadastrados
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  required
                  value={newClientName}
                  onFocus={() => setShowClientDropdown(true)}
                  onChange={(e) => {
                    setNewClientName(e.target.value);
                    setShowClientDropdown(true);
                  }}
                  placeholder="Digite para buscar ou criar novo..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                />

                {/* CLIENT AUTOCOMPLETE DROPDOWN */}
                {showClientDropdown && autocompleteClients.length > 0 && (
                  <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-2xl shadow-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
                    <div className="p-2.5 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-amber-500" />
                        Selecione um Cliente ({autocompleteClients.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowClientDropdown(false)}
                        className="text-slate-400 hover:text-slate-600 text-xs px-1 font-bold"
                      >
                        ✕
                      </button>
                    </div>
                    {autocompleteClients.map((cli) => (
                      <button
                        key={cli.id}
                        type="button"
                        onClick={() => {
                          setNewClientName(cli.name);
                          if (cli.phone) setNewClientPhone(formatPhone(cli.phone));
                          setShowClientDropdown(false);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-amber-50/80 transition-colors flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900">{cli.name}</p>
                          <p className="text-[11px] text-slate-500">{cli.phone}</p>
                        </div>
                        {cli.totalVisits > 0 && (
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full shrink-0">
                            {cli.totalVisits} visitas
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telefone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(formatPhone(e.target.value))}
                  placeholder="Ex: (11) 98888-7777"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Profissional *
                  </label>
                  <select
                    value={newProId}
                    onChange={(e) => setNewProId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                  >
                    {professionals.filter((p) => p.active).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Serviço *
                  </label>
                  <select
                    value={newServiceId}
                    onChange={(e) => setNewServiceId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                  >
                    {services.filter((s) => s.active).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatCurrency(s.price)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Horário Disponível
                  </label>
                  <select
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                  >
                    {manualAvailableSlots.length === 0 ? (
                      <option value="">Sem horários livres nesta data</option>
                    ) : (
                      manualAvailableSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações
                </label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Instruções ou preferências do cliente..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              {manualMatchedHappyHour && (
                <div className="bg-amber-50 border border-amber-200 p-3 rounded-2xl flex items-start gap-2 animate-pulse">
                  <Clock className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-amber-950">Happy Hour Detectado!</p>
                    <p className="text-amber-800">
                      Desconto de{' '}
                      <span className="font-bold">
                        {manualMatchedHappyHour.discountType === 'percentage'
                          ? `${manualMatchedHappyHour.discountValue}%`
                          : formatCurrency(manualMatchedHappyHour.discountValue)}
                      </span>{' '}
                      será aplicado automaticamente para esta reserva ({manualMatchedHappyHour.title}).
                    </p>
                  </div>
                </div>
              )}

              {manualError && (
                <p className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl px-3 py-2">
                  {manualError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingManual || manualAvailableSlots.length === 0}
                  className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all"
                >
                  {isSavingManual ? 'Reservando...' : 'Confirmar Agendamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHECKOUT / COMPLETION MODAL */}
      {checkoutApt && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-xl w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Caixa & Conclusão de Atendimento
                </h3>
                <p className="text-xs text-slate-500">
                  Cliente: <span className="font-bold text-slate-900">{checkoutApt.clientName}</span>
                </p>
              </div>
              <button
                onClick={() => setCheckoutApt(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            {/* Service Item Summary */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-slate-800">
                <span>Serviço: {getService(checkoutApt.serviceId)?.name}</span>
                <div className="text-right">
                  {checkoutApt.originalPrice && checkoutApt.originalPrice !== checkoutApt.price && (
                    <span className="text-slate-400 line-through mr-1.5 text-[10px]">
                      {formatCurrency(checkoutApt.originalPrice)}
                    </span>
                  )}
                  <span className="font-bold text-slate-900">{formatCurrency(checkoutApt.price)}</span>
                </div>
              </div>
              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>Profissional: {getPro(checkoutApt.professionalId)?.name}</span>
                <span>Comissão estimada: {getPro(checkoutApt.professionalId)?.commissionRate}%</span>
              </div>
              {checkoutApt.promotionCode && (
                <div className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1 pt-1.5 border-t border-slate-200/60 mt-1">
                  <Tag className="w-3.5 h-3.5 text-emerald-500" />
                  Cupom Ativo: <span className="uppercase">{checkoutApt.promotionCode}</span>
                  {checkoutApt.discountAmount && (
                    <span className="font-normal text-slate-500 ml-1">
                      (-{formatCurrency(checkoutApt.discountAmount)})
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Loyalty Card display in Checkout Modal */}
            <div className="pt-1">
              <LoyaltyCard
                clientName={checkoutApt.clientName}
                clientPhone={checkoutApt.clientPhone}
                totalVisits={appointments.filter(
                  (apt) =>
                    apt.status === 'completed' &&
                    (apt.clientPhone || '').replace(/\D/g, '') === (checkoutApt.clientPhone || '').replace(/\D/g, '')
                ).length}
                loyaltyPromotion={promotions.find((p) => p.active && p.type === 'loyalty')}
                theme={isDark ? 'dark' : 'light'}
              />
              <p className="text-[10px] text-slate-500 mt-2 text-center">
                * O selo desta visita será adicionado automaticamente após clicar em "Confirmar Recebimento".
              </p>
            </div>

            {/* Loyalty Reward Application Prompt for Professionals */}
            {hasUnclaimedLoyaltyRewardForCheckout && loyaltyPromo && (
              <div className="bg-amber-50 border border-amber-300 p-3.5 rounded-2xl space-y-2 text-xs">
                <div className="flex items-start gap-2 text-amber-950">
                  <Gift className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-bounce" />
                  <div>
                    <p className="font-bold text-slate-900">🎉 Recompensa Disponível!</p>
                    <p className="text-slate-700 leading-tight">
                      Este cliente completou o cartão fidelidade de <strong>{loyaltyPromo.loyaltyTargetVisits}</strong> selos! Ele tem direito a: 
                      <strong className="block text-amber-900 mt-0.5">{loyaltyPromo.loyaltyRewardDescription || 'Desconto Especial'}</strong>
                    </p>
                  </div>
                </div>
                {checkoutApt.promotionCode?.startsWith('FIDELIDADE') ? (
                  <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 p-2 rounded-xl border border-emerald-200">
                    <Check className="w-3.5 h-3.5 text-emerald-600" /> Recompensa de Fidelidade aplicada a esta fatura!
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={applyLoyaltyRewardForCheckout}
                    className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-black py-2 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Gift className="w-4 h-4 text-slate-950" /> Aplicar Recompensa na Fatura
                  </button>
                )}
              </div>
            )}

            {/* Admin Coupon Apply Section */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-emerald-600" />
                Aplicar Cupom de Desconto:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={adminCouponInput}
                  onChange={(e) => setAdminCouponInput(e.target.value)}
                  placeholder="Código do cupom (ex: BEMVINDO15)"
                  className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-amber-500 uppercase"
                />
                <button
                  type="button"
                  onClick={() => applyAdminCoupon(adminCouponInput)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-1.5 rounded-xl transition-colors"
                >
                  Aplicar
                </button>
                {(checkoutApt.promotionCode || adminCouponInput) && (
                  <button
                    type="button"
                    onClick={() => {
                      applyAdminCoupon('');
                      setAdminCouponInput('');
                    }}
                    className="border border-rose-200 text-rose-500 hover:bg-rose-50 font-semibold text-xs px-2.5 py-1.5 rounded-xl"
                  >
                    Remover
                  </button>
                )}
              </div>
              {adminPromoError && (
                <p className="text-[10px] text-rose-600 font-medium">{adminPromoError}</p>
              )}
              {adminPromoMessage && (
                <p className="text-[10px] text-emerald-600 font-medium">{adminPromoMessage}</p>
              )}
            </div>

            {/* Add Products to Checkout Bill */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-amber-500" />
                Anexar Produtos do Estoque ao Pedido (Opcional):
              </label>

              <div className="flex gap-2">
                <select
                  value={productToSelectId}
                  onChange={(e) => setProductToSelectId(e.target.value)}
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                >
                  <option value="">Selecione um produto para adicionar...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} - {formatCurrency(p.sellingPrice)} (Estoque: {p.stock})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddProductToCheckout}
                  className="bg-slate-900 text-white font-bold text-xs px-3 py-2 rounded-xl flex items-center gap-1 hover:bg-slate-800"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar
                </button>
              </div>

              {/* List of Attached Products */}
              {selectedProductsToAttach.length > 0 && (
                <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                  {selectedProductsToAttach.map((item) => {
                    const prodObj = products.find((p) => p.id === item.productId);
                    return (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between text-xs font-medium text-slate-800 py-1"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {sanitizeProductImageUrl(prodObj?.imageUrl) ? (
                            <img
                              src={sanitizeProductImageUrl(prodObj.imageUrl)}
                              alt={item.productName}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded-md object-cover border border-slate-200 shrink-0 bg-slate-100"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-md bg-slate-200 flex items-center justify-center text-slate-500 font-bold text-[9px] shrink-0">
                              {item.productName.substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="truncate">
                            {item.quantity}x {item.productName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-slate-900">
                            {formatCurrency(item.quantity * item.unitPrice)}
                          </span>
                          <button
                            onClick={() => handleRemoveProductFromCheckout(item.productId)}
                            className="text-rose-500 hover:text-rose-700 p-0.5"
                            title="Remover"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-900">
                Forma de Pagamento:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'pix', label: 'PIX' },
                  { id: 'credit', label: 'Cartão Crédito' },
                  { id: 'debit', label: 'Cartão Débito' },
                  { id: 'cash', label: 'Dinheiro' }
                ].map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setCheckoutPaymentMethod(pm.id as PaymentMethod)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      checkoutPaymentMethod === pm.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Total Calculation */}
            {(() => {
              const productTotal = selectedProductsToAttach.reduce(
                (acc, curr) => acc + curr.quantity * curr.unitPrice,
                0
              );
              const grandTotal = checkoutApt.price + productTotal;

              return (
                <div className="space-y-3">
                  {checkoutPaymentMethod === 'pix' && (
                    <PixPaymentDisplay
                      amount={grandTotal}
                      salonName={salonConfig?.name || 'Salão de Beleza'}
                      pixKey={salonConfig?.pixKey}
                      clientName={checkoutApt.clientName}
                    />
                  )}

                  <div className="bg-amber-50 dark:bg-slate-900 text-slate-900 dark:text-white border border-amber-200/80 dark:border-transparent p-4 rounded-2xl flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">Total a Cobrar</span>
                      <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
                        {formatCurrency(grandTotal)}
                      </span>
                    </div>

                    <button
                      onClick={handleFinalizeCheckout}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg transition-all"
                    >
                      Confirmar Recebimento
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* REJECT PENDING REQUEST MODAL */}
      {rejectApt && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-500" />
                Recusar pedido
              </h3>
              <button
                type="button"
                onClick={() => setRejectApt(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Recusar o pedido de <span className="font-bold text-slate-900">{rejectApt.clientName}</span>{' '}
              ({getService(rejectApt.serviceId)?.name || 'Serviço'}, {formatDateBR(rejectApt.date)} às {rejectApt.time})?
              O horário volta a ficar livre na página pública
              {rejectApt.clientPhone
                ? ' e o cliente é avisado no WhatsApp.'
                : '. Sem telefone cadastrado, o cliente não recebe aviso no WhatsApp.'}
            </p>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Motivo (opcional, vai na mensagem ao cliente)
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                maxLength={300}
                placeholder="Ex.: nesse dia não teremos atendimento. Pode escolher outro horário?"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-rose-400"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRejectApt(null)}
                disabled={decidingAptIds.has(rejectApt.id)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleRejectAppointment}
                disabled={decidingAptIds.has(rejectApt.id)}
                className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {decidingAptIds.has(rejectApt.id) ? 'Recusando...' : 'Recusar e avisar cliente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Message Dispatch Modal */}
      {whatsappModalApt && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-4 sm:p-6 text-white space-y-4 shadow-2xl my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Enviar Mensagem WhatsApp</h3>
                  <p className="text-xs text-slate-400">Cliente: {whatsappModalApt.clientName} ({formatPhone(whatsappModalApt.clientPhone)})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappModalApt(null)}
                className="text-slate-400 hover:text-white text-base"
              >
                ✕
              </button>
            </div>

            {/* Select Message Type */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Selecione o Modelo da Mensagem:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {[
                  { id: 'confirmation', label: '✅ Confirmação' },
                  { id: 'reminder_24h', label: '⏰ Lembrete 24h' },
                  { id: 'reminder_1h', label: '⚡ Lembrete 1h' },
                  { id: 'rescheduled', label: '🔄 Reagendado' },
                  { id: 'cancelled', label: '❌ Cancelado' },
                  { id: 'rejected', label: '🚫 Pedido recusado' }
                ].map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setWhatsappMsgType(type.id as WhatsAppMessageType)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all text-center border ${
                      whatsappMsgType === type.id
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Message Preview */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-300">
                  Prévia da Mensagem:
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const msg = buildWhatsAppMessage({
                      appointment: whatsappModalApt,
                      service: getService(whatsappModalApt.serviceId),
                      professional: getPro(whatsappModalApt.professionalId),
                      salonConfig,
                      type: whatsappMsgType
                    });
                    navigator.clipboard.writeText(msg);
                    setCopiedMessage(true);
                    setTimeout(() => setCopiedMessage(false), 2000);
                  }}
                  className="text-xs text-amber-400 hover:text-amber-300 font-bold"
                >
                  {copiedMessage ? '✓ Copiado!' : 'Copiar Texto'}
                </button>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-xs text-slate-200 font-sans whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto select-all">
                {buildWhatsAppMessage({
                  appointment: whatsappModalApt,
                  service: getService(whatsappModalApt.serviceId),
                  professional: getPro(whatsappModalApt.professionalId),
                  salonConfig,
                  type: whatsappMsgType
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setWhatsappModalApt(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800"
              >
                Fechar
              </button>
              <a
                href={getWhatsAppWebUrl(
                  whatsappModalApt.clientPhone || '',
                  buildWhatsAppMessage({
                    appointment: whatsappModalApt,
                    service: getService(whatsappModalApt.serviceId),
                    professional: getPro(whatsappModalApt.professionalId),
                    salonConfig,
                    type: whatsappMsgType
                  })
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWhatsappModalApt(null)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar no WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

      {/* RESCHEDULE APPOINTMENT MODAL */}
      {rescheduleApt && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-sky-600" />
                Reagendar Horário Marcado
              </h3>
              <button
                onClick={() => setRescheduleApt(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {/* Current details card */}
            <div className="bg-sky-50/70 p-3.5 rounded-2xl border border-sky-200 text-xs text-sky-950 space-y-1">
              <p className="font-bold text-sm text-sky-950">
                Cliente: {rescheduleApt.clientName} ({rescheduleApt.clientPhone || 'Sem telefone'})
              </p>
              <p className="text-sky-800">
                Serviço: <span className="font-semibold">{getService(rescheduleApt.serviceId)?.name || 'Serviço'}</span> | Profissional atual: <span className="font-semibold">{getPro(rescheduleApt.professionalId)?.name || 'Profissional'}</span>
              </p>
              <p className="text-sky-700 text-[11px] pt-0.5">
                Horário anterior: <strong>{formatDateBR(rescheduleApt.date)} às {rescheduleApt.time}</strong>
              </p>
            </div>

            <form onSubmit={handleConfirmReschedule} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nova Data *
                  </label>
                  <input
                    type="date"
                    required
                    min={TODAY_STR}
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Novo Profissional
                  </label>
                  <select
                    value={rescheduleProId}
                    onChange={(e) => setRescheduleProId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-sky-500"
                  >
                    {professionals.filter((p) => p.active).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Novo Horário Disponível *
                </label>
                {rescheduleAvailableSlots.length > 0 ? (
                  <select
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-sky-500"
                  >
                    {rescheduleAvailableSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-1.5">
                    <input
                      type="time"
                      required
                      value={rescheduleTime}
                      onChange={(e) => setRescheduleTime(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-sky-500"
                    />
                    <p className="text-[10px] text-amber-600">
                      ⚠️ Digite manualmente o horário desejado.
                    </p>
                  </div>
                )}
              </div>

              <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-emerald-950">Enviar mensagem no WhatsApp</p>
                    <p className="text-[10px] text-emerald-800">Abre a mensagem de reagendamento para o cliente após salvar.</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={notifyAfterReschedule}
                  onChange={(e) => setNotifyAfterReschedule(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
              </div>

              {rescheduleError && (
                <p className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl px-3 py-2">
                  {rescheduleError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleApt(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingReschedule}
                  className="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4" />
                  {isSavingReschedule ? 'Reservando...' : 'Salvar Reagendamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
