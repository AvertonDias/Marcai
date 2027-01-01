import React, { useState } from 'react';
import { Scissors, UserPlus, CheckCircle2, ArrowRight, LogIn, AlertTriangle } from 'lucide-react';
import { Professional, SalonConfig, DailySchedule } from '../types';
import { formatPhone } from '../utils/phoneMask';
import { RoleSelector } from './RoleSelector';
import { WorkScheduleSelector } from './WorkScheduleSelector';
import { linkProfessionalAccount, getLinkedProfessionalAccount } from '../utils/firebaseSync';

interface ProJoinViewProps {
  salonConfig: SalonConfig;
  salonId: string;
  onJoinSuccess: (newPro: Professional) => void;
  onGoToMainApp: () => void;
  onOpenAuth?: (mode?: 'login' | 'signup') => void;
  currentUser?: any;
}

export const ProJoinView: React.FC<ProJoinViewProps> = ({
  salonConfig,
  salonId,
  onJoinSuccess,
  onGoToMainApp,
  onOpenAuth,
  currentUser
}) => {
  const [name, setName] = useState<string>('');
  const [role, setRole] = useState<string[]>([]);
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [bio, setBio] = useState<string>('');
  const [workType, setWorkType] = useState<'solo' | 'team'>('team');
  const [commissionRate, setCommissionRate] = useState<number>(50);
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [workStart, setWorkStart] = useState<string>('08:00');
  const [workEnd, setWorkEnd] = useState<string>('19:00');
  const [breakStart, setBreakStart] = useState<string>('12:00');
  const [breakEnd, setBreakEnd] = useState<string>('13:00');
  const [hasBreak, setHasBreak] = useState<boolean>(true);
  const [dailySchedules, setDailySchedules] = useState<Record<number, DailySchedule>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [showOverwriteWarning, setShowOverwriteWarning] = useState<boolean>(false);
  const [checkingEmail, setCheckingEmail] = useState<boolean>(false);

  const handleSubmit = async (e?: React.FormEvent, force: boolean = false) => {
    if (e) e.preventDefault();
    if (!name.trim() || role.length === 0) return;

    const roleStr = role.join(', ');

    if (email.trim() && !force) {
      setCheckingEmail(true);
      try {
        const existing = await getLinkedProfessionalAccount(email.trim());
        if (existing) {
          setShowOverwriteWarning(true);
          setCheckingEmail(false);
          return;
        }
      } catch (err) {
        console.warn('Erro ao verificar conta vinculada:', err);
      }
      setCheckingEmail(false);
    }

    const proId = 'pro-' + Date.now();
    const newPro: Professional = {
      id: proId,
      name: name.trim(),
      role: roleStr,
      roles: role,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
      email: email.trim(),
      phone: phone.trim(),
      bio: bio.trim() || 'Profissional parceiro da equipe.',
      commissionRate: workType === 'solo' ? 0 : commissionRate,
      workingDays,
      workStart,
      workEnd,
      breakStart: hasBreak ? breakStart : '',
      breakEnd: hasBreak ? breakEnd : '',
      dailySchedules,
      serviceIds: [],
      active: true
    };

    if (email.trim()) {
      await linkProfessionalAccount(email.trim(), salonId, proId);
      // Salva no localStorage para login imediato
      localStorage.setItem('marcat_pro_invite_salon', salonId);
      localStorage.setItem('marcat_pro_invite_email', email.trim().toLowerCase());
      localStorage.setItem('marcat_pro_invite_pro_id', proId);
    }

    onJoinSuccess(newPro);
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <Scissors className="w-6 h-6" />
          </div>
          <span className="inline-block text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full">
            Convite para Profissionais
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            Faça parte da equipe de {salonConfig?.name || 'nosso Salão'}
          </h2>
          <p className="text-xs text-slate-400">
            Preencha seus dados para cadastrar seu perfil profissional no sistema.
          </p>
        </div>

        {submitted ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white">Cadastro Concluído!</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Você já foi cadastrado na equipe do <strong>{salonConfig?.name || 'Salão'}</strong>!
            </p>

            {currentUser ? (
              <p className="text-xs text-slate-400 bg-slate-950/40 p-3 rounded-xl border border-slate-800 leading-relaxed">
                Conectado como <strong className="text-amber-400">{currentUser.email}</strong>. Seu acesso profissional está configurado.
              </p>
            ) : (
              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 space-y-3">
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Para poder acessar sua agenda profissional, ver suas comissões e histórico de serviços, cadastre ou faça login na sua conta:
                </p>
                {onOpenAuth && (
                  <button
                    onClick={() => onOpenAuth('signup')}
                    className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Criar Minha Conta / Login
                  </button>
                )}
              </div>
            )}

            <button
              onClick={currentUser ? onGoToMainApp : () => onOpenAuth?.('signup')}
              className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md flex items-center justify-center gap-2"
            >
              <span>{currentUser ? 'Acessar Área do Profissional' : 'Criar Conta para Acessar'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Seu Nome Completo *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Gabriel Santos"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <RoleSelector
              value={role}
              onChange={setRole}
              label="Sua Especialidade / Cargo *"
              dark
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
              dark
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Telefone / WhatsApp
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  placeholder="(11) 99999-0000"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu.email@exemplo.com"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Mini Biografia / Experiência (Opcional)
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ex: Especialista em corte navalhado com 5 anos de experiência..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={checkingEmail}
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {checkingEmail ? (
                <span>Verificando e-mail...</span>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Confirmar e Entrar na Equipe
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {showOverwriteWarning && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-[100] flex items-start sm:items-center justify-center p-2 sm:p-4 animate-fadeIn overflow-y-auto py-4 sm:py-8 my-auto" id="overwrite-warning-modal">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl relative space-y-4 sm:space-y-5 my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="text-center space-y-3 pt-2">
              <div className="w-14 h-14 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center mx-auto text-red-400">
                <AlertTriangle className="w-7 h-7" />
              </div>
              
              <h3 className="text-lg font-black text-white">E-mail já Cadastrado</h3>
              <p className="text-xs text-slate-300 leading-relaxed px-1">
                Atenção! O e-mail <strong className="text-amber-400">{email}</strong> já possui um cadastro ativo no aplicativo.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed px-1">
                Ao aceitar este convite, os dados de seu perfil de profissional serão substituídos pelos dados do salão <strong className="text-white">{salonConfig?.name || 'que enviou o convite'}</strong>.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => {
                  setShowOverwriteWarning(false);
                  handleSubmit(undefined, true);
                }}
                className="w-full py-3 bg-red-500 hover:bg-red-400 text-white font-black text-xs rounded-2xl transition-all shadow-md flex items-center justify-center gap-2"
              >
                Sim, substituir dados e entrar
              </button>
              <button
                onClick={() => {
                  setShowOverwriteWarning(false);
                }}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-2xl transition-all"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
