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
  ShieldCheck
} from 'lucide-react';
import {
  SalonConfig,
  Professional,
  Service,
  Appointment,
  ServiceCategory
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

interface PublicBookingProps {
  salonConfig: SalonConfig;
  professionals: Professional[];
  services: Service[];
  existingAppointments: Appointment[];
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
  const [selectedDate, setSelectedDate] = useState<string>(TODAY_STR);
  const [selectedTime, setSelectedTime] = useState<string>('');

  // Client Info State
  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('');
  const [clientEmail, setClientEmail] = useState<string>('');
  const [clientNotes, setClientNotes] = useState<string>('');

  // Confirmation modal data
  const [createdApt, setCreatedApt] = useState<Appointment | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  // PWA & MyAppointments State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);
  const [showMyAppointmentsModal, setShowMyAppointmentsModal] = useState<boolean>(false);
  const [searchPhone, setSearchPhone] = useState<string>(() => localStorage.getItem('marcat_client_phone') || '');

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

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

  // Filter services by category (and optionally pre-selected professional)
  const filteredServices = useMemo(() => {
    return services.filter((srv) => {
      if (!srv.active) return false;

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
  }, [services, selectedCategory, preSelectedProId]);

  // Selected Service & Pro objects
  const currentService = services.find((s) => s.id === selectedServiceId);
  const currentPro = professionals.find((p) => p.id === selectedProId);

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

  // Handle final submission
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName || !clientPhone || !currentService || !selectedDate || !selectedTime) {
      alert('Por favor, preencha todos os campos obrigatórios.');
      return;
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
      clientName,
      clientPhone,
      clientEmail,
      serviceId: currentService.id,
      professionalId: finalProId,
      date: selectedDate,
      time: selectedTime,
      durationMinutes: currentService.durationMinutes,
      price: currentService.price,
      status: 'scheduled',
      notes: clientNotes,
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
    const gCalUrl = generateGoogleCalendarUrl({
      title: `${currentService.name} - ${salonConfig?.name || 'Salão'}`,
      description: `Agendamento de ${currentService.name} com ${proName}.\nCliente: ${createdApt.clientName}`,
      location: salonConfig?.address || salonConfig?.name || '',
      date: createdApt.date,
      time: createdApt.time,
      durationMinutes: createdApt.durationMinutes || currentService.durationMinutes || 60
    });

    const msg = `Olá! Acabei de agendar um horário no ${salonConfig?.name || 'Salão'}:
- *Serviço:* ${currentService.name} (${formatCurrency(currentService.price)})
- *Profissional:* ${proName}
- *Data:* ${formatDateBR(createdApt.date)} às ${createdApt.time}
- *Cliente:* ${createdApt.clientName} (${createdApt.clientPhone})

📅 *Salvar na Agenda:* ${gCalUrl}

Por favor, confirmem o meu agendamento! Obrigado.`;

    const encoded = encodeURIComponent(msg);
    const rawPhone = salonConfig?.whatsapp || salonConfig?.phone || '';
    const formattedPhone = formatWhatsAppNumber(rawPhone);
    return `https://wa.me/${formattedPhone}?text=${encoded}`;
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 py-6 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-3xl mx-auto space-y-6">
        {onBackToAdmin && (
          <div className="flex items-center justify-between bg-slate-800/60 px-4 py-2 rounded-2xl border border-slate-700/60 text-xs text-slate-400">
            <span className="flex items-center gap-1.5 text-amber-300 font-medium">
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
        <div className="bg-slate-800/90 rounded-3xl p-6 border border-slate-700/80 shadow-2xl relative overflow-hidden">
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
              <span className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-300 text-xs px-3 py-1 rounded-full border border-amber-500/30 font-semibold mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                Agendamento Online via Marcaí
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {salonConfig?.name || 'Salão de Beleza'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {salonConfig?.slogan}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 mt-3 text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  {salonConfig?.address || 'Endereço não informado'}
                </span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-amber-400" />
                  {salonConfig.phone}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions for Clients: Meus Agendamentos & Install PWA */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => setShowMyAppointmentsModal(true)}
            className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-750 text-amber-300 p-3.5 rounded-2xl border border-amber-500/30 font-bold text-xs shadow-xl transition-all"
          >
            <Calendar className="w-4 h-4 text-amber-400" />
            Ver Meus Agendamentos
          </button>
          <button
            onClick={handleInstallClick}
            className="flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:brightness-110 text-slate-950 p-3.5 rounded-2xl font-bold text-xs shadow-xl transition-all"
          >
            <Download className="w-4 h-4" />
            Instalar App do Salão (PWA)
          </button>
        </div>

        {/* Progress Step Bar */}
        {step < 5 && (
          <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700/60">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400 mb-2">
              <span className={step >= 1 ? 'text-amber-400' : ''}>1. Serviço</span>
              <span className={step >= 2 ? 'text-amber-400' : ''}>2. Profissional</span>
              <span className={step >= 3 ? 'text-amber-400' : ''}>3. Data e Hora</span>
              <span className={step >= 4 ? 'text-amber-400' : ''}>4. Seus Dados</span>
            </div>
            <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-amber-500 to-amber-300 h-full transition-all duration-300"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* STEP 1: SELECT SERVICE */}
        {step === 1 && (
          <div className="bg-slate-800/90 rounded-3xl p-6 border border-slate-700 shadow-xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Scissors className="w-5 h-5 text-amber-400" />
                  Escolha o Serviço
                </h2>
                {preSelectedProId && currentPro ? (
                  <p className="text-xs text-slate-400 mt-1">
                    Profissional pré-selecionado:{' '}
                    <span className="text-amber-300 font-semibold">
                      {currentPro.name}
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">
                    Selecione o serviço desejado para o agendamento
                  </p>
                )}
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedCategory('todos')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === 'todos'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Todos os Serviços
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('cabelo')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === 'cabelo'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cabelo
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('barba')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === 'barba'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Barba
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('unhas')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === 'unhas'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Unhas / Manicure
              </button>
            </div>

            {/* Services List */}
            <div className="space-y-3">
              {filteredServices.length === 0 ? (
                <div className="text-center py-8 bg-slate-800 rounded-2xl border border-slate-700">
                  <p className="text-sm text-slate-400">
                    Nenhum serviço encontrado para este filtro.
                  </p>
                </div>
              ) : (
                filteredServices.map((srv) => (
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
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-4 ${
                      selectedServiceId === srv.id
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-slate-700 bg-slate-800/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="space-y-1">
                      <h3 className="font-bold text-white text-sm">{srv.name}</h3>
                      <p className="text-xs text-slate-300">{srv.description}</p>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="w-3 h-3 text-amber-400" />
                        Duração est.: {srv.durationMinutes} min
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-lg font-extrabold text-amber-400 block">
                        {formatCurrency(srv.price)}
                      </span>
                      <button className="mt-2 bg-amber-500 text-slate-950 font-bold text-xs px-3 py-1 rounded-lg">
                        Selecionar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* STEP 2: SELECT PROFESSIONAL */}
        {step === 2 && (
          <div className="bg-slate-800/90 rounded-3xl p-6 border border-slate-700 shadow-xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-amber-400" />
                  Escolha o Profissional
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Serviço selecionado:{' '}
                  <span className="text-amber-300 font-semibold">
                    {currentService?.name}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 bg-slate-700/50 px-3 py-1.5 rounded-xl border border-slate-600 font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Trocar Serviço
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Option: Any Available Professional */}
              <div
                onClick={() => {
                  setSelectedProId('any');
                  setStep(3);
                }}
                className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center gap-4 ${
                  selectedProId === 'any'
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-700 bg-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="w-14 h-14 rounded-full bg-slate-700 flex items-center justify-center text-amber-400 font-bold shrink-0">
                  <Scissors className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Qualquer Profissional</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    O horário mais próximo disponível para você
                  </p>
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
                  className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center gap-4 ${
                    selectedProId === pro.id
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-700 bg-slate-800 hover:border-slate-600'
                  }`}
                >
                  {pro.avatar ? (
                    <img
                      src={pro.avatar}
                      alt={pro.name}
                      className="w-14 h-14 rounded-full object-cover border-2 border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-amber-500/20 text-amber-300 font-bold text-lg flex items-center justify-center border-2 border-slate-700 shrink-0">
                      {pro.name?.charAt(0) || 'P'}
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-white text-sm">{pro.name}</h3>
                    <span className="text-[11px] text-amber-400 font-medium block">
                      {pro.role}
                    </span>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                      {pro.bio}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 3: SELECT DATE & TIME */}
        {step === 3 && (
          <div className="bg-slate-800/90 rounded-3xl p-6 border border-slate-700 shadow-xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-amber-400" />
                  Escolha Data e Horário
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Serviço:{' '}
                  <span className="text-amber-300 font-semibold">
                    {currentService?.name}
                  </span>{' '}
                  ({currentService?.durationMinutes} min) • Profissional:{' '}
                  <span className="text-amber-300 font-semibold">
                    {selectedProId === 'any' ? 'Qualquer Disponível' : currentPro?.name}
                  </span>
                </p>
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
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 bg-slate-700/50 px-3 py-1.5 rounded-xl border border-slate-600 font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {preSelectedProId ? 'Trocar Serviço' : 'Trocar Profissional'}
              </button>
            </div>

            {/* Date Picker Input */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                Selecione o Dia de Atendimento:
              </label>
              <input
                type="date"
                value={selectedDate}
                min={TODAY_STR}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedTime('');
                }}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-amber-400 text-sm"
              />
            </div>

            {/* Available Time Slot Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-400" />
                  Horários Livres em {formatDateBR(selectedDate)}:
                </span>
                <span className="text-[11px] text-slate-400">
                  {availableSlots.length} horários disponíveis
                </span>
              </div>

              {availableSlots.length === 0 ? (
                <div className="p-6 bg-slate-900/60 rounded-2xl border border-slate-700 text-center">
                  <Info className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-300">
                    Sem horários livres para esta data.
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Por favor, escolha outro dia ou tente outro profissional.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {availableSlots.map((slot) => (
                    <button
                      key={slot}
                      onClick={() => setSelectedTime(slot)}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all border ${
                        selectedTime === slot
                          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md scale-105'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Advance Button */}
            {selectedTime && (
              <div className="pt-2">
                <button
                  onClick={() => setStep(4)}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-bold py-3.5 rounded-2xl shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-2 text-sm"
                >
                  Continuar com {selectedTime}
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
            className="bg-slate-800/90 rounded-3xl p-6 border border-slate-700 shadow-xl space-y-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-amber-400" />
                  Seus Dados para Agendamento
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Finalize seu agendamento informando seu nome e contato
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 bg-slate-700/50 px-3 py-1.5 rounded-xl border border-slate-600"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Trocar Horário
              </button>
            </div>

            {/* Booking Summary Card */}
            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-700 space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Serviço:</span>
                <span className="font-bold text-white">{currentService?.name}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Profissional:</span>
                <span className="font-bold text-amber-300">
                  {targetProForSlots?.name || 'Salão'}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-400">Data e Hora:</span>
                <span className="font-bold text-white">
                  {formatDateBR(selectedDate)} às {selectedTime}
                </span>
              </div>
              <div className="flex justify-between text-slate-300 pt-2 border-t border-slate-800 font-bold text-sm">
                <span className="text-slate-300">Valor Total:</span>
                <span className="text-amber-400">{formatCurrency(currentService?.price || 0)}</span>
              </div>
            </div>

            {/* Form Inputs */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Seu Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Telefone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={clientPhone}
                  onChange={(e) => setClientPhone(formatPhone(e.target.value))}
                  placeholder="Ex: (11) 99999-8888"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  E-mail (opcional)
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="joao@email.com"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Observações ou preferências
                </label>
                <textarea
                  rows={2}
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  placeholder="Alguma observação especial para o seu atendimento..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400 resize-none"
                />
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
          <div className="bg-slate-800/90 rounded-3xl p-8 border border-emerald-500/50 shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/40">
              <CheckCircle className="w-10 h-10" />
            </div>

            <div>
              <span className="bg-emerald-500/20 text-emerald-300 text-xs px-3 py-1 rounded-full border border-emerald-500/30 font-semibold">
                Agendamento Concluído!
              </span>
              <h2 className="text-2xl font-bold text-white mt-3">
                Obrigado, {createdApt.clientName}!
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Seu horário está reservado e aguardando você no salão.
              </p>
            </div>

            {/* Summary Box */}
            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-700 text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Serviço:</span>
                <span className="font-bold text-white">{currentService?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Profissional:</span>
                <span className="font-bold text-amber-300">
                  {targetProForSlots?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Data e Horário:</span>
                <span className="font-bold text-white">
                  {formatDateBR(createdApt.date)} às {createdApt.time}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Valor Estimado:</span>
                <span className="font-bold text-emerald-400">{formatCurrency(createdApt.price)}</span>
              </div>
            </div>

            {/* Security & Reminders Info Box */}
            <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-2xl p-4 text-left space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Agendamento Salvo com Sucesso!</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Seu horário está garantido em nosso sistema. Para sua maior tranquilidade e segurança, programamos lembretes automáticos do seu compromisso para <strong>24 horas</strong> e <strong>1 hora</strong> antes do atendimento.
              </p>
              <div className="flex items-center gap-2 pt-1 text-[11px] text-amber-300 font-semibold">
                <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-bounce" />
                <span>Lembretes pré-configurados: 24h e 1h antes do horário</span>
              </div>
            </div>

            {/* QR Code section */}
            {qrCodeDataUrl && (
              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-700 inline-block">
                <p className="text-xs font-semibold text-slate-300 mb-2 flex items-center justify-center gap-1">
                  <QrCode className="w-4 h-4 text-amber-400" />
                  QR Code do Agendamento
                </p>
                <img
                  src={qrCodeDataUrl}
                  alt="QR Code"
                  className="w-40 h-40 mx-auto rounded-lg border border-slate-700"
                />
              </div>
            )}

            {/* Calendar Buttons */}
            {createdApt && currentService && (
              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-700 space-y-2.5 text-left">
                <div>
                  <p className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-400" />
                    Salvar na sua agenda pessoal:
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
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
                    className="bg-slate-700 hover:bg-slate-600 text-slate-100 font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <Download className="w-4 h-4 text-amber-400" />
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
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-bold text-white">Meus Agendamentos</h3>
              </div>
              <button
                onClick={() => setShowMyAppointmentsModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-xl bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Digite o número do seu celular para consultar todos os seus agendamentos neste salão.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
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
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400"
                />
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              {searchPhone.replace(/\D/g, '').length < 4 ? (
                <div className="text-center py-8 text-slate-500 text-xs">
                  Digite seu número de telefone para buscar os agendamentos.
                </div>
              ) : myAppointments.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs bg-slate-800/50 rounded-2xl border border-slate-800">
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
                      className="bg-slate-800 p-4 rounded-2xl border border-slate-700 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-sm">{srv?.name || 'Serviço'}</span>
                        <AppointmentStatusBadge status={apt.status} />
                      </div>

                      <div className="text-slate-300 space-y-1">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-amber-400" />
                          Data: <strong className="text-white">{formatDateBR(apt.date)}</strong> às <strong className="text-white">{apt.time}</strong>
                        </p>
                        {pro && (
                          <p className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-amber-400" />
                            Profissional: <strong className="text-white">{pro.name}</strong>
                          </p>
                        )}
                        <p className="flex items-center gap-1.5">
                          <span className="text-emerald-400 font-bold">{formatCurrency(apt.price)}</span>
                        </p>
                      </div>

                      {canCancel && onUpdateAppointment && (
                        <div className="pt-2 flex justify-end">
                          <button
                            onClick={() => {
                              if (confirm('Deseja realmente cancelar este agendamento?')) {
                                onUpdateAppointment({ ...apt, status: 'cancelled' });
                              }
                            }}
                            className="bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 px-3 py-1.5 rounded-xl font-semibold transition-colors flex items-center gap-1"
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
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 py-3 rounded-xl font-bold transition-all"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSTALL PWA MODAL */}
      {showInstallModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-bold text-white">Instalar Aplicativo</h3>
              </div>
              <button
                onClick={() => setShowInstallModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-xl bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Tenha o agendamento do <strong className="text-white">{salonConfig?.name || 'Salão'}</strong> na palma da sua mão com acesso rápido na tela inicial do seu celular ou computador!
            </p>

            <div className="bg-slate-800 p-4 rounded-2xl border border-slate-700 space-y-3 text-xs text-slate-300">
              <p className="font-bold text-amber-300">Como instalar:</p>
              <ul className="space-y-2 list-disc pl-4">
                <li>
                  <strong>No Android / Chrome:</strong> Toque no menu do navegador (três pontos no canto superior direito) e selecione <strong className="text-white">"Adicionar à tela inicial"</strong> ou <strong className="text-white">"Instalar aplicativo"</strong>.
                </li>
                <li>
                  <strong>No iPhone / iPad (Safari):</strong> Toque no ícone de <strong className="text-white">Compartilhar</strong> (quadrado com seta para cima) na barra inferior e selecione <strong className="text-white">"Adicionar à Tela de Início"</strong>.
                </li>
                <li>
                  <strong>No Computador:</strong> Clique no ícone de instalação na barra de endereços do navegador (Chrome/Edge).
                </li>
              </ul>
            </div>

            <button
              onClick={() => setShowInstallModal(false)}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 py-3 rounded-xl font-bold transition-all text-xs"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
