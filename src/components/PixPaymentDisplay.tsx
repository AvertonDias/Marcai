import React, { useState, useEffect } from 'react';
import { QrCode, Copy, Check, Info, ShieldCheck } from 'lucide-react';
import { generatePixPayload, generatePixQrCodeDataUrl } from '../utils/pixUtils';
import { formatCurrency } from '../utils/storage';

interface PixPaymentDisplayProps {
  amount: number;
  salonName: string;
  pixKey?: string;
  clientName?: string;
}

export const PixPaymentDisplay: React.FC<PixPaymentDisplayProps> = ({
  amount,
  salonName,
  pixKey,
  clientName
}) => {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const activePixKey = pixKey && pixKey.trim() !== '' ? pixKey.trim() : '11988776655';

  const pixPayload = generatePixPayload({
    pixKey: activePixKey,
    merchantName: salonName || 'Marcaí Studio',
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
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(pixPayload);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-4 text-white space-y-3 shadow-lg my-2">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <QrCode className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Pagamento via PIX</h4>
            <p className="text-[11px] text-slate-400">{salonName || 'Salão'}</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-slate-400 block uppercase">Valor Total</span>
          <span className="text-base font-black text-emerald-400">{formatCurrency(amount)}</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 py-1">
        {/* QR Code Container */}
        <div className="bg-white p-2.5 rounded-xl border border-slate-700 shrink-0 shadow-md">
          {qrCodeUrl ? (
            <img src={qrCodeUrl} alt="QR Code PIX" className="w-36 h-36 object-contain" />
          ) : (
            <div className="w-36 h-36 bg-slate-100 animate-pulse rounded-lg flex items-center justify-center text-slate-400 text-xs font-semibold">
              Gerando QR Code...
            </div>
          )}
        </div>

        {/* Info & Copy Actions */}
        <div className="flex-1 space-y-2.5 w-full text-left">
          {clientName && (
            <p className="text-xs text-slate-300">
              Pagador: <strong className="text-white">{clientName}</strong>
            </p>
          )}

          <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-semibold">Chave PIX registrada:</span>
              <button
                type="button"
                onClick={handleCopyKey}
                className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Chave Copiada!' : 'Copiar Chave'}
              </button>
            </div>
            <p className="text-xs font-mono font-bold text-amber-300 truncate">{activePixKey}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPayload}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Código Pix Copiado!' : 'Copiar Pix Copia e Cola'}
            </button>
          </div>
        </div>
      </div>

      {!pixKey && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-2 text-[11px] text-amber-300 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Usando chave Pix demonstrativa. Altere a chave Pix principal nas Configurações do Salão.</span>
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>Aponte a câmera do aplicativo do seu banco ou use a função Pix Copia e Cola.</span>
      </div>
    </div>
  );
};
