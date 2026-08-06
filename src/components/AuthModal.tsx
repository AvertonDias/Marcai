import React, { useState, useEffect } from 'react';
import { getAdditionalUserInfo } from 'firebase/auth';
import {
  auth,
  googleProvider,
  appleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  User
} from '../lib/firebase';
import { X, Mail, Lock, LogIn, LogOut, UserPlus, AlertCircle, CheckCircle2, ShieldCheck, Copy, Check } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  initialMode?: 'login' | 'signup';
  onAuthSuccess?: (isNewUser: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, currentUser, initialMode = 'login', onAuthSuccess }) => {
  const [isRegistering, setIsRegistering] = useState<boolean>(initialMode === 'signup');

  useEffect(() => {
    setIsRegistering(initialMode === 'signup');
  }, [initialMode, isOpen]);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState<boolean>(false);

  if (!isOpen) return null;

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setErrorMsg(null);
    setSuccessMsg(null);
    setUnauthorizedDomain(null);
    setCopiedDomain(false);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setUnauthorizedDomain(null);

    if (!email || !password) {
      setErrorMsg('Por favor, preencha o e-mail e a senha.');
      return;
    }

    if (isRegistering && password !== confirmPassword) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    if (isRegistering && password.length < 6) {
      setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setLoading(true);

    const wasRegistering = isRegistering;
    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, email, password);
        setSuccessMsg('Conta criada com sucesso! Redirecionando para o cadastro do salão...');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        setSuccessMsg('Login realizado com sucesso!');
      }
      setTimeout(() => {
        onClose();
        if (onAuthSuccess) {
          onAuthSuccess(wasRegistering);
        }
        resetForm();
      }, 1000);
    } catch (err: any) {
      console.error('Auth error:', err);
      let message = 'Ocorreu um erro ao realizar a autenticação.';
      const errCode = err.code || '';
      const errMessage = (err.message || '').toLowerCase();
      
      if (
        errCode === 'auth/invalid-credential' ||
        errCode === 'auth/user-not-found' ||
        errCode === 'auth/wrong-password' ||
        errMessage.includes('invalid-credential') ||
        errMessage.includes('user-not-found') ||
        errMessage.includes('wrong-password')
      ) {
        message = 'E-mail ou senha incorretos.';
      } else if (errCode === 'auth/email-already-in-use' || errMessage.includes('email-already-in-use')) {
        message = 'Este e-mail já está em uso por outra conta.';
      } else if (errCode === 'auth/invalid-email' || errMessage.includes('invalid-email')) {
        message = 'Formato de e-mail inválido.';
      } else if (errCode === 'auth/weak-password' || errMessage.includes('weak-password')) {
        message = 'A senha deve conter no mínimo 6 caracteres.';
      }
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setUnauthorizedDomain(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const isNewUser = getAdditionalUserInfo(result)?.isNewUser || false;
      setSuccessMsg('Autenticado com sucesso via Google!');
      setTimeout(() => {
        onClose();
        if (onAuthSuccess) onAuthSuccess(isNewUser);
        resetForm();
      }, 1000);
    } catch (err: any) {
      console.error('Google Auth Error:', err);
      if (err.code === 'auth/unauthorized-domain') {
        const domain = window.location.hostname;
        setUnauthorizedDomain(domain);
        setErrorMsg('Domínio não autorizado para login social no Firebase.');
      } else if (err.code !== 'auth/popup-closed-by-user') {
        setErrorMsg('Falha ao autenticar com o Google. Verifique se os pop-ups estão permitidos.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAppleLogin = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setUnauthorizedDomain(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, appleProvider);
      const isNewUser = getAdditionalUserInfo(result)?.isNewUser || false;
      setSuccessMsg('Autenticado com sucesso via Apple!');
      setTimeout(() => {
        onClose();
        if (onAuthSuccess) onAuthSuccess(isNewUser);
        resetForm();
      }, 1000);
    } catch (err: any) {
      console.error('Apple Auth Error:', err);
      if (err.code === 'auth/unauthorized-domain') {
        const domain = window.location.hostname;
        setUnauthorizedDomain(domain);
        setErrorMsg('Domínio não autorizado para login social no Firebase.');
      } else if (err.code !== 'auth/popup-closed-by-user') {
        setErrorMsg('Falha ao autenticar com a Apple. Certifique-se de que o provedor Apple está ativado no Firebase Console.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      setSuccessMsg('Sessão encerrada com sucesso.');
      setTimeout(() => {
        onClose();
        resetForm();
      }, 1000);
    } catch (err) {
      setErrorMsg('Erro ao fazer logout.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto py-4 sm:py-8 my-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden relative my-auto max-h-[calc(100vh-2rem)] flex flex-col overflow-y-auto">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white bg-slate-800/80 p-1.5 rounded-full hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
              Marcaí Auth
            </span>
          </div>
          <h3 className="text-xl font-black tracking-tight text-white">
            {currentUser ? 'Sua Conta' : isRegistering ? 'Criar Nova Conta' : 'Acessar a Plataforma'}
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            {currentUser
              ? 'Você está autenticado no Marcaí App.'
              : isRegistering
              ? 'Preencha seus dados para começar no Marcaí'
              : 'Entre com e-mail, Google ou Apple para sincronizar seus dados.'}
          </p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Status Messages */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {unauthorizedDomain && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold text-amber-950">
                <span>Domínio do Iframe/Preview:</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(unauthorizedDomain);
                    setCopiedDomain(true);
                    setTimeout(() => setCopiedDomain(false), 2000);
                  }}
                  className="px-2.5 py-1 bg-amber-200 hover:bg-amber-300 text-amber-950 rounded-lg text-[11px] flex items-center gap-1 font-bold transition-colors shrink-0"
                >
                  {copiedDomain ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                  {copiedDomain ? 'Copiado!' : 'Copiar Domínio'}
                </button>
              </div>
              <div className="bg-white p-2 rounded-xl border border-amber-200 font-mono text-[11px] text-slate-800 break-all select-all font-semibold">
                {unauthorizedDomain}
              </div>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                💡 No Firebase Console (conforme sua imagem), clique no botão azul <strong>Adicionar domínio</strong> e cole exatamente o domínio acima.
                <br />
                <em>Alternativa imediata: Você também pode usar a opção de <strong>E-mail e Senha</strong> abaixo para criar/entrar sem precisar autorizar domínios!</em>
              </p>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {currentUser ? (
            /* User Info View */
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'Usuário'}
                    className="w-12 h-12 rounded-full border border-slate-300 object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-amber-500 text-slate-950 font-black text-lg flex items-center justify-center">
                    {(currentUser.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="overflow-hidden">
                  <h4 className="font-bold text-slate-900 text-sm truncate">
                    {currentUser.displayName || 'Usuário Marcaí'}
                  </h4>
                  <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                  <span className="inline-block mt-1 text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                    Sessão Ativa
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loading}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-rose-600/20 disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
                Sair da Conta
              </button>
            </div>
          ) : (
            /* Login / Register Form */
            <>
              {/* Toggle Login/Register */}
              <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegistering(false);
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                    !isRegistering
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRegistering(true);
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                    isRegistering
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Criar Conta
                </button>
              </div>

              {/* Social Logins */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-2xl text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  Google
                </button>

                <button
                  type="button"
                  onClick={handleAppleLogin}
                  disabled={loading}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 bg-black hover:bg-slate-800 text-white border border-black rounded-2xl text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 170 170">
                    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.82.25-9.74-1.84-14.76-6.28-3.26-2.82-7.18-7.58-11.75-14.28-6.19-9.13-11.09-19.46-14.71-31.01-3.62-11.54-5.43-22.38-5.43-32.52 0-14.86 3.73-27.13 11.19-36.8 7.46-9.67 16.92-14.63 28.38-14.88 4.81 0 10.15 1.25 16.02 3.75 5.87 2.49 9.87 3.74 12 3.74 1.7 0 5.75-1.28 12.16-3.84 6.41-2.57 11.49-3.71 15.24-3.43 11.12.75 20.19 4.87 27.21 12.37-9.88 5.99-14.67 14.37-14.37 25.13.3 8.37 3.49 15.42 9.58 21.13 6.09 5.72 13.36 9.06 21.8 10.02-2.12 6.38-4.8 12.69-8.04 18.93zM119.22 31.08c0-6.72 2.43-13.18 7.29-19.38 4.86-6.2 10.98-10.12 18.36-11.7 1.03 7.82-1.35 15.15-7.14 21.99-5.79 6.84-12.44 10.68-19.95 11.53-.35-.81-.56-1.62-.56-2.44z" />
                  </svg>
                  Apple
                </button>
              </div>

              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200"></div>
                </div>
                <div className="relative flex justify-center text-[10px] uppercase tracking-wider">
                  <span className="bg-white px-3 text-slate-400 font-bold">
                    Ou com e-mail e senha
                  </span>
                </div>
              </div>

              {/* Email Form */}
              <form onSubmit={handleEmailAuth} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Endereço de E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Sua Senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      name="password"
                      autoComplete={isRegistering ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
                    />
                  </div>
                </div>

                {isRegistering && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Confirme a Senha
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="password"
                        name="confirmPassword"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                        }}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black rounded-2xl text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-amber-500/20 disabled:opacity-50 mt-2"
                >
                  {isRegistering ? (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Criar Minha Conta
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      Entrar na Conta
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
