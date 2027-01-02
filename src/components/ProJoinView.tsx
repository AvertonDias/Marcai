import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  LogIn,
  AlertTriangle,
  MailCheck,
  RefreshCw
} from 'lucide-react';
import { parseInviteTokenFromHash, ProfessionalInvite } from '../utils/proInvite';
import {
  getProfessionalInviteByToken,
  acceptProfessionalInvite,
  getLinkedProfessionalAccount,
  subscribeToPublicSalonProfile
} from '../utils/firebaseSync';
import { auth, signOut, sendEmailVerification } from '../lib/firebase';

interface ProJoinViewProps {
  salonId: string;
  /** Chamado após o aceite: o App registra o vínculo na sessão. */
  onInviteAccepted: (link: { salonId: string; proId: string }) => void;
  onGoToMainApp: () => void;
  onOpenAuth?: (mode?: 'login' | 'signup') => void;
  currentUser?: any;
}

// Aceite de convite de profissional.
//
// O acesso NÃO nasce de auto-cadastro: o dono gera um link com token
// (7 dias, uso único, vinculado a salão+profissional+e-mail) e o
// vínculo só é criado quando o profissional aceita logado com o
// e-mail convidado verificado. Quem valida é a regra do Firestore.
export const ProJoinView: React.FC<ProJoinViewProps> = ({
  salonId,
  onInviteAccepted,
  onGoToMainApp,
  onOpenAuth,
  currentUser
}) => {
  const [token] = useState<string | null>(() =>
    parseInviteTokenFromHash(window.location.hash)
  );
  const [salonName, setSalonName] = useState<string>('');
  const [proName, setProName] = useState<string>('');
  const [invite, setInvite] = useState<ProfessionalInvite | null>(null);
  const [inviteState, setInviteState] = useState<
    'idle' | 'loading' | 'loaded' | 'unreadable'
  >('idle');
  const [existingLinkSalon, setExistingLinkSalon] = useState<string | null>(null);
  const [emailVerified, setEmailVerified] = useState<boolean>(
    Boolean(currentUser?.emailVerified)
  );
  const [verificationSent, setVerificationSent] = useState<boolean>(false);
  const [accepting, setAccepting] = useState<boolean>(false);
  const [accepted, setAccepted] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Nome do salão (e do profissional) vem do documento público enxuto.
  useEffect(() => {
    if (!salonId) return;
    return subscribeToPublicSalonProfile(salonId, (profile) => {
      if (profile?.config?.name) setSalonName(profile.config.name);
      if (invite?.proId) {
        const pro = profile?.professionals?.find((p) => p.id === invite.proId);
        if (pro?.name) setProName(pro.name);
      }
    });
  }, [salonId, invite?.proId]);

  // Com login feito, tenta ler o convite: só a conta do e-mail
  // convidado (ou o dono) consegue; outra conta recebe recusa.
  useEffect(() => {
    setEmailVerified(Boolean(currentUser?.emailVerified));
    if (!token || !currentUser) {
      setInvite(null);
      setInviteState('idle');
      return;
    }
    let cancelled = false;
    setInviteState('loading');
    getProfessionalInviteByToken(token)
      .then(async (loaded) => {
        if (cancelled) return;
        if (!loaded) {
          setInviteState('unreadable');
          return;
        }
        setInvite(loaded);
        setInviteState('loaded');
        const link = await getLinkedProfessionalAccount(currentUser.email || '');
        if (!cancelled && link && link.salonId !== loaded.salonId) {
          setExistingLinkSalon(link.salonId);
        }
      })
      .catch(() => {
        if (!cancelled) setInviteState('unreadable');
      });
    return () => {
      cancelled = true;
    };
  }, [token, currentUser]);

  const handleSendVerification = async () => {
    setErrorMsg('');
    try {
      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
        setVerificationSent(true);
      }
    } catch {
      setErrorMsg('Não foi possível enviar o e-mail de verificação agora. Tente de novo em alguns minutos.');
    }
  };

  const handleRecheckVerification = async () => {
    setErrorMsg('');
    try {
      await auth.currentUser?.reload();
      await auth.currentUser?.getIdToken(true);
      setEmailVerified(Boolean(auth.currentUser?.emailVerified));
      if (!auth.currentUser?.emailVerified) {
        setErrorMsg('Ainda não consta verificado. Abra o link do e-mail e toque aqui de novo.');
      }
    } catch {
      setErrorMsg('Não foi possível conferir agora. Tente de novo.');
    }
  };

  const handleAccept = async () => {
    if (!token || !invite) return;
    setAccepting(true);
    setErrorMsg('');
    try {
      const link = await acceptProfessionalInvite(token, invite);
      // Token já usado: tira do endereço/histórico do aparelho.
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      onInviteAccepted({ salonId: link.salonId, proId: link.proId });
      setAccepted(true);
    } catch {
      setErrorMsg(
        'Não foi possível aceitar o convite. Ele pode ter expirado, já ter sido usado ou o e-mail da conta não é o convidado. Peça um link novo ao salão.'
      );
    } finally {
      setAccepting(false);
    }
  };

  const handleSwitchAccount = async () => {
    await signOut(auth);
    onOpenAuth?.('login');
  };

  const inviteExpired = invite ? invite.expiresAt.getTime() <= Date.now() : false;
  const inviteUsable =
    invite && invite.status === 'pending' && !inviteExpired && invite.salonId === salonId;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <img src="/icon-192.png" alt="Marcaí" className="w-full h-full object-cover rounded-2xl" />
          </div>
          <span className="inline-block text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full">
            Convite para Profissionais
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            Faça parte da equipe de {salonName || 'nosso Salão'}
          </h2>
        </div>

        {!token ? (
          <div className="text-center space-y-4">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-xs text-slate-300 leading-relaxed">
              Este acesso é só por convite. Peça ao dono do salão o link de
              convite gerado para o seu e-mail (vale 7 dias e só pode ser
              usado uma vez) e abra o link que ele enviar.
            </p>
            <button
              onClick={onGoToMainApp}
              className="w-full py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition-all"
            >
              Voltar
            </button>
          </div>
        ) : accepted ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white">Convite aceito!</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Seu acesso profissional{proName ? <> como <strong>{proName}</strong></> : ''} em{' '}
              <strong>{salonName || 'o salão'}</strong> está liberado.
            </p>
            <button
              onClick={onGoToMainApp}
              className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md flex items-center justify-center gap-2"
            >
              <span>Acessar Área do Profissional</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : !currentUser ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-300 leading-relaxed text-center">
              Você recebeu um convite para entrar na equipe. Para aceitar,
              entre ou crie sua conta <strong>com o e-mail que recebeu o
              convite</strong> — o acesso só é liberado para esse e-mail.
            </p>
            {onOpenAuth && (
              <>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  Criar conta com o e-mail convidado
                </button>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="w-full py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition-all"
                >
                  Já tenho conta — entrar
                </button>
              </>
            )}
          </div>
        ) : inviteState === 'loading' || inviteState === 'idle' ? (
          <p className="text-xs text-slate-300 text-center py-6">Conferindo o convite…</p>
        ) : inviteState === 'unreadable' || !invite ? (
          <div className="text-center space-y-4">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-xs text-slate-300 leading-relaxed">
              Não foi possível validar este convite para a conta{' '}
              <strong className="text-amber-400">{currentUser.email}</strong>.
              O convite é válido só para o e-mail para o qual o salão gerou
              o link. Se você entrou com outro e-mail, troque de conta; se o
              e-mail está certo, peça um link novo ao salão.
            </p>
            <button
              onClick={handleSwitchAccount}
              className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all"
            >
              Trocar de conta
            </button>
          </div>
        ) : invite.email !== (currentUser.email || '').toLowerCase() ? (
          <div className="text-center space-y-4">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-xs text-slate-300 leading-relaxed">
              Este convite é para <strong className="text-amber-400">{invite.email}</strong>,
              mas você está na conta <strong>{currentUser.email}</strong>.
              Envie o link para o profissional ou troque de conta.
            </p>
            <button
              onClick={handleSwitchAccount}
              className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all"
            >
              Trocar de conta
            </button>
          </div>
        ) : !inviteUsable ? (
          <div className="text-center space-y-4">
            <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-xs text-slate-300 leading-relaxed">
              {invite.salonId !== salonId
                ? 'Este link não corresponde ao salão do convite. Peça o link original ao salão.'
                : invite.status === 'used'
                  ? 'Este convite já foi usado. Se foi você que aceitou, entre com sua conta para acessar sua área.'
                  : invite.status === 'revoked'
                    ? 'Este convite foi cancelado pelo salão. Peça um link novo.'
                    : 'Este convite expirou (validade de 7 dias). Peça um link novo ao salão.'}
            </p>
            <button
              onClick={onGoToMainApp}
              className="w-full py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition-all"
            >
              Ir para o aplicativo
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-300 leading-relaxed text-center">
              Convite para <strong className="text-amber-400">{invite.email}</strong>
              {proName ? <> ({proName})</> : ''} entrar na equipe de{' '}
              <strong>{salonName || 'o salão'}</strong>. Válido até{' '}
              {invite.expiresAt.toLocaleDateString('pt-BR')} e de uso único.
            </p>

            {existingLinkSalon && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl leading-relaxed">
                Atenção: esta conta já está vinculada a outro salão. Ao
                aceitar, o acesso passa a ser deste salão.
              </p>
            )}

            {errorMsg && (
              <p className="text-[11px] text-red-300 bg-red-500/10 border border-red-500/30 p-3 rounded-xl leading-relaxed">
                {errorMsg}
              </p>
            )}

            {!emailVerified ? (
              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 space-y-3">
                <p className="text-[11px] text-slate-300 leading-relaxed flex gap-2">
                  <MailCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  Falta confirmar que este e-mail é seu. Toque abaixo para
                  receber um link de verificação em <strong>{invite.email}</strong>,
                  abra o link e volte aqui.
                </p>
                <button
                  onClick={handleSendVerification}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-all"
                >
                  {verificationSent ? 'Reenviar e-mail de verificação' : 'Enviar e-mail de verificação'}
                </button>
                <button
                  onClick={handleRecheckVerification}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Já verifiquei — conferir
                </button>
              </div>
            ) : (
              <button
                onClick={handleAccept}
                disabled={accepting}
                className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {accepting ? 'Aceitando…' : 'Aceitar convite e entrar na equipe'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
