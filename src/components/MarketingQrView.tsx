import React, { useState, useEffect } from 'react';
import {
  QrCode,
  Copy,
  ExternalLink,
  Printer,
  Sparkles,
  Check,
  Smartphone
} from 'lucide-react';
import { SalonConfig, Professional } from '../types';
import { generateQrCodeDataUrl } from '../utils/storage';

interface MarketingQrViewProps {
  salonConfig: SalonConfig;
  professionals?: Professional[];
  salonId?: string;
}

export const MarketingQrView: React.FC<MarketingQrViewProps> = ({
  salonConfig,
  salonId
}) => {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // Compute public link directly for the salon booking page /#agendamento
  const salonParam = salonId ? `?salon=${salonId}` : '';
  const publicUrl = `${window.location.origin}/?salon=${salonId || ''}#agendamento`;

  useEffect(() => {
    if (publicUrl) {
      generateQrCodeDataUrl(publicUrl).then((url) => setQrCodeDataUrl(url));
    }
  }, [publicUrl]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrintFlyer = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-amber-500" />
            Divulgação & QR Code do Salão
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gere o link e o cartaz com QR Code da página pública de agendamento online do salão
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrintFlyer}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            Imprimir Cartaz QR Code
          </button>
        </div>
      </div>

      {/* Shareable Link Box */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
        <label className="block text-xs font-bold text-slate-800">
          Link da Página Pública de Agendamentos do Salão:
        </label>

        <div className="flex items-center gap-2 bg-slate-900 text-white p-3 rounded-xl text-xs">
          <span className="text-amber-400 font-bold shrink-0">Link do Salão:</span>
          <input
            type="text"
            readOnly
            value={publicUrl}
            className="bg-transparent text-slate-300 flex-1 truncate focus:outline-none font-mono text-[11px]"
          />
          <button
            onClick={handleCopyLink}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 shrink-0 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copiado!' : 'Copiar Link'}
          </button>
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 p-1.5 rounded-lg shrink-0"
            title="Abrir Link em Nova Aba"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Printable Poster Flyer Preview */}
      <div className="print:m-0 print:p-0">
        <div className="max-w-md mx-auto bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white rounded-3xl p-8 border-2 border-amber-500/40 shadow-2xl text-center space-y-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-300 text-xs px-3.5 py-1 rounded-full border border-amber-500/30 font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              AGENDE SEU HORÁRIO ONLINE
            </span>
            <h1 className="text-2xl font-black text-white tracking-tight uppercase">
              {salonConfig?.name || 'Nosso Salão'}
            </h1>
            {salonConfig?.slogan && (
              <p className="text-xs text-amber-300 font-medium">
                {salonConfig.slogan}
              </p>
            )}
          </div>

          {/* QR Code Container */}
          <div className="bg-white p-5 rounded-3xl shadow-xl border-4 border-amber-400 inline-block">
            {qrCodeDataUrl ? (
              <img
                src={qrCodeDataUrl}
                alt="QR Code de Agendamento do Salão"
                className="w-56 h-56 mx-auto rounded-xl"
              />
            ) : (
              <div className="w-56 h-56 flex items-center justify-center text-slate-400 text-xs">
                Gerando QR Code...
              </div>
            )}
            <p className="text-[11px] font-bold text-slate-900 mt-2 flex items-center justify-center gap-1">
              <Smartphone className="w-3.5 h-3.5 text-amber-600" />
              Aponte a câmera para agendar!
            </p>
          </div>

          <div className="space-y-1 text-xs text-slate-300 border-t border-slate-800 pt-4">
            <p className="font-semibold text-white">
              Escolha seu serviço, profissional e horário em segundos!
            </p>
            {salonConfig.address && (
              <p className="text-[11px] text-slate-400">
                {salonConfig.address} {salonConfig.phone ? `• ${salonConfig.phone}` : ''}
              </p>
            )}
            <p className="text-[9px] text-amber-400/80 font-semibold uppercase tracking-wider pt-1">
              Plataforma de Agendamentos Marcaí App
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

