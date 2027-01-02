import React, { useState, useEffect } from 'react';
import { QrCode, Copy, Check, Info, ShieldCheck, Sparkles, Building2 } from 'lucide-react';
import { generatePixPayload, generatePixQrCodeDataUrl, normalizePixKey } from '../utils/pixUtils';
import { formatCurrency } from '../utils/storage';

interface PixPaymentDisplayProps {
  amount: number;
  salonName: string;
  pixKey?: string;
  pixKeyType?: string;
  pixBeneficiaryName?: string;
  pixCity?: string;
  clientName?: string;
  serviceName?: string;
  theme?: 'light' | 'dark';
}

export const PixPaymentDisplay: React.FC<PixPaymentDisplayProps> = ({
  amount,
  salonName,
  pixKey,
  pixKeyType,
  pixBeneficiaryName,
  pixCity,
  clientName,
  serviceName,
  theme = 'dark'
}) => {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const activePixKey = pixKey && pixKey.trim() !== '' ? pixKey.trim() : '11988776655';
  const beneficiary = pixBeneficiaryName && pixBeneficiaryName.trim() !== '' ? pixBeneficiaryName.trim() : (salonName || 'Salão de Beleza');
  const city = pixCity && pixCity.trim() !== '' ? pixCity.trim() : 'SAO PAULO';

  const pixPayload = generatePixPayload({
    pixKey: normalizePixKey(activePixKey, pixKeyType),
    merchantName: beneficiary,
    merchantCity: city,
    amount: amount
  });

  useEffect(() => {
    let isMounted = true;
    generatePixQrCodeDataUrl(pixPayload).then((dataUrl) => {
      if (isMounted) {
        setQrCodeUrl(dataUrl);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [pixPayload]);

  const handleCopyKey = () => {
    navigator.clipboard.writeText(activePixKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(pixPayload);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const isLight = theme === 'light';

  return (
    <div
      className={`rounded-2xl p-4 border transition-all space-y-3.5 my-2 shadow-lg ${
        isLight
          ? 'bg-slate-900 text-white border-emerald-500/40 shadow-emerald-950/20'
          : 'bg-slate-900/95 text-white border-emerald-500/30 shadow-slate-950/50'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <QrCode className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-black text-white tracking-wide uppercase">Pagar com PIX</h4>
              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-1.5 py-0.2 rounded font-bold border border-emerald-500/30">
                Instantâneo
              </span>
            </div>
            <p className="text-[11px] text-slate-300 font-medium truncate max-w-[200px]">{beneficiary}</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-slate-400 block uppercase font-medium">Valor Total</span>
          <span className="text-base sm:text-lg font-black text-emerald-400">{formatCurrency(amount)}</span>
        </div>
      </div>

      {/* Main Grid: QR Code + Key/Details */}
      <div className="flex flex-col sm:flex-row items-center gap-4 py-1">
        {/* QR Code Container */}
        <div className="bg-white keep-light p-2.5 rounded-2xl border-2 border-emerald-500/30 shrink-0 shadow-md flex flex-col items-center justify-center">
          {qrCodeUrl ? (
            <img
              src={qrCodeUrl}
              alt="QR Code PIX"
              className="w-36 h-36 sm:w-40 sm:h-40 object-contain rounded-lg"
            />
          ) : (
            <div className="w-36 h-36 sm:w-40 sm:h-40 bg-slate-100 animate-pulse rounded-lg flex items-center justify-center text-slate-400 text-xs font-semibold">
              Gerando QR Code...
            </div>
          )}
          <span className="text-[10px] text-slate-600 font-bold mt-1 tracking-tight">
            Escaneie com o app do seu Banco
          </span>
        </div>

        {/* Info & Copy Actions */}
        <div className="flex-1 space-y-2.5 w-full text-left">
          {(clientName || serviceName) && (
            <div className="bg-slate-800/60 p-2 rounded-xl text-xs space-y-0.5 border border-slate-700/50">
              {serviceName && (
                <p className="text-slate-300">
                  Serviço: <strong className="text-amber-300">{serviceName}</strong>
                </p>
              )}
              {clientName && (
                <p className="text-slate-300">
                  Cliente: <strong className="text-white">{clientName}</strong>
                </p>
              )}
            </div>
          )}

          {/* Pix Key Box */}
          <div className="bg-slate-800/90 p-2.5 rounded-xl border border-slate-700 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                <Building2 className="w-3 h-3 text-emerald-400" />
                Chave PIX:
              </span>
              <button
                type="button"
                onClick={handleCopyKey}
                className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors px-2 py-0.5 bg-emerald-500/10 rounded-md hover:bg-emerald-500/20"
              >
                {copiedKey ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedKey ? 'Copiada!' : 'Copiar Chave'}
              </button>
            </div>
            <p className="text-xs font-mono font-bold text-amber-300 select-all break-all bg-slate-900/80 px-2 py-1 rounded border border-slate-700/80">
              {activePixKey}
            </p>
          </div>

          {/* Pix Copia e Cola Button */}
          <div>
            <button
              type="button"
              onClick={handleCopyPayload}
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
            >
              {copiedCode ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
              {copiedCode ? 'Código Pix Copiado com Sucesso!' : 'Copiar Código Pix Copia e Cola'}
            </button>
          </div>
        </div>
      </div>

      {!pixKey && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-2 text-[11px] text-amber-300 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Chave demonstrativa ativa. Configure sua chave Pix oficial nas Configurações do Salão.</span>
        </div>
      )}

      {/* Security Tip */}
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>Pagamento seguro via Banco Central do Brasil. A confirmação do agendamento é imediata.</span>
      </div>
    </div>
  );
};

