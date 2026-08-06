import React, { useState, useEffect } from 'react';
import {
  QrCode,
  Copy,
  ExternalLink,
  Printer,
  Sparkles,
  Check,
  Smartphone,
  Share2,
  MessageCircle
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
  const [copiedMessage, setCopiedMessage] = useState<boolean>(false);

  // Compute public link directly for the salon booking page /#agendamento
  const publicUrl = `${window.location.origin}/?salon=${salonId || ''}#agendamento`;

  // Custom Message State for sharing
  const [shareMessage, setShareMessage] = useState<string>(() => {
    return `Olá! Agende seu horário online no ${salonConfig?.name || 'nosso salão'} de forma super rápida e prática. Acesse nosso link de agendamento online, escolha o serviço e o melhor profissional: ${publicUrl}`;
  });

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

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(shareMessage);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2500);
  };

  const handleShareNative = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Agendamento Online - ${salonConfig?.name || 'Salão'}`,
          text: shareMessage,
          url: publicUrl,
        });
      } catch (err) {
        console.log('Cancelado ou erro ao compartilhar:', err);
      }
    } else {
      handleCopyMessage();
    }
  };

  const handleShareWhatsApp = () => {
    const encodedText = encodeURIComponent(shareMessage);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
    window.open(whatsappUrl, '_blank');
  };

  const handlePrintFlyer = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .printable-qr-poster, .printable-qr-poster * {
            visibility: visible !important;
          }
          .printable-qr-poster {
            position: absolute !important;
            left: 50% !important;
            top: 50% !important;
            transform: translate(-50%, -50%) !important;
            width: 100% !important;
            max-width: 500px !important;
            height: auto !important;
            box-shadow: none !important;
            border: 4px solid #f59e0b !important;
            background: linear-gradient(to bottom, #020617, #0f172a, #020617) !important;
            color: white !important;
            border-radius: 24px !important;
            padding: 2.5rem !important;
            margin: 0 !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>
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

      {/* Shareable Link & Message Box */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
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

        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Mensagem de Divulgação Personalizada:
            </label>
            <p className="text-[10px] text-slate-500 mb-2">
              Personalize a mensagem abaixo que será enviada aos seus clientes junto com o link de agendamento:
            </p>
            <textarea
              rows={3}
              value={shareMessage}
              onChange={(e) => setShareMessage(e.target.value)}
              className="w-full text-xs p-3 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-amber-500 transition-colors text-slate-700 resize-none"
              placeholder="Digite sua mensagem de divulgação..."
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
            <button
              onClick={handleShareWhatsApp}
              className="w-full sm:flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-sm transition-all active:scale-98"
            >
              <MessageCircle className="w-4 h-4" />
              Compartilhar no WhatsApp
            </button>

            <button
              onClick={handleShareNative}
              className="w-full sm:flex-1 flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-sm transition-all active:scale-98"
            >
              <Share2 className="w-4 h-4 text-amber-400" />
              {navigator.share ? 'Compartilhar por...' : 'Copiar Mensagem'}
            </button>

            {!navigator.share && (
              <button
                onClick={handleCopyMessage}
                className="w-full sm:w-auto flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs py-2.5 px-4 rounded-xl transition-all"
              >
                {copiedMessage ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                {copiedMessage ? 'Copiada!' : 'Copiar Texto'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Printable Poster Flyer Preview */}
      <div className="print:m-0 print:p-0 flex justify-center">
        <div className="printable-qr-poster max-w-md mx-auto bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white rounded-3xl p-8 border-2 border-amber-500/40 shadow-2xl text-center space-y-6 relative overflow-hidden">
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

