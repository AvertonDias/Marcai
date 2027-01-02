import React, { useState } from 'react';
import {
  Users,
  PlusCircle,
  User,
  QrCode,
  Globe,
  Scissors,
  CheckCircle,
  Edit,
  Trash2,
  Lock,
  Copy,
  ExternalLink,
  Smartphone,
  UserPlus
} from 'lucide-react';
import { Professional, Service, SalonConfig, DailySchedule, TimeOffPeriod, DateScheduleOverride, CustomHoliday } from '../types';
import { formatCurrency, generateQrCodeDataUrl } from '../utils/storage';
import { formatPhone } from '../utils/phoneMask';
import { RoleSelector } from './RoleSelector';
import { WorkScheduleSelector } from './WorkScheduleSelector';
import { WorkTypeCommissionSelector } from './WorkTypeCommissionSelector';
import { ImageUploadInput } from './ImageUploadInput';
import { WhatsAppPairingModal } from './WhatsAppPairingModal';
import {
  createProfessionalInvite,
  revokeProfessionalInvite,
  CreatedProfessionalInvite
} from '../utils/firebaseSync';

interface ProfessionalsViewProps {
  professionals: Professional[];
  services: Service[];
  salonConfig: SalonConfig;
  salonId?: string;
  onAddProfessional: (pro: Professional) => void;
  onUpdateProfessional: (pro: Professional) => void;
  onUpdateSalonConfig: (config: SalonConfig) => void;
  onDeleteProfessional: (proId: string) => void;
}

export const ProfessionalsView: React.FC<ProfessionalsViewProps> = ({
  professionals = [],
  services = [],
  salonConfig,
  salonId,
  onAddProfessional,
  onUpdateProfessional,
  onUpdateSalonConfig,
  onDeleteProfessional
}) => {
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingPro, setEditingPro] = useState<Professional | null>(null);

  // QR Code Modal State
  const [qrModalPro, setQrModalPro] = useState<Professional | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // WhatsApp Pairing Modal State
  const [whatsappModalPro, setWhatsappModalPro] = useState<Professional | null>(null);

  // Delete Confirmation State
  const [proToDelete, setProToDelete] = useState<Professional | null>(null);

  // Invite Link State (link de convite de uso único, 7 dias)
  const [inviteModal, setInviteModal] = useState<{
    pro: Professional;
    invite: CreatedProfessionalInvite;
  } | null>(null);
  const [generatingInviteId, setGeneratingInviteId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState<string>('');
  const [role, setRole] = useState<string[]>([]);
  const [avatar, setAvatar] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [bio, setBio] = useState<string>('');
  const [workType, setWorkType] = useState<'solo' | 'team'>(() => salonConfig?.allowMultiPro ? 'team' : 'solo');
  const [commissionRate, setCommissionRate] = useState<number>(50);
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [workStart, setWorkStart] = useState<string>('08:00');
  const [workEnd, setWorkEnd] = useState<string>('18:00');
  const [breakStart, setBreakStart] = useState<string>('12:00');
  const [breakEnd, setBreakEnd] = useState<string>('13:00');
  const [hasBreak, setHasBreak] = useState<boolean>(true);
  const [dailySchedules, setDailySchedules] = useState<Record<number, DailySchedule>>({});
  const [dateOverrides, setDateOverrides] = useState<Record<string, DateScheduleOverride>>({});
  const [timeOffPeriods, setTimeOffPeriods] = useState<TimeOffPeriod[]>([]);
  const [holidayRules, setHolidayRules] = useState<Record<string, boolean>>({});
  const [customHolidays, setCustomHolidays] = useState<CustomHoliday[]>([]);

  const openNewModal = () => {
    setEditingPro(null);
    setName('');
    setRole([]);
    setAvatar('https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80');
    setEmail('');
    setPhone('');
    setBio('');
    const defaultType = salonConfig?.allowMultiPro ? 'team' : 'solo';
    setWorkType(defaultType);
    setCommissionRate(defaultType === 'solo' ? 0 : 50);
    setWorkingDays([1, 2, 3, 4, 5, 6]);
    setWorkStart('08:00');
    setWorkEnd('18:00');
    setBreakStart('12:00');
    setBreakEnd('13:00');
    setHasBreak(true);
    setDailySchedules({});
    setDateOverrides({});
    setTimeOffPeriods([]);
    setHolidayRules({});
    setCustomHolidays([]);
    setIsModalOpen(true);
  };

  const openEditModal = (pro: Professional) => {
    setEditingPro(pro);
    setName(pro.name);
    setRole(pro.roles || (pro.role ? pro.role.split(',').map((s) => s.trim()).filter(Boolean) : []));
    setAvatar(pro.avatar);
    setEmail(pro.email);
    setPhone(pro.phone);
    setBio(pro.bio);
    setWorkType(pro.commissionRate > 0 ? 'team' : 'solo');
    setCommissionRate(pro.commissionRate);
    setWorkingDays(pro.workingDays && pro.workingDays.length ? pro.workingDays : [1, 2, 3, 4, 5, 6]);
    setWorkStart(pro.workStart || '08:00');
    setWorkEnd(pro.workEnd || '18:00');
    setBreakStart(pro.breakStart || '12:00');
    setBreakEnd(pro.breakEnd || '13:00');
    setHasBreak(Boolean(pro.breakStart));
    setDailySchedules(pro.dailySchedules || {});
    setDateOverrides(pro.dateOverrides || {});
    setTimeOffPeriods(pro.timeOffPeriods || []);
    setHolidayRules(pro.holidayRules || {});
    setCustomHolidays(pro.customHolidays || []);
    setIsModalOpen(true);
  };

  const handleSaveProfessional = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || role.length === 0) return;

    const roleStr = role.join(', ');
    const cleanEmail = email.trim().toLowerCase();

    if (editingPro) {
      onUpdateProfessional({
        ...editingPro,
        name,
        role: roleStr,
        roles: role,
        avatar,
        email: cleanEmail,
        phone,
        bio,
        commissionRate,
        workingDays,
        workStart,
        workEnd,
        breakStart: hasBreak ? breakStart : '',
        breakEnd: hasBreak ? breakEnd : '',
        dailySchedules,
        dateOverrides,
        timeOffPeriods,
        holidayRules,
        customHolidays
      });
    } else {
      const newPro: Professional = {
        id: 'pro-' + Date.now(),
        name,
        role: roleStr,
        roles: role,
        avatar: avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        email: cleanEmail,
        phone,
        bio,
        commissionRate,
        workingDays,
        workStart,
        workEnd,
        breakStart: hasBreak ? breakStart : '',
        breakEnd: hasBreak ? breakEnd : '',
        dailySchedules,
        dateOverrides,
        timeOffPeriods,
        holidayRules,
        customHolidays,
        serviceIds: services.map((s) => s.id),
        active: true
      };
      onAddProfessional(newPro);
    }

    setIsModalOpen(false);
  };

  const isModalDirty = Boolean(
    isModalOpen && (
      name !== (editingPro?.name || '') ||
      JSON.stringify(role) !== JSON.stringify(editingPro?.roles || (editingPro?.role ? [editingPro.role] : [])) ||
      avatar !== (editingPro?.avatar || '') ||
      phone !== (editingPro?.phone || '') ||
      bio !== (editingPro?.bio || '')
    )
  );

  const handleCloseModal = () => {
    if (isModalDirty) {
      let confirmClose = true;
      try {
        confirmClose = window.confirm(
          'Você possui alterações não salvas neste profissional. Deseja sair sem salvar?'
        );
      } catch (e) {
        confirmClose = true;
      }
      if (!confirmClose) return;
    }
    setIsModalOpen(false);
  };

  const salonParam = salonId ? `&salon=${salonId}` : '';

  const handleOpenQrModal = async (pro: Professional) => {
    setQrModalPro(pro);
    const link = `${window.location.origin}?view=public${salonParam}&pro=${pro.id}`;
    const qr = await generateQrCodeDataUrl(link);
    setQrDataUrl(qr);
  };

  const getProLink = (proId: string) => {
    return `${window.location.origin}?view=public${salonParam}&pro=${proId}`;
  };

  // Gera o link de convite do profissional (7 dias, uso único, só o
  // e-mail cadastrado aceita). Gerar um novo cancela o anterior.
  const handleGenerateInvite = async (pro: Professional) => {
    if (!salonId) {
      alert('Entre como dono do salão para gerar o convite.');
      return;
    }
    setGeneratingInviteId(pro.id);
    try {
      const invite = await createProfessionalInvite(salonId, pro);
      setInviteModal({ pro, invite });
    } catch (err: any) {
      alert(
        err?.message ||
          'Não foi possível gerar o convite. Confira se o profissional foi salvo com e-mail e tente de novo.'
      );
    } finally {
      setGeneratingInviteId(null);
    }
  };

  const getInviteWhatsAppUrl = (pro: Professional, invite: CreatedProfessionalInvite) => {
    const digits = (pro.phone || '').replace(/\D/g, '');
    const phone = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
    const text = encodeURIComponent(
      `Olá, ${pro.name}! Você foi convidado(a) para a equipe do ${salonConfig?.name || 'nosso salão'} no Marcaí. Abra o link e entre com o e-mail ${invite.email} para aceitar (vale 7 dias): ${invite.url}`
    );
    return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
  };

  const handleRevokeInvite = async () => {
    if (!inviteModal) return;
    try {
      await revokeProfessionalInvite(inviteModal.invite.inviteHash);
      setInviteModal(null);
      alert('Convite cancelado. O link não funciona mais.');
    } catch {
      alert('Não foi possível cancelar o convite agora.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-500" />
            Equipe do Salão / Profissionais
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cadastre barbudos, cabeleireiros, manicures e esteticistas com comissão e horários individuais
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Mode Switch: Solo vs Multi-Pro */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200 max-w-full">
            <span className="text-xs font-semibold text-slate-600 px-2 shrink-0 whitespace-nowrap">Modo:</span>
            <button
              onClick={() => onUpdateSalonConfig({ ...salonConfig, allowMultiPro: false })}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                !salonConfig.allowMultiPro
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Profissional Solo
            </button>
            <button
              onClick={() => onUpdateSalonConfig({ ...salonConfig, allowMultiPro: true })}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                salonConfig.allowMultiPro
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Múltiplos Profissionais
            </button>
          </div>

          <button
            onClick={openNewModal}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            Adicionar Profissional
          </button>
        </div>
      </div>

      {/* Professionals List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {professionals.map((pro) => (
          <div
            key={pro.id}
            className={`bg-white rounded-2xl border p-6 shadow-sm hover:shadow-md transition-all space-y-4 relative ${
              pro.active ? 'border-slate-200' : 'border-slate-200 opacity-60 bg-slate-50'
            }`}
          >
            {/* Top Pro Info */}
            <div className="flex items-start gap-4">
              {pro.avatar ? (
                <img
                  src={pro.avatar}
                  alt={pro.name}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-slate-100 shadow-sm shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-800 font-bold text-xl flex items-center justify-center border-2 border-slate-100 shadow-sm shrink-0">
                  {pro.name?.charAt(0) || 'P'}
                </div>
              )}
              <div className="space-y-1 min-w-0 flex-1">
                <span className="inline-block max-w-full whitespace-normal break-words bg-amber-50 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-md border border-amber-200">
                  {pro.role}
                </span>
                <h3 className="font-bold text-slate-900 text-base">{pro.name}</h3>
                <p className="text-xs text-slate-500">{pro.phone}</p>
                {pro.email && <p className="text-xs text-slate-500 break-all">{pro.email}</p>}
              </div>
            </div>

            <p className="text-xs text-slate-600 line-clamp-2 italic">
              "{pro.bio}"
            </p>

            {/* Badges / Stats */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
              <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Modelo / Comissão</span>
                <span className="font-bold text-amber-700 text-xs">
                  {pro.commissionRate > 0 ? `Equipe (${pro.commissionRate}%)` : 'Solo (0%)'}
                </span>
              </div>

              <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Horário</span>
                <span className="font-semibold text-slate-800 text-xs">{pro.workStart} - {pro.workEnd}</span>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleOpenQrModal(pro)}
                  className="text-xs font-semibold text-amber-600 hover:text-amber-700 flex items-center gap-1"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Link
                </button>

                {pro.email && salonConfig?.allowProInvites !== false ? (
                  <button
                    onClick={() => handleGenerateInvite(pro)}
                    disabled={generatingInviteId === pro.id}
                    className="text-xs font-semibold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-1 rounded-lg border border-amber-200 flex items-center gap-1 transition-colors disabled:opacity-50"
                    title="Gerar link de convite de acesso (7 dias, uso único)"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {generatingInviteId === pro.id ? 'Gerando…' : 'Convidar'}
                  </button>
                ) : !pro.email ? (
                  <span className="text-[11px] text-slate-400" title="Cadastre o e-mail para poder convidar">
                    Sem e-mail p/ convite
                  </span>
                ) : null}

                <button
                  onClick={() => setWhatsappModalPro(pro)}
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-lg border border-emerald-200 flex items-center gap-1 transition-colors"
                  title="Conectar WhatsApp diretamente como dispositivo"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setProToDelete(pro)}
                  className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                  title="Excluir Profissional"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  onClick={() => openEditModal(pro)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                  title="Editar"
                >
                  <Edit className="w-4 h-4" />
                </button>

                <button
                  onClick={() => onUpdateProfessional({ ...pro, active: !pro.active })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    pro.active
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {pro.active ? 'Ativo' : 'Inativo'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ADD / EDIT PROFESSIONAL MODAL */}
      {isModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-lg font-bold text-slate-900">
                {editingPro ? 'Editar Profissional' : 'Novo Profissional'}
              </h3>
              <button
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProfessional} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Carlos Eduardo"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
                />
              </div>

              <RoleSelector
                value={role}
                onChange={setRole}
                label="Especialidade / Cargo do Profissional"
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telefone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  placeholder="(11) 98888-7777"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail de acesso (convite)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="profissional@exemplo.com"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  O acesso só é liberado quando o profissional aceita o link
                  de convite logado com este e-mail.
                </p>
              </div>

              <WorkTypeCommissionSelector
                workType={workType}
                onChangeWorkType={setWorkType}
                commissionRate={commissionRate}
                onChangeCommissionRate={setCommissionRate}
              />

              <WorkScheduleSelector
                workingDays={workingDays}
                onChangeWorkingDays={setWorkingDays}
                workStart={workStart}
                onChangeWorkStart={setWorkStart}
                workEnd={workEnd}
                onChangeWorkEnd={setWorkEnd}
                breakStart={breakStart}
                onChangeBreakStart={setBreakStart}
                breakEnd={breakEnd}
                onChangeBreakEnd={setBreakEnd}
                hasBreak={hasBreak}
                onToggleHasBreak={setHasBreak}
                dailySchedules={dailySchedules}
                onChangeDailySchedules={setDailySchedules}
                dateOverrides={dateOverrides}
                onChangeDateOverrides={setDateOverrides}
                timeOffPeriods={timeOffPeriods}
                onChangeTimeOffPeriods={setTimeOffPeriods}
                holidayRules={holidayRules}
                onChangeHolidayRules={setHolidayRules}
                customHolidays={customHolidays}
                onChangeCustomHolidays={setCustomHolidays}
              />

              <div>
                <ImageUploadInput
                  label="Foto / Avatar do Profissional"
                  value={avatar}
                  onChange={setAvatar}
                  placeholder="Cole a URL ou selecione uma foto..."
                  aspect="square"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Biografia / Apresentação
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Resumo de experiências e técnicas..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all"
                >
                  Salvar Profissional
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INDIVIDUAL QR CODE MODAL */}
      {qrModalPro && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Link de Agendamento - {qrModalPro.name}
              </h3>
              <button
                onClick={() => setQrModalPro(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {qrDataUrl && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 inline-block">
                <img
                  src={qrDataUrl}
                  alt={qrModalPro.name}
                  className="w-48 h-48 mx-auto rounded-xl shadow-sm border border-slate-200"
                />
              </div>
            )}

            <p className="text-xs text-slate-500">
              O cliente pode escanear este QR Code para agendar diretamente na agenda de{' '}
              <strong className="text-slate-900">{qrModalPro.name}</strong>.
            </p>

            <div className="flex items-center gap-2 bg-slate-100 p-2 rounded-xl text-xs overflow-hidden">
              <input
                type="text"
                readOnly
                value={getProLink(qrModalPro.id)}
                className="bg-transparent text-slate-700 flex-1 truncate focus:outline-none font-mono text-[11px]"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(getProLink(qrModalPro.id));
                  alert('Link copiado para a área de transferência!');
                }}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </button>
            </div>
          </div>
        </div>
      )}

      {proToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-center border border-slate-200 animate-fadeIn my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto text-red-600">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-slate-900">Excluir Profissional</h3>
              <p className="text-sm text-slate-500">
                Tem certeza que deseja excluir o(a) profissional <strong className="text-slate-900">{proToDelete.name}</strong>? Esta ação não pode ser desfeita.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setProToDelete(null)}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-2xl transition-all"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  onDeleteProfessional(proToDelete.id);
                  setProToDelete(null);
                }}
                className="flex-1 py-3 bg-red-500 hover:bg-red-600 text-white font-bold text-sm rounded-2xl transition-all shadow-md"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INVITE LINK MODAL */}
      {inviteModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200 my-auto max-h-[calc(100vh-2rem)] sm:max-h-[92vh] flex flex-col overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Convite de acesso — {inviteModal.pro.name}
              </h3>
              <button
                onClick={() => setInviteModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Envie este link para <strong className="text-slate-900">{inviteModal.pro.name}</strong>.
              Ele vale até <strong className="text-slate-900">{inviteModal.invite.expiresAt.toLocaleDateString('pt-BR')}</strong>,
              só pode ser usado <strong className="text-slate-900">uma vez</strong> e só
              libera o acesso para quem entrar com o e-mail{' '}
              <strong className="text-slate-900">{inviteModal.invite.email}</strong>.
              Gerar um convite novo cancela este. O link não fica salvo:
              se fechar sem copiar, gere outro.
            </p>

            <div className="flex items-center gap-2 bg-slate-100 p-2 rounded-xl text-xs overflow-hidden">
              <input
                type="text"
                readOnly
                value={inviteModal.invite.url}
                className="bg-transparent text-slate-700 flex-1 truncate focus:outline-none font-mono text-[11px]"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(inviteModal.invite.url);
                  alert('Link de convite copiado!');
                }}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </button>
            </div>

            <div className="flex gap-2">
              <a
                href={getInviteWhatsAppUrl(inviteModal.pro, inviteModal.invite)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl text-center transition-all"
              >
                Enviar pelo WhatsApp
              </a>
              <button
                onClick={handleRevokeInvite}
                className="flex-1 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl border border-red-200 transition-all"
              >
                Cancelar convite
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WHATSAPP DEVICE PAIRING MODAL */}
      <WhatsAppPairingModal
        isOpen={!!whatsappModalPro}
        onClose={() => setWhatsappModalPro(null)}
        professionalName={whatsappModalPro?.name}
        defaultPhone={whatsappModalPro?.phone}
        apiUrl={salonConfig?.whatsappApiUrl}
      />
    </div>
  );
};
