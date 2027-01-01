import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  X,
  CheckCircle2,
  Copy,
  RefreshCw,
  Laptop,
  ShieldCheck,
  Zap,
  AlertCircle,
  ExternalLink,
  LogOut
} from 'lucide-react';
import { formatPhone } from '../utils/phoneMask';
import { getStoredServerToken, storeServerToken, serverTokenHeaders } from '../utils/serverToken';

interface WhatsAppPairingModalProps {
  isOpen: boolean;
  onClose: () => void;
  professionalName?: string;
  defaultPhone?: string;
  apiUrl?: string;
}

export const WhatsAppPairingModal: React.FC<WhatsAppPairingModalProps> = ({
  isOpen,
  onClose,
  professionalName = 'Profissional / Salão',
  defaultPhone = '',
  apiUrl = ''
}) => {
  const [phoneNumber, setPhoneNumber] = useState<string>(defaultPhone || '');
  const [pairingCode, setPairingCode] = useState<string>('');
  const [step, setStep] = useState<'input' | 'code' | 'connected'>('input');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isRealConnected, setIsRealConnected] = useState<boolean>(false);
  const [serverToken, setServerToken] = useState<string>(() => getStoredServerToken());

  const getEndpoint = (path: string) => {
    return `/api/whatsapp${path.startsWith('/') ? path : `/${path}`}`;
  };

  // Poll real status when open
  useEffect(() => {
    if (!isOpen) return;

    const checkStatus = async () => {
      try {
        const res = await fetch(getEndpoint('/status'), { headers: serverTokenHeaders() });
        if (res.ok) {
          const data = await res.json();
          if (data.connected || data.whatsapp) {
            setIsRealConnected(true);
            if (step !== 'connected') {
              setStep('connected');
            }
          } else {
            setIsRealConnected(false);
          }
        }
      } catch (e) {
        // quiet error
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 4000);
    return () => clearInterval(interval);
  }, [isOpen, step, apiUrl]);

  if (!isOpen) return null;

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber || phoneNumber.replace(/\D/g, '').length < 10) {
      alert('Por favor, informe um número de telefone com DDD válido.');
      return;
    }

    setIsLoading(true);
    setStatusMessage(null);

    try {
      const rawDigits = phoneNumber.replace(/\D/g, '');
      const response = await fetch(getEndpoint('/pair-code'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...serverTokenHeaders() },
        body: JSON.stringify({ phone: rawDigits })
      });

      const data = await response.json();

      if (response.ok && (data.pairingCode || data.status === 'already_registered')) {
        setPairingCode(data.pairingCode || 'CONECTADO');
        if (data.status === 'already_registered' || data.connected) {
          setIsRealConnected(true);
          setStep('connected');
        } else {
          setStep('code');
        }
      } else {
        setStatusMessage(data.error || 'Erro ao gerar código com WhatsApp. Tente novamente.');
      }
    } catch (err: any) {
      setStatusMessage('Falha ao conectar com o servidor do Cloud Run / WhatsApp.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyConnection = async () => {
    setIsCheckingStatus(true);
    setStatusMessage(null);
    try {
      const res = await fetch(getEndpoint('/status'), { headers: serverTokenHeaders() });
      if (res.ok) {
        const data = await res.json();
        if (data.connected || data.whatsapp) {
          setIsRealConnected(true);
          setStep('connected');
        } else {
          setIsRealConnected(false);
          setStatusMessage(
            'O celular ainda não concluiu a conexão. Se o seu WhatsApp exibiu "Não foi possível conectar o dispositivo", clique abaixo em "Gerar Novo Código".'
          );
        }
      } else {
        setStatusMessage('Não foi possível verificar a conexão. Tente novamente.');
      }
    } catch (err) {
      setStatusMessage('Erro na verificação de status.');
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(getEndpoint('/logout'), { method: 'POST', headers: serverTokenHeaders() });
      setIsRealConnected(false);
      setStep('input');
      setStatusMessage('Dispositivo desconectado.');
    } catch (e) {
      // ignore
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(pairingCode.replace('-', ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto py-4 sm:py-8 my-auto">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden text-slate-100 font-sans my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
        
        {/* Dark WhatsApp Styled Header */}
        <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                Dispositivos Conectados
              </h3>
              <p className="text-[11px] text-slate-400">
                WhatsApp de {professionalName}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {statusMessage && (
            <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3.5 rounded-2xl text-xs flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div>{statusMessage}</div>
            </div>
          )}

          {step === 'input' && (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-2xl flex items-start gap-3">
                <Zap className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-bold text-emerald-300">Conexão por Código de Pareamento</p>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    Não é necessário câmera para escanear QR Code! O WhatsApp enviará um código oficial de 8 dígitos direto para a tela do seu celular.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Número do WhatsApp com DDD:
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(formatPhone(e.target.value))}
                    placeholder="(11) 99999-8888"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-2xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors font-mono"
                  />
                  <Smartphone className="w-5 h-5 text-slate-500 absolute right-3.5 top-3.5 pointer-events-none" />
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Exemplo: (38) 99121-0466 (com DDD do Brasil)
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Token do servidor WhatsApp:
                </label>
                <input
                  type="password"
                  value={serverToken}
                  onChange={(e) => { setServerToken(e.target.value); storeServerToken(e.target.value); }}
                  placeholder="Token configurado no servidor (fica só neste aparelho)"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-2xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Sem o token, o servidor recusa parear, enviar e desparear.
                </p>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Solicitando Código ao WhatsApp...
                  </>
                ) : (
                  <>
                    Gerar Código de Pareamento Real
                  </>
                )}
              </button>

              <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800 text-[11px] text-slate-400 space-y-1">
                <p className="font-bold text-slate-300 flex items-center gap-1">
                  <ExternalLink className="w-3.5 h-3.5 text-sky-400" /> Dica para automação 100% estável:
                </p>
                <p className="text-slate-400 text-[10px]">
                  Para envio de mensagens automáticas sem precisar confirmar na tela, você também pode utilizar a Evolution API nas Configurações do Salão.
                </p>
              </div>
            </form>
          )}

          {step === 'code' && (
            <div className="space-y-5 animate-fadeIn">
              {/* WhatsApp Display Code Box */}
              <div className="text-center bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-2">
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Código de Pareamento de 8 Dígitos:
                </p>

                <div className="flex items-center justify-center gap-3">
                  <span className="font-mono text-2xl sm:text-3xl font-black text-emerald-400 tracking-wider bg-slate-900 border border-slate-700 px-4 py-2 rounded-2xl">
                    {pairingCode}
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 p-3 rounded-2xl border border-slate-700 transition-colors"
                    title="Copiar Código"
                  >
                    {copied ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
                {copied && <p className="text-[10px] text-emerald-400 font-bold">Copiado para a área de transferência!</p>}
              </div>

              {/* Step-by-step WhatsApp Pairing Guide */}
              <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 space-y-3">
                <p className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" /> Digite no seu Celular AGORA:
                </p>

                <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside leading-relaxed text-[11px]">
                  <li>
                    Abra o <strong className="text-white">WhatsApp</strong> no celular (<span className="text-slate-400">{phoneNumber}</span>).
                  </li>
                  <li>
                    Vá em <strong className="text-white">Dispositivos Conectados</strong> -&gt; <strong className="text-emerald-400">Conectar dispositivo</strong>.
                  </li>
                  <li>
                    No rodapé, toque em <strong className="text-white font-semibold">"Conectar com número de telefone"</strong>.
                  </li>
                  <li>
                    Digite exatamente o código: <span className="font-mono font-bold text-amber-300">{pairingCode}</span>.
                  </li>
                </ol>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleVerifyConnection}
                  disabled={isCheckingStatus}
                  className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isCheckingStatus ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Verificando Conexão do Celular...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Verificar Se Conectou
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={(e) => handleRequestCode(e as any)}
                    className="text-xs font-semibold text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Gerar Novo Código
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep('input')}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Alterar Número
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'connected' && (
            <div className="space-y-4 animate-fadeIn text-center py-2">
              <div className="w-14 h-14 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h4 className="text-base font-extrabold text-white">Dispositivo Vinculado com Sucesso!</h4>
                <p className="text-xs text-slate-400 mt-1">
                  O WhatsApp de {professionalName} (<span className="text-emerald-400 font-mono">{phoneNumber}</span>) está ativo no servidor e pronto para enviar mensagens.
                </p>
              </div>

              {/* Status List */}
              <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 text-left space-y-2">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status do Dispositivo:</p>
                <div className="flex items-center justify-between p-2.5 bg-slate-900 rounded-xl border border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <Laptop className="w-5 h-5 text-sky-400" />
                    <div>
                      <p className="text-xs font-bold text-white">Marcaí WhatsApp Engine</p>
                      <p className="text-[10px] text-emerald-400 font-semibold">Sessão Ativa</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full font-bold">Online</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-2xl transition-colors"
                >
                  Concluir Conexão
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-3 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-xs rounded-2xl border border-rose-500/30 transition-colors flex items-center gap-1"
                  title="Desconectar este dispositivo"
                >
                  <LogOut className="w-4 h-4" />
                  Sair
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Suas mensagens são criptografadas de ponta a ponta pelo WhatsApp.</span>
          </div>
        </div>

      </div>
    </div>
  );
};
