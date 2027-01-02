import React, { useState, useMemo } from 'react';
import {
  Lock,
  Mail,
  User,
  Phone,
  Scissors,
  Calendar,
  Clock,
  TrendingUp,
  Check,
  CheckCircle,
  PlusCircle,
  LogOut,
  DollarSign,
  Award,
  ChevronRight,
  Sparkles,
  Settings,
  AlertCircle,
  Briefcase,
  UserCheck,
  Save,
  MessageCircle
} from 'lucide-react';
import { Professional, Service, Appointment, PaymentMethod, PurchasedProductItem, DailySchedule, SalonConfig, TimeOffPeriod, DateScheduleOverride, CustomHoliday } from '../types';
import { formatCurrency, formatDateBR, formatDateLongBR, TODAY_STR, formatWhatsAppNumber, timeToMinutes } from '../utils/storage';
import { formatPhone } from '../utils/phoneMask';
import { sendWhatsAppNotification } from '../utils/whatsappUtils';
import { isTerminalAppointmentStatus } from '../utils/appointmentStatus';
import { WorkScheduleSelector } from './WorkScheduleSelector';
import { RoleSelector } from './RoleSelector';
import { ImageUploadInput } from './ImageUploadInput';
import { PixPaymentDisplay } from './PixPaymentDisplay';
import { auth } from '../lib/firebase';

interface ProfessionalPanelProps {
  professionals: Professional[];
  services: Service[];
  appointments: Appointment[];
  salonConfig?: SalonConfig;
  onAddProfessional?: (pro: Professional) => void;
  onUpdateProfessional?: (pro: Professional) => void;
  onUpdateService?: (srv: Service) => void;
  onCheckoutAppointment?: (
    appointment: Appointment,
    paymentMethod: PaymentMethod,
    itemsPurchased: PurchasedProductItem[]
  ) => Promise<void>;
  onUpdateAppointment?: (updatedApt: Appointment) => Promise<void>;
  isTeamMember?: boolean;
  teamMemberProId?: string | null;
}

export const ProfessionalPanel: React.FC<ProfessionalPanelProps> = ({
  professionals = [],
  services = [],
  appointments = [],
  salonConfig,
  onAddProfessional,
  onUpdateProfessional,
  onUpdateService,
  onCheckoutAppointment,
  onUpdateAppointment,
  isTeamMember = false,
  teamMemberProId = null
}) => {
  // Session State
  const [activeTab, setActiveTab] = useState<'agenda' | 'services' | 'commissions' | 'profile'>('agenda');
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [sessionProId, setSessionProId] = useState<string | null>(() => {
    if (localStorage.getItem('marcat_is_team_member') === 'true') {
      return localStorage.getItem('marcat_team_member_pro_id');
    }
    // Attempt to recover session from LocalStorage or default to first professional for instant access
    const saved = localStorage.getItem('beauty_salon_pro_session_id');
    if (saved) return saved;
    return professionals.length > 0 ? professionals[0].id : null;
  });

  // Se for membro da equipe logado via Firebase, forçamos o sessionProId
  React.useEffect(() => {
    if (isTeamMember && teamMemberProId) {
      setSessionProId(teamMemberProId);
      localStorage.setItem('beauty_salon_pro_session_id', teamMemberProId);
    }
  }, [isTeamMember, teamMemberProId]);

  // Ensure sessionProId defaults to first professional if available and none selected
  React.useEffect(() => {
    if (!sessionProId && professionals.length > 0) {
      const firstId = professionals[0].id;
      setSessionProId(firstId);
      localStorage.setItem('beauty_salon_pro_session_id', firstId);
    }
  }, [professionals, sessionProId]);

  // Login Form State
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');

  // Register Form State
  const [regName, setRegName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regRole, setRegRole] = useState<string[]>([]);
  const [regPassword, setRegPassword] = useState<string>('');
  const [regBio, setRegBio] = useState<string>('');
  const [regWorkStart, setRegWorkStart] = useState<string>('08:00');
  const [regWorkEnd, setRegWorkEnd] = useState<string>('18:00');
  const [regError, setRegError] = useState<string>('');

  // Active dates state for filtering agenda
  const [selectedDate, setSelectedDate] = useState<string>(TODAY_STR);
  const [showAllPending, setShowAllPending] = useState<boolean>(false);

  // Active Professional Object
  const currentPro = useMemo(() => {
    if (!sessionProId) return null;
    return professionals.find((p) => p.id === sessionProId && p.active) || null;
  }, [sessionProId, professionals]);

  // Handle Login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    if (!loginEmail || !loginPassword) {
      setLoginError('Por favor, preencha todos os campos.');
      return;
    }

    // Find professional by email
    const pro = professionals.find(
      (p) => p.email.toLowerCase() === loginEmail.toLowerCase().trim()
    );

    if (!pro) {
      setLoginError('Profissional não encontrado com este e-mail.');
      return;
    }

    if (!pro.active) {
      setLoginError('Este perfil profissional está desativado pelo administrador.');
      return;
    }

    // If professional has a password, verify it. For mock ones, standard password is '123456'
    const correctPassword = pro.password || '123456';
    if (loginPassword !== correctPassword) {
      setLoginError('Senha incorreta. (Para contas de teste, use a senha 123456)');
      return;
    }

    // Success
    setSessionProId(pro.id);
    localStorage.setItem('beauty_salon_pro_session_id', pro.id);
    setLoginEmail('');
    setLoginPassword('');
  };

  // Handle Registration
  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (!regName || !regEmail || !regPhone || regRole.length === 0 || !regPassword) {
      setRegError('Por favor, preencha todos os campos obrigatórios e escolha ao menos uma função.');
      return;
    }

    // Check if email already exists
    const emailExists = professionals.some(
      (p) => p.email.toLowerCase() === regEmail.toLowerCase().trim()
    );
    if (emailExists) {
      setRegError('Este e-mail já está cadastrado por outro profissional.');
      return;
    }

    // Create new professional
    const newPro: Professional = {
      id: 'pro-' + Date.now(),
      name: regName,
      role: regRole.join(', '),
      roles: regRole,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
      email: regEmail.trim(),
      phone: regPhone,
      bio: regBio,
      commissionRate: 50, // Default 50% commission
      workingDays: [1, 2, 3, 4, 5, 6], // Monday to Saturday
      workStart: regWorkStart,
      workEnd: regWorkEnd,
      breakStart: '12:00',
      breakEnd: '13:00',
      serviceIds: [], // Start with no services selected
      active: true,
      password: regPassword
    };

    onAddProfessional?.(newPro);
    setSessionProId(newPro.id);
    localStorage.setItem('beauty_salon_pro_session_id', newPro.id);

    // Reset fields
    setRegName('');
    setRegEmail('');
    setRegPhone('');
    setRegRole([]);
    setRegPassword('');
    setRegBio('');
  };

  // Logout
  const handleLogout = () => {
    if (activeTab === 'profile' && isProfileDirty) {
      let confirmLeave = true;
      try {
        confirmLeave = window.confirm(
          'Você possui alterações não salvas no seu perfil. Deseja sair sem salvar?'
        );
      } catch (e) {
        confirmLeave = true;
      }
      if (!confirmLeave) return;
    }
    if (isTeamMember) {
      auth.signOut();
    } else {
      setSessionProId(null);
      localStorage.removeItem('beauty_salon_pro_session_id');
    }
  };

  // Toggle service performance
  const handleToggleService = (srv: Service) => {
    if (!currentPro) return;

    let updatedProIds = [...srv.professionalIds];
    if (updatedProIds.includes(currentPro.id)) {
      updatedProIds = updatedProIds.filter((id) => id !== currentPro.id);
    } else {
      updatedProIds.push(currentPro.id);
    }

    onUpdateService?.({
      ...srv,
      professionalIds: updatedProIds
    });
  };

  // Filter professional appointments
  const proAppointments = useMemo(() => {
    if (!currentPro) return [];
    return appointments.filter((apt) => apt.professionalId === currentPro.id);
  }, [currentPro, appointments]);

  const filteredAppointments = useMemo(() => {
    return proAppointments.filter((apt) => apt.date === selectedDate);
  }, [proAppointments, selectedDate]);

  const allPendingCount = useMemo(() => {
    return proAppointments.filter((apt) => apt.status === 'scheduled').length;
  }, [proAppointments]);

  const displayedAppointments = useMemo(() => {
    if (showAllPending) {
      return [...proAppointments]
        .filter((apt) => apt.status === 'scheduled')
        .sort((a, b) => {
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          return timeToMinutes(a.time) - timeToMinutes(b.time);
        });
    }
    return [...filteredAppointments].sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [showAllPending, proAppointments, filteredAppointments]);

  const groupedPendingAppointments = useMemo(() => {
    if (!showAllPending) return {};
    const groups: Record<string, Appointment[]> = {};
    displayedAppointments.forEach((apt) => {
      if (!groups[apt.date]) {
        groups[apt.date] = [];
      }
      groups[apt.date].push(apt);
    });
    return groups;
  }, [showAllPending, displayedAppointments]);

  // Earnings calculations
  const commissionsStats = useMemo(() => {
    if (!currentPro) return { totalServices: 0, totalRevenue: 0, totalCommissions: 0 };

    // We calculate commissions for ALL completed appointments of this professional
    const completed = proAppointments.filter((apt) => apt.status === 'completed');
    const totalRevenue = completed.reduce((sum, apt) => sum + apt.price, 0);
    const totalCommissions = completed.reduce((sum, apt) => {
      // If we already saved commissionAmount in appointment, use it, otherwise calculate using rate
      return sum + (apt.commissionAmount !== undefined ? apt.commissionAmount : (apt.price * currentPro.commissionRate) / 100);
    }, 0);

    return {
      totalServices: completed.length,
      totalRevenue,
      totalCommissions
    };
  }, [currentPro, proAppointments]);

  // Appointment Actions
  const handleStatusChange = async (apt: Appointment, newStatus: typeof apt.status) => {
    const updated = { ...apt, status: newStatus };
    try {
      // Trava de horário: confirmar duplicado recusa aqui e o
      // WhatsApp de confirmado não sai.
      await onUpdateAppointment?.(updated);
    } catch {
      return; // aviso já mostrado pelo App
    }

    if (newStatus === 'confirmed') {
      const serviceObj = services.find(s => s.id === apt.serviceId);
      const res = await sendWhatsAppNotification({
        appointment: updated,
        service: serviceObj,
        professional: currentPro || undefined,
        salonConfig,
        type: 'confirmation'
      });

      if (res.apiSent) {
        alert(`Agendamento confirmado e mensagem enviada para ${apt.clientName}!`);
      } else if (res.url) {
        window.open(res.url, '_blank');
      }
    }
  };

  const [checkoutApt, setCheckoutApt] = useState<Appointment | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');

  const handleConfirmCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutApt) return;

    onCheckoutAppointment?.(checkoutApt, paymentMethod, []);
    setCheckoutApt(null);
  };

  // Profile Edit State
  const [profileName, setProfileName] = useState<string>(currentPro?.name || '');
  const [profileRoles, setProfileRoles] = useState<string[]>(currentPro?.roles || (currentPro?.role ? currentPro.role.split(',').map((s) => s.trim()).filter(Boolean) : []));
  const [profileAvatar, setProfileAvatar] = useState<string>(currentPro?.avatar || '');
  const [profilePhone, setProfilePhone] = useState<string>(currentPro?.phone || '');
  const [profileBio, setProfileBio] = useState<string>(currentPro?.bio || '');
  const [profileWorkingDays, setProfileWorkingDays] = useState<number[]>(currentPro?.workingDays || [1, 2, 3, 4, 5, 6]);
  const [profileWorkStart, setProfileWorkStart] = useState<string>(currentPro?.workStart || '08:00');
  const [profileWorkEnd, setProfileWorkEnd] = useState<string>(currentPro?.workEnd || '18:00');
  const [profileBreakStart, setProfileBreakStart] = useState<string>(currentPro?.breakStart || '12:00');
  const [profileBreakEnd, setProfileBreakEnd] = useState<string>(currentPro?.breakEnd || '13:00');
  const [profileHasBreak, setProfileHasBreak] = useState<boolean>(Boolean(currentPro?.breakStart));
  const [profileDailySchedules, setProfileDailySchedules] = useState<Record<number, DailySchedule>>(currentPro?.dailySchedules || {});
  const [profileDateOverrides, setProfileDateOverrides] = useState<Record<string, DateScheduleOverride>>(currentPro?.dateOverrides || {});
  const [profileTimeOffPeriods, setProfileTimeOffPeriods] = useState<TimeOffPeriod[]>(currentPro?.timeOffPeriods || []);
  const [profileHolidayRules, setProfileHolidayRules] = useState<Record<string, boolean>>(currentPro?.holidayRules || {});
  const [profileCustomHolidays, setProfileCustomHolidays] = useState<CustomHoliday[]>(currentPro?.customHolidays || []);
  const [profilePassword, setProfilePassword] = useState<string>(currentPro?.password || '');
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string>('');

  const isProfileDirty = Boolean(
    currentPro && (
      profileName !== currentPro.name ||
      JSON.stringify(profileRoles) !== JSON.stringify(currentPro.roles || (currentPro.role ? [currentPro.role] : [])) ||
      profileAvatar !== (currentPro.avatar || '') ||
      profilePhone !== currentPro.phone ||
      profileBio !== currentPro.bio ||
      profilePassword !== (currentPro.password || '123456') ||
      profileWorkStart !== (currentPro.workStart || '08:00') ||
      profileWorkEnd !== (currentPro.workEnd || '18:00') ||
      (profileHasBreak ? profileBreakStart : '') !== (currentPro.breakStart || '') ||
      (profileHasBreak ? profileBreakEnd : '') !== (currentPro.breakEnd || '') ||
      JSON.stringify(profileWorkingDays) !== JSON.stringify(currentPro.workingDays || [1, 2, 3, 4, 5, 6]) ||
      JSON.stringify(profileDailySchedules) !== JSON.stringify(currentPro.dailySchedules || {}) ||
      JSON.stringify(profileDateOverrides) !== JSON.stringify(currentPro.dateOverrides || {}) ||
      JSON.stringify(profileTimeOffPeriods) !== JSON.stringify(currentPro.timeOffPeriods || []) ||
      JSON.stringify(profileHolidayRules) !== JSON.stringify(currentPro.holidayRules || {}) ||
      JSON.stringify(profileCustomHolidays) !== JSON.stringify(currentPro.customHolidays || [])
    )
  );

  React.useEffect(() => {
    if (activeTab !== 'profile' || !isProfileDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Existem alterações não salvas no perfil do profissional.';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [activeTab, isProfileDirty]);

  // Update Edit State when currentPro changes
  React.useEffect(() => {
    if (currentPro) {
      setProfileName(currentPro.name);
      setProfileRoles(currentPro.roles || (currentPro.role ? currentPro.role.split(',').map((s) => s.trim()).filter(Boolean) : []));
      setProfileAvatar(currentPro.avatar || '');
      setProfilePhone(currentPro.phone);
      setProfileBio(currentPro.bio);
      setProfileWorkingDays(currentPro.workingDays || [1, 2, 3, 4, 5, 6]);
      setProfileWorkStart(currentPro.workStart || '08:00');
      setProfileWorkEnd(currentPro.workEnd || '18:00');
      setProfileBreakStart(currentPro.breakStart || '12:00');
      setProfileBreakEnd(currentPro.breakEnd || '13:00');
      setProfileHasBreak(Boolean(currentPro.breakStart));
      setProfileDailySchedules(currentPro.dailySchedules || {});
      setProfileDateOverrides(currentPro.dateOverrides || {});
      setProfileTimeOffPeriods(currentPro.timeOffPeriods || []);
      setProfileHolidayRules(currentPro.holidayRules || {});
      setProfileCustomHolidays(currentPro.customHolidays || []);
      setProfilePassword(currentPro.password || '123456');
    }
  }, [currentPro]);

  const handleTabClick = (targetTab: 'agenda' | 'services' | 'commissions' | 'profile') => {
    if (activeTab === 'profile' && isProfileDirty && targetTab !== 'profile') {
      let confirmLeave = true;
      try {
        confirmLeave = window.confirm(
          'Você possui alterações não salvas no seu perfil. Deseja sair sem salvar?'
        );
      } catch (e) {
        confirmLeave = true;
      }
      if (!confirmLeave) return;
    }
    setActiveTab(targetTab);
  };

  const handleUpdateProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPro) return;

    onUpdateProfessional?.({
      ...currentPro,
      name: profileName,
      role: profileRoles.join(', '),
      roles: profileRoles,
      avatar: profileAvatar || currentPro.avatar,
      phone: profilePhone,
      bio: profileBio,
      workingDays: profileWorkingDays,
      workStart: profileWorkStart,
      workEnd: profileWorkEnd,
      breakStart: profileHasBreak ? profileBreakStart : '',
      breakEnd: profileHasBreak ? profileBreakEnd : '',
      dailySchedules: profileDailySchedules,
      dateOverrides: profileDateOverrides,
      timeOffPeriods: profileTimeOffPeriods,
      holidayRules: profileHolidayRules,
      customHolidays: profileCustomHolidays,
      password: profilePassword
    });

    setProfileSuccessMsg('Alterações do perfil e expediente salvas com sucesso!');
    setTimeout(() => setProfileSuccessMsg(''), 4000);
  };

  // UI rendering when not logged in
  if (!currentPro) {
    return (
      <div className="max-w-md mx-auto my-12">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
          {/* Header Card */}
          <div className="bg-slate-900 p-8 text-center text-white space-y-2 relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-8 -mr-8 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="w-12 h-12 bg-amber-500/20 text-amber-400 rounded-2xl flex items-center justify-center mx-auto border border-amber-500/30">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-100">Área do Profissional</h2>
            <p className="text-xs text-slate-400">
              {isRegistering
                ? 'Crie seu cadastro e selecione seus horários e serviços'
                : 'Acesse seu painel individual de agenda, comissões e serviços'}
            </p>
          </div>

          <div className="p-6">
            {/* QUICK DEMO ACCESS WITHOUT LOGIN */}
            {!isRegistering && professionals.length > 0 && (
              <div className="mb-6 p-4 bg-amber-50/80 rounded-2xl border border-amber-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Entrada Rápida Demo (Sem Login)
                  </span>
                  <span className="text-[10px] bg-amber-200/60 text-amber-900 font-semibold px-2 py-0.5 rounded-full">
                    Clique para Acessar
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {professionals.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSessionProId(p.id);
                        localStorage.setItem('beauty_salon_pro_session_id', p.id);
                      }}
                      className="flex items-center gap-2.5 p-2 bg-white hover:bg-amber-100/70 rounded-xl border border-amber-200/80 text-left transition-all shadow-2xs group"
                    >
                      {p.avatar ? (
                        <img src={p.avatar} alt={p.name} className="w-8 h-8 rounded-lg object-cover border border-amber-200 shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center border border-amber-200 shrink-0">
                          {p.name?.charAt(0) || 'P'}
                        </div>
                      )}
                      <div className="truncate text-left leading-tight">
                        <p className="text-xs font-bold text-slate-900 group-hover:text-amber-700 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-500 truncate">{p.role}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* LOGIN FORM */}
            {!isRegistering ? (
              <form onSubmit={handleLogin} className="space-y-4">
                {loginError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    E-mail Cadastrado
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="seu.email@exemplo.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    Senha de Acesso
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Digite sua senha"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 italic">
                    Dica: Para profissionais de teste, use a senha padrão: <strong className="text-slate-600">123456</strong>
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl transition-all shadow-md mt-6"
                >
                  Entrar no Painel
                </button>

                <div className="text-center pt-4 border-t border-slate-100">
                  <p className="text-xs text-slate-500">
                    Não tem uma conta cadastrada?{' '}
                    <button
                      type="button"
                      onClick={() => setIsRegistering(true)}
                      className="text-amber-600 hover:text-amber-700 font-bold underline"
                    >
                      Cadastre-se aqui
                    </button>
                  </p>
                </div>
              </form>
            ) : (
              /* REGISTER FORM */
              <form onSubmit={handleRegister} className="space-y-4">
                {regError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{regError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                    Nome Completo *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Ex: Carlos Eduardo"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <RoleSelector
                    value={regRole}
                    onChange={setRegRole}
                    label="Funções / Especialidades"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                      Telefone *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(formatPhone(e.target.value))}
                        placeholder="(11) 98888-7777"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                      Senha de Acesso *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Mínimo 4 caracteres"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                    E-mail de Acesso *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="seu.email@exemplo.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                      Início de Expediente
                    </label>
                    <input
                      type="time"
                      value={regWorkStart}
                      onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
                      onChange={(e) => setRegWorkStart(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-bold cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                      Fim de Expediente
                    </label>
                    <input
                      type="time"
                      value={regWorkEnd}
                      onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
                      onChange={(e) => setRegWorkEnd(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-bold cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">
                    Bio / Apresentação Curta
                  </label>
                  <textarea
                    rows={2}
                    value={regBio}
                    onChange={(e) => setRegBio(e.target.value)}
                    placeholder="Conte sobre suas especialidades e conquistas..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-3 rounded-xl transition-all shadow-md mt-6"
                >
                  Registrar e Acessar Painel
                </button>

                <div className="text-center pt-4 border-t border-slate-100">
                  <p className="text-xs text-slate-500">
                    Já tem um cadastro de profissional?{' '}
                    <button
                      type="button"
                      onClick={() => setIsRegistering(false)}
                      className="text-amber-600 hover:text-amber-700 font-bold underline"
                    >
                      Entre aqui
                    </button>
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // LOGGED IN VIEW
  return (
    <div className="space-y-6">
      {/* Welcome Professional Header Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {currentPro.avatar ? (
            <img
              src={currentPro.avatar}
              alt={currentPro.name}
              className="w-14 h-14 rounded-2xl object-cover border-2 border-slate-100 shadow-sm shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 font-bold text-xl flex items-center justify-center border-2 border-slate-100 shadow-sm shrink-0">
              {currentPro.name?.charAt(0) || 'P'}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 break-words">{currentPro.name}</h2>
              <span className="bg-amber-50 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-md border border-amber-200/80 whitespace-normal break-words max-w-full">
                {currentPro.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Expediente: <strong className="text-slate-700">{currentPro.workStart} às {currentPro.workEnd}</strong> • Comissão ativa: <strong className="text-purple-700">{currentPro.commissionRate}%</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {professionals.length > 1 && !isTeamMember && (
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 max-w-full flex-1 sm:flex-none">
              <UserCheck className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-xs font-bold text-slate-600 hidden sm:inline">Ver como:</span>
              <select
                value={currentPro.id}
                onChange={(e) => {
                  setSessionProId(e.target.value);
                  localStorage.setItem('beauty_salon_pro_session_id', e.target.value);
                }}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs max-w-full min-w-0 flex-1 sm:flex-none"
              >
                {professionals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-rose-600 font-bold text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">{isTeamMember ? 'Desconectar' : 'Sair do Painel'}</span>
          </button>
        </div>
      </div>

      {/* Internal Tabs Switcher */}
      <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-2xl border border-slate-200 shadow-sm">
        <button
          onClick={() => handleTabClick('agenda')}
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'agenda'
              ? 'bg-slate-900 text-amber-400 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Calendar className="w-4 h-4" />
          Minha Agenda de Hoje
        </button>

        <button
          onClick={() => handleTabClick('services')}
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'services'
              ? 'bg-slate-900 text-amber-400 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Scissors className="w-4 h-4" />
          Meus Serviços Prestados
        </button>

        <button
          onClick={() => handleTabClick('commissions')}
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'commissions'
              ? 'bg-slate-900 text-amber-400 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Minhas Comissões
        </button>

        <button
          onClick={() => handleTabClick('profile')}
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
            activeTab === 'profile'
              ? 'bg-slate-900 text-amber-400 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Settings className="w-4 h-4" />
          Meu Perfil & Horários
        </button>
      </div>

      {/* VIEW: AGENDA */}
      {activeTab === 'agenda' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-500" />
                {showAllPending ? 'Todos os Agendamentos Pendentes (Outros Dias)' : `Agendamentos do Dia (${formatDateBR(selectedDate)})`}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {showAllPending ? 'Lista de todos os atendimentos aguardando confirmação ou andamento.' : 'Escolha a data desejada para listar seus compromissos e atualizar o status'}
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => setShowAllPending(!showAllPending)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs ${
                  showAllPending
                    ? 'bg-amber-500 text-slate-950 shadow-sm ring-2 ring-amber-400'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                }`}
              >
                <CheckCircle className="w-4 h-4 text-amber-800" />
                {showAllPending ? 'Voltar para Agenda Diária' : `Ver Pendentes (${allPendingCount})`}
              </button>

              {!showAllPending && (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none"
                />
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="p-4">Horário</th>
                    <th className="p-4">Cliente</th>
                    <th className="p-4">Serviço</th>
                    <th className="p-4">Valor</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedAppointments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                        {showAllPending ? 'Nenhum agendamento pendente encontrado.' : 'Nenhum atendimento agendado para você nesta data.'}
                      </td>
                    </tr>
                  ) : (
                    displayedAppointments.map((apt) => {
                        const srv = services.find((s) => s.id === apt.serviceId);
                        const statusColors: Record<string, string> = {
                          scheduled: 'bg-slate-100 text-slate-800',
                          confirmed: 'bg-amber-100 text-amber-800',
                          in_progress: 'bg-blue-100 text-blue-800',
                          completed: 'bg-emerald-100 text-emerald-800',
                          cancelled: 'bg-rose-100 text-rose-800',
                          pending: 'bg-amber-100 text-amber-800',
                          rejected: 'bg-rose-100 text-rose-800',
                          no_show: 'bg-slate-200 text-slate-600'
                        };

                        const statusNames: Record<string, string> = {
                          scheduled: 'Agendado',
                          confirmed: 'Confirmado',
                          in_progress: 'Em Andamento',
                          completed: 'Concluído',
                          cancelled: 'Cancelado',
                          pending: 'Aguardando confirmação',
                          rejected: 'Recusado',
                          no_show: 'Não Compareceu'
                        };

                        return (
                          <tr key={apt.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                            <td className="p-4">
                              <span className="font-bold text-slate-900 text-sm flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                {apt.time}
                              </span>
                              {showAllPending && (
                                <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-full mt-1 inline-block border border-amber-300">
                                  {formatDateBR(apt.date)}
                                </span>
                              )}
                            </td>
                            <td className="p-4">
                              <div className="font-semibold text-slate-900 text-sm">{apt.clientName}</div>
                              <div className="text-slate-500 flex items-center gap-1 text-[10px] mt-0.5">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {apt.clientPhone}
                                <a
                                  href={`https://wa.me/${formatWhatsAppNumber(apt.clientPhone)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-emerald-600 hover:text-emerald-700 ml-1 font-bold flex items-center gap-0.5"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  Chamar
                                </a>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className="font-medium text-slate-800">{srv?.name || 'Procedimento'}</span>
                              <span className="text-[10px] text-slate-400 block">{apt.durationMinutes} min</span>
                            </td>
                            <td className="p-4 font-bold text-slate-900">
                              {formatCurrency(apt.price)}
                            </td>
                            <td className="p-4">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full font-bold text-[10px] uppercase ${
                                  statusColors[apt.status] || 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {statusNames[apt.status] || apt.status}
                              </span>
                            </td>
                            <td className="p-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {apt.status === 'scheduled' && (
                                  <button
                                    onClick={() => handleStatusChange(apt, 'confirmed')}
                                    className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-bold rounded-lg border border-amber-200 transition-colors"
                                  >
                                    Confirmar
                                  </button>
                                )}

                                {apt.status === 'confirmed' && (
                                  <button
                                    onClick={() => handleStatusChange(apt, 'in_progress')}
                                    className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 text-[10px] font-bold rounded-lg border border-blue-200 transition-colors"
                                  >
                                    Iniciar Atendimento
                                  </button>
                                )}

                                {apt.status === 'in_progress' && (
                                  <button
                                    onClick={() => setCheckoutApt(apt)}
                                    className="px-2 py-1 bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-[10px] font-black rounded-lg shadow-sm transition-colors"
                                  >
                                    Finalizar e Cobrar
                                  </button>
                                )}

                                {!isTerminalAppointmentStatus(apt.status) && apt.status !== 'pending' && (
                                  <button
                                    onClick={() => handleStatusChange(apt, 'cancelled')}
                                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                    title="Cancelar Horário"
                                  >
                                    ✕
                                  </button>
                                )}

                                {apt.status === 'completed' && (
                                  <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5" /> Pago
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: SERVICES CHECKLIST */}
      {activeTab === 'services' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Scissors className="w-5 h-5 text-amber-500" />
              Selecione os Serviços que você irá Prestar
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Marque os serviços do catálogo geral do salão que você realiza. O seu nome aparecerá automaticamente como profissional elegível para esses serviços na página de agendamento do cliente.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {services
              .filter((s) => s.active)
              .map((srv) => {
                const isSelected = srv.professionalIds.includes(currentPro.id);

                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => handleToggleService(srv)}
                    className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/40 shadow-sm'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 mt-0.5 transition-colors ${
                        isSelected
                          ? 'bg-emerald-500 border-emerald-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>

                    <div className="space-y-1">
                      <span className="inline-block bg-slate-100 text-slate-600 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
                        {srv.category}
                      </span>
                      <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{srv.name}</h4>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {srv.description}
                      </p>
                      <div className="flex items-center gap-2 pt-1 text-[11px] font-bold text-slate-700">
                        <span>{formatCurrency(srv.price)}</span>
                        <span className="text-slate-300">•</span>
                        <span>{srv.durationMinutes} min</span>
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* VIEW: COMMISSIONS */}
      {activeTab === 'commissions' && (
        <div className="space-y-6">
          {/* Stats widgets */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Serviços Concluídos</span>
              <span className="text-2xl font-black text-slate-900 mt-1 block">
                {commissionsStats.totalServices}
              </span>
              <span className="text-[10px] text-slate-500 block mt-1">
                Total histórico de atendimentos finalizados
              </span>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Faturamento Produzido</span>
              <span className="text-2xl font-black text-slate-900 mt-1 block">
                {formatCurrency(commissionsStats.totalRevenue)}
              </span>
              <span className="text-[10px] text-slate-500 block mt-1">
                Valor bruto cobrado dos clientes
              </span>
            </div>

            <div className="rounded-2xl p-5 border border-amber-200/80 dark:border-slate-200/80 shadow-sm bg-gradient-to-br from-amber-50 to-white dark:from-slate-900 dark:to-slate-800 text-slate-900 dark:text-white">
              <span className="text-[10px] text-slate-500 dark:text-slate-300 font-bold uppercase tracking-wider block">Minha Comissão Real</span>
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                {formatCurrency(commissionsStats.totalCommissions)}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1">
                Sua parcela de repasse de {currentPro.commissionRate}%
              </span>
            </div>
          </div>

          {/* Table list of completed appointments with commissions & products */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden space-y-3 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-3 gap-3">
              <div>
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                  Extrato Detalhado de Atendimentos & Vendas ({proAppointments.filter((a) => a.status === 'completed').length})
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Lista completa de serviços executados e produtos adicionados no caixa
                </p>
              </div>

              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs px-3.5 py-2 rounded-xl transition-all shadow-sm w-fit"
              >
                Imprimir Meu Relatório
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100 font-bold">
                  <tr>
                    <th className="p-3">Data</th>
                    <th className="p-3">Cliente</th>
                    <th className="p-3">Serviço Realizado</th>
                    <th className="p-3 text-right">Valor Serviço</th>
                    <th className="p-3">Produtos Vendidos</th>
                    <th className="p-3 text-right">Sua Comissão ({currentPro.commissionRate}%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {proAppointments.filter((a) => a.status === 'completed').length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        Nenhum atendimento ou comissão registrada ainda.
                      </td>
                    </tr>
                  ) : (
                    proAppointments
                      .filter((a) => a.status === 'completed')
                      .map((apt) => {
                        const srv = services.find((s) => s.id === apt.serviceId);
                        const comAmount = apt.commissionAmount !== undefined ? apt.commissionAmount : (apt.price * currentPro.commissionRate) / 100;

                        return (
                          <tr key={apt.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                            <td className="p-3 font-semibold text-slate-900 whitespace-nowrap">{formatDateBR(apt.date)} às {apt.time}</td>
                            <td className="p-3 text-slate-800 font-bold">{apt.clientName}</td>
                            <td className="p-3 text-slate-700 font-medium">{srv?.name || 'Serviço'}</td>
                            <td className="p-3 text-right text-slate-900 font-bold">{formatCurrency(apt.price)}</td>
                            <td className="p-3">
                              {apt.itemsPurchased && apt.itemsPurchased.length > 0 ? (
                                <div className="space-y-0.5">
                                  {apt.itemsPurchased.map((it, idx) => (
                                    <p key={idx} className="text-[10px] font-bold text-purple-700">
                                      • {it.productName} ({it.quantity}x {formatCurrency(it.unitPrice)})
                                    </p>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">-</span>
                              )}
                            </td>
                            <td className="p-3 text-right font-black text-amber-600">{formatCurrency(comAmount)}</td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: PROFILE */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 max-w-2xl">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-amber-500" />
            Editar Meu Perfil & Expediente
          </h3>

          <form onSubmit={handleUpdateProfileSubmit} className="space-y-4">
            {profileSuccessMsg && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3 flex items-center gap-2 font-bold">
                <Check className="w-4 h-4" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            <div>
              <ImageUploadInput
                label="Foto de Perfil do Profissional"
                value={profileAvatar}
                onChange={setProfileAvatar}
                placeholder="Cole a URL ou escolha um arquivo..."
                aspect="square"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
                />
              </div>

              <div>
                <RoleSelector
                  value={profileRoles}
                  onChange={setProfileRoles}
                  label="Funções / Especialidades"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telefone celular
                </label>
                <input
                  type="tel"
                  required
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(formatPhone(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Senha do Painel
                </label>
                <input
                  type="password"
                  required
                  value={profilePassword}
                  onChange={(e) => setProfilePassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-semibold"
                />
              </div>
            </div>

            <WorkScheduleSelector
              workingDays={profileWorkingDays}
              onChangeWorkingDays={setProfileWorkingDays}
              workStart={profileWorkStart}
              onChangeWorkStart={setProfileWorkStart}
              workEnd={profileWorkEnd}
              onChangeWorkEnd={setProfileWorkEnd}
              breakStart={profileBreakStart}
              onChangeBreakStart={setProfileBreakStart}
              breakEnd={profileBreakEnd}
              onChangeBreakEnd={setProfileBreakEnd}
              hasBreak={profileHasBreak}
              onToggleHasBreak={setProfileHasBreak}
              dailySchedules={profileDailySchedules}
              onChangeDailySchedules={setProfileDailySchedules}
              dateOverrides={profileDateOverrides}
              onChangeDateOverrides={setProfileDateOverrides}
              timeOffPeriods={profileTimeOffPeriods}
              onChangeTimeOffPeriods={setProfileTimeOffPeriods}
              holidayRules={profileHolidayRules}
              onChangeHolidayRules={setProfileHolidayRules}
              customHolidays={profileCustomHolidays}
              onChangeCustomHolidays={setProfileCustomHolidays}
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bio de Apresentação
              </label>
              <textarea
                rows={3}
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 font-medium"
              />
            </div>

            <button
              type="submit"
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all"
            >
              <Save className="w-4 h-4" />
              Salvar Alterações do Perfil
            </button>
          </form>
        </div>
      )}

      {/* QUICK CHECKOUT MODAL */}
      {checkoutApt && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto py-4 sm:py-8 my-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Finalizar Atendimento</h3>
              <button
                onClick={() => setCheckoutApt(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200/60 rounded-2xl text-xs space-y-1">
              <p className="font-bold text-slate-900">Confirmar fechamento de comissão:</p>
              <p className="text-slate-700">Cliente: <strong className="text-slate-900">{checkoutApt.clientName}</strong></p>
              <p className="text-slate-700">Serviço: <strong className="text-slate-900">{services.find((s) => s.id === checkoutApt.serviceId)?.name || 'Atendimento'}</strong></p>
              <p className="text-slate-700">Valor Cobrado: <strong className="text-slate-900">{formatCurrency(checkoutApt.price)}</strong></p>
              <p className="text-slate-700">Sua Comissão ({currentPro.commissionRate}%): <strong className="text-emerald-700">{formatCurrency((checkoutApt.price * currentPro.commissionRate) / 100)}</strong></p>
            </div>

            <form onSubmit={handleConfirmCheckout} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Selecione a Forma de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                >
                  <option value="pix">PIX</option>
                  <option value="credit">Cartão de Crédito</option>
                  <option value="debit">Cartão de Débito</option>
                  <option value="cash">Dinheiro</option>
                </select>
              </div>

              {paymentMethod === 'pix' && (
                <PixPaymentDisplay
                  amount={checkoutApt.price}
                  salonName={salonConfig?.name || 'Salão de Beleza'}
                  pixKey={salonConfig?.pixKey}
                  clientName={checkoutApt.clientName}
                />
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCheckoutApt(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs px-5 py-2.5 rounded-xl shadow-md transition-all"
                >
                  Confirmar e Registrar Recebimento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
