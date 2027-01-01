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
  MessageCircle,
  FileText,
  MapPin,
  RotateCcw
} from 'lucide-react';
import { SalonConfig, Professional } from '../types';
import { generateQrCodeDataUrl } from '../utils/storage';
import { getThemePalette } from '../utils/themeEngine';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas-pro';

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
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);

  // Compute theme palette
  const palette = getThemePalette(salonConfig?.theme);
  const isLight = salonConfig?.theme?.mode === 'light';

  // Computed poster styles for light/dark mode
  const posterBg = isLight ? '#ffffff' : '#020617';
  const posterText = isLight ? '#0f172a' : '#ffffff';
  const posterSubText = isLight ? '#475569' : '#cbd5e1';
  const posterBorder = palette.primary;

  // Compute public link directly for the salon booking page /#agendamento
  const publicUrl = `${window.location.origin}/?salon=${salonId || ''}#agendamento`;

  const defaultMessage = `Olá! Agende seu horário online no ${salonConfig?.name || 'nosso salão'} de forma super rápida e prática. Acesse nosso link de agendamento online, escolha o serviço e o melhor profissional:`;

  // Custom Message State for sharing
  const [shareMessage, setShareMessage] = useState<string>(() => {
    const saved = localStorage.getItem('marcat_marketing_msg');
    return saved || defaultMessage;
  });

  const fullShareMessage = `${shareMessage.trim()}\n\n${publicUrl}`;

  const handleShareMessageChange = (val: string) => {
    setShareMessage(val);
    localStorage.setItem('marcat_marketing_msg', val);
  };

  const handleRevertMessage = () => {
    setShareMessage(defaultMessage);
    localStorage.removeItem('marcat_marketing_msg');
  };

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
    navigator.clipboard.writeText(fullShareMessage);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2500);
  };

  const handleShareNative = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Agendamento Online - ${salonConfig?.name || 'Salão'}`,
          text: fullShareMessage,
        });
      } catch (err) {
        console.log('Cancelado ou erro ao compartilhar:', err);
      }
    } else {
      handleCopyMessage();
    }
  };

  const handleShareWhatsApp = () => {
    const encodedText = encodeURIComponent(fullShareMessage);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleSaveAsPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);

    try {
      // Ensure qrCodeDataUrl is ready, generate if missing
      let currentQr = qrCodeDataUrl;
      if (!currentQr && publicUrl) {
        currentQr = await generateQrCodeDataUrl(publicUrl);
        setQrCodeDataUrl(currentQr);
      }

      // Give the DOM time to render the QR code image
      await new Promise((resolve) => setTimeout(resolve, 800));

      const posterEl = document.getElementById('printable-qr-poster-card');
      if (!posterEl) {
        alert('Elemento do cartaz não encontrado.');
        setIsGeneratingPdf(false);
        return;
      }

      // Explicitly inject the QR code source to the DOM image tag to guarantee it's loaded
      const imgElement = posterEl.querySelector('img') as HTMLImageElement;
      if (imgElement && currentQr) {
        imgElement.src = currentQr;
      }

      // Ensure all images inside poster are loaded
      const images = Array.from(posterEl.querySelectorAll('img'));
      await Promise.all(
        images.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        })
      );

      const canvas = await html2canvas(posterEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: posterBg
      });
      const imgData = canvas.toDataURL('image/png');

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeightPage = pdf.internal.pageSize.getHeight();
      
      // Calculate dimensions so the poster takes up a smaller portion of the page (e.g., 100mm wide)
      const targetWidth = 100;
      const targetHeight = (canvas.height * targetWidth) / canvas.width;

      const x = (pdfWidth - targetWidth) / 2;
      const y = (pdfHeightPage - targetHeight) / 2;

      pdf.addImage(imgData, 'PNG', x, y > 0 ? y : 10, targetWidth, targetHeight);
      pdf.save(`cartaz-qrcode-${(salonConfig?.name || 'salao').toLowerCase().replace(/\s+/g, '-')}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Não foi possível gerar o PDF. Tente novamente.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintFlyer = () => {
    try {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Cartaz QR Code - ${salonConfig?.name || 'Salão'}</title>
              <meta charset="utf-8" />
              <style>
                body {
                  font-family: system-ui, -apple-system, sans-serif;
                  background: ${isLight ? '#f8fafc' : '#020617'};
                  color: ${posterText};
                  display: flex;
                  justify-content: center;
                  align-items: center;
                  min-height: 100dvh;
                  margin: 0;
                  padding: 20px;
                  box-sizing: border-box;
                }
                .poster {
                  background: ${isLight ? '#ffffff' : 'linear-gradient(to bottom, #020617, #0f172a, #020617)'};
                  border: 3px solid ${palette.primary};
                  border-radius: 24px;
                  padding: 28px;
                  max-width: 440px;
                  width: 100%;
                  text-align: center;
                  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
                }
                .badge {
                  background: ${palette.primary}33;
                  color: ${isLight ? palette.primary : palette.accent};
                  font-size: 11px;
                  font-weight: bold;
                  padding: 4px 12px;
                  border-radius: 9999px;
                  border: 1px solid ${palette.primary}66;
                  display: inline-block;
                  margin-bottom: 12px;
                }
                h1 {
                  font-size: 24px;
                  font-weight: 900;
                  margin: 0 0 4px 0;
                  text-transform: uppercase;
                  color: ${posterText};
                }
                .slogan {
                  font-size: 13px;
                  color: ${isLight ? palette.primary : palette.accent};
                  margin-bottom: 16px;
                }
                .qr-box {
                  background: #ffffff;
                  padding: 18px;
                  border-radius: 24px;
                  border: 4px solid ${palette.primary};
                  display: inline-block;
                  margin-bottom: 16px;
                }
                .qr-box img {
                  width: 210px;
                  height: 210px;
                  display: block;
                  margin: 0 auto;
                }
                .qr-sub {
                  color: #0f172a;
                  font-size: 12px;
                  font-weight: bold;
                  margin-top: 10px;
                }
                .placement-tip {
                  background: ${isLight ? '#f1f5f9' : 'rgba(255, 255, 255, 0.05)'};
                  border: 1px dashed ${palette.primary};
                  border-radius: 12px;
                  padding: 10px;
                  margin-bottom: 16px;
                  font-size: 11px;
                  color: ${isLight ? '#334155' : '#e2e8f0'};
                  text-align: left;
                }
                .placement-tip strong {
                  color: ${isLight ? palette.primary : palette.accent};
                  display: block;
                  margin-bottom: 2px;
                }
                .footer-text {
                  font-size: 12px;
                  color: ${posterSubText};
                  border-top: 1px solid ${isLight ? '#e2e8f0' : '#1e293b'};
                  padding-top: 14px;
                }
                .address {
                  font-size: 11px;
                  color: ${isLight ? '#64748b' : '#94a3b8'};
                  margin-top: 4px;
                }
                @media print {
                  body { background: white; padding: 0; align-items: flex-start; justify-content: center; display: flex; }
                  .poster { 
                    max-width: 10cm; 
                    margin-top: 2cm;
                    border-color: ${palette.primary} !important; 
                    -webkit-print-color-adjust: exact; 
                    print-color-adjust: exact; 
                  }
                }
              </style>
            </head>
            <body>
              <div class="poster">
                <div class="badge font-bold">✨ AGENDE SEU HORÁRIO ONLINE</div>
                <h1>${salonConfig?.name || 'Nosso Salão'}</h1>
                ${salonConfig?.slogan ? `<div class="slogan">${salonConfig.slogan}</div>` : ''}
                <div class="qr-box">
                  <img src="${qrCodeDataUrl}" alt="QR Code" />
                  <div class="qr-sub">📱 Aponte a câmera para agendar!</div>
                </div>
                <div class="placement-tip">
                  <strong>📍 Sugestão de Localização:</strong>
                  Coloque na recepção, balcão de atendimento ou nos espelhos das bancadas para fácil visualização dos clientes.
                </div>
                <div class="footer-text">
                  <strong>Escolha seu serviço, profissional e horário em segundos!</strong>
                  ${salonConfig?.address ? `<div class="address">${salonConfig.address} ${salonConfig?.phone ? '• ' + salonConfig.phone : ''}</div>` : ''}
                </div>
              </div>
              <script>
                window.onload = function() {
                  window.print();
                };
              </script>
            </body>
          </html>
        `);
        printWindow.document.close();
      } else {
        window.print();
      }
    } catch (e) {
      console.warn('Sandbox blocked window.open or print, calling window.print():', e);
      try {
        window.print();
      } catch (err) {
        alert('Para imprimir, abra o aplicativo em uma nova aba ou baixe a imagem do QR Code.');
      }
    }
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
            border: 4px solid ${palette.primary} !important;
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
            <QrCode className="w-5 h-5" style={{ color: palette.primary }} />
            Divulgação & QR Code do Salão
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gere o link e o cartaz com QR Code da página pública de agendamento online do salão
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSaveAsPdf}
            disabled={isGeneratingPdf}
            className="flex items-center gap-2 font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50"
            style={{ backgroundColor: palette.primary, color: palette.buttonText || '#ffffff' }}
          >
            <FileText className="w-4 h-4" />
            {isGeneratingPdf ? 'Gerando PDF...' : 'Salvar Cartaz em PDF'}
          </button>
        </div>
      </div>

      {/* Shareable Link & Message Box */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Link da Página Pública de Agendamentos do Salão:
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="flex-1 font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm text-xs"
              style={{ backgroundColor: palette.primary, color: palette.buttonText || '#ffffff' }}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado!' : 'Copiar Link'}
            </button>

            <button
              onClick={async () => {
                if (navigator.share) {
                  try {
                    await navigator.share({
                      title: `Agendamento Online - ${salonConfig?.name || 'Salão'}`,
                      url: publicUrl,
                    });
                  } catch (err) {
                    console.log('Cancelado ou erro ao compartilhar:', err);
                  }
                } else {
                  handleCopyLink();
                }
              }}
              className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4" style={{ color: palette.accent }} />
              Compartilhar Link
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Mensagem de Divulgação Personalizada:
            </label>
            <div className="flex items-center justify-between mb-2 gap-2">
              <p className="text-[10px] text-slate-500">
                Personalize a mensagem abaixo que será enviada aos seus clientes junto com o link de agendamento:
              </p>
              {shareMessage !== defaultMessage && (
                <button
                  onClick={handleRevertMessage}
                  className="text-[10px] flex items-center gap-1 text-slate-500 hover:text-slate-800 transition-colors shrink-0 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-md font-semibold"
                  title="Restaurar mensagem original"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restaurar
                </button>
              )}
            </div>
            
            <div 
              className="w-full rounded-xl bg-slate-50 border transition-all overflow-hidden focus-within:ring-1"
              style={{ 
                borderColor: palette.primary + '40', 
                '--tw-ring-color': palette.primary 
              } as React.CSSProperties}
            >
              <textarea
                rows={3}
                value={shareMessage}
                onChange={(e) => handleShareMessageChange(e.target.value)}
                className="w-full text-xs p-3 bg-transparent focus:outline-none text-slate-700 resize-none border-none m-0 block"
                placeholder="Digite sua mensagem de divulgação..."
              />
              <div className="px-3 pb-3 text-[11px] text-slate-500 break-all select-all flex flex-col gap-1 border-t border-slate-200/60 pt-2 bg-slate-100/50">
                <span className="font-semibold text-slate-400 text-[9px] uppercase tracking-wider">Link Anexado (Não editável)</span>
                <span className="text-slate-600">{publicUrl}</span>
              </div>
            </div>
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
              <Share2 className="w-4 h-4" style={{ color: palette.accent }} />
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

      {/* Professional Guide Notice */}
      <div className="max-w-md mx-auto bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-xs space-y-2 text-slate-800">
        <p className="font-bold text-amber-900 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
          Guia de Instalação para o Profissional (Não sai no PDF do cartaz):
        </p>
        <p className="text-slate-700 leading-relaxed">
          Recomendamos fixar o cartaz em locais de alta visibilidade, como o <strong>balcão de recepção</strong>, <strong>espelhos das bancadas</strong> ou na <strong>área de espera</strong>. 
          {/* Se a porta for de vidro */}
          <span className="block mt-1 font-semibold text-amber-950">
            💡 Dica especial: Se o seu estabelecimento possui porta ou vitrine de vidro, cole o QR Code virado para a rua/fora para que os clientes possam agendar mesmo quando o salão estiver fechado!
          </span>
        </p>
      </div>

      {/* Printable Poster Flyer Preview */}
      <div className="print:m-0 print:p-0 flex justify-center">
        <div 
          id="printable-qr-poster-card"
          className="printable-qr-poster max-w-md mx-auto text-center space-y-6 relative overflow-hidden"
          style={{ 
            backgroundColor: posterBg, 
            color: posterText,
            borderRadius: '24px',
            padding: '32px',
            border: `2px solid ${palette.primary}88`,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
          }}
        >
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 rounded-full blur-3xl pointer-events-none" style={{ backgroundColor: `${palette.primary}22` }} />

          <div className="space-y-2">
            <span 
              className="inline-flex items-center gap-1.5 text-xs px-3.5 py-1 rounded-full font-bold"
              style={{ backgroundColor: `${palette.primary}33`, color: isLight ? palette.primary : palette.accent, border: `1px solid ${palette.primary}66` }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AGENDE SEU HORÁRIO ONLINE
            </span>
            <h1 className="text-2xl font-black tracking-tight uppercase" style={{ color: posterText }}>
              {salonConfig?.name || 'Nosso Salão'}
            </h1>
            {salonConfig?.slogan && (
              <p className="text-xs font-medium" style={{ color: isLight ? palette.primary : palette.accent }}>
                {salonConfig.slogan}
              </p>
            )}
          </div>

          {/* QR Code Container */}
          <div 
            className="p-5 rounded-3xl shadow-xl inline-block"
            style={{ backgroundColor: isLight ? '#f8fafc' : '#ffffff', border: `4px solid ${palette.primary}` }}
          >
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
            <p className="text-[11px] font-bold mt-2 flex items-center justify-center gap-1" style={{ color: '#0f172a' }}>
              <Smartphone className="w-3.5 h-3.5" style={{ color: palette.primary }} />
              Aponte a câmera para agendar!
            </p>
          </div>

          <div className="space-y-1 text-xs pt-4" style={{ color: posterSubText, borderTop: `1px solid ${isLight ? '#cbd5e1' : '#1e293b'}` }}>
            <p className="font-semibold" style={{ color: posterText }}>
              Escolha seu serviço, profissional e horário em segundos!
            </p>
            {salonConfig.address && (
              <p className="text-[11px]" style={{ color: posterSubText }}>
                {salonConfig.address} {salonConfig.phone ? `• ${salonConfig.phone}` : ''}
              </p>
            )}
            <p className="text-[9px] font-semibold uppercase tracking-wider pt-1" style={{ color: `${isLight ? palette.primary : palette.accent}cc` }}>
              Plataforma de Agendamentos Marcaí App
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

