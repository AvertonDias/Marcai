import React, { useState } from 'react';
import { Download, X, Smartphone, Share, PlusSquare, Sparkles, CheckCircle2, Menu } from 'lucide-react';

interface PwaInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  deferredPrompt: any;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  isOpen,
  onClose,
  deferredPrompt
}) => {
  const [showIosGuide, setShowIosGuide] = useState<boolean>(false);
  const [showBrowserGuide, setShowBrowserGuide] = useState<boolean>(false);
  const [installedSuccess, setInstalledSuccess] = useState<boolean>(false);

  if (!isOpen) return null;

  const isIOS = () => {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setInstalledSuccess(true);
          localStorage.setItem('marcat_pwa_prompted', 'true');
          setTimeout(() => onClose(), 1800);
          return;
        }
      } catch (err) {
        console.warn('Error triggering deferred prompt:', err);
      }
    }

    if (isIOS()) {
      setShowIosGuide(true);
      return;
    }

    // Instead of browser alert, toggle direct in-modal browser guide
    setShowBrowserGuide(true);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 animate-fadeIn overflow-y-auto py-4 sm:py-8 my-auto" id="pwa-install-modal">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-4 sm:p-6 shadow-2xl relative space-y-4 sm:space-y-5 overflow-y-auto my-auto max-h-[calc(100dvh-2rem)] flex flex-col">
        {/* Decorative ambient light */}
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

        <button
          onClick={() => {
            localStorage.setItem('marcat_pwa_prompted', 'true');
            onClose();
          }}
          className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-800 p-1.5 rounded-full border border-slate-800 transition-colors"
          aria-label="Fechar"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-3 pt-2">
          <div className="w-14 h-14 bg-gradient-to-tr from-amber-500 to-amber-300 rounded-2xl flex items-center justify-center mx-auto text-slate-950 shadow-lg">
            <Smartphone className="w-7 h-7" />
          </div>
          
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3" /> Aplicativo PWA
            </span>
            <h3 className="text-lg font-black text-white">Instalar o Marcaí no Celular</h3>
          </div>
          
          <p className="text-xs text-slate-400 leading-relaxed px-2">
            Acesse seu salão rapidamente como um app nativo, sem precisar digitar o site no navegador!
          </p>
        </div>

        {installedSuccess ? (
          <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-2xl text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <p className="text-xs font-bold text-emerald-400">Instalação iniciada com sucesso!</p>
            <p className="text-[10px] text-slate-300">O ícone do Marcaí foi adicionado à sua tela inicial.</p>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            {/* Primary Direct Install Button */}
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 active:scale-98 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4.5 h-4.5" />
              Instalar Aplicativo Agora
            </button>

            {/* iOS Detailed Step Guide if requested */}
            {(showIosGuide || isIOS()) && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-xs text-slate-300 animate-fadeIn">
                <p className="font-bold text-center text-amber-400 text-[11px]">Passos no iPhone / iPad (Safari):</p>
                <ol className="space-y-2 list-decimal list-inside text-[11px] leading-relaxed text-slate-300">
                  <li>
                    Toque no ícone <strong className="text-white">Compartilhar</strong> no Safari:
                    <Share className="w-3.5 h-3.5 inline-block mx-1 text-sky-400" />
                  </li>
                  <li>
                    Selecione <strong className="text-white">Adicionar à Tela de Início</strong>:
                    <PlusSquare className="w-3.5 h-3.5 inline-block mx-1 text-emerald-400" />
                  </li>
                  <li>Toque em <strong className="text-white">Adicionar</strong> no canto superior.</li>
                </ol>
              </div>
            )}

            {/* Android / Desktop Browser Guide if deferredPrompt was not instantly fired */}
            {showBrowserGuide && !isIOS() && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-xs text-slate-300 animate-fadeIn">
                <p className="font-bold text-center text-amber-400 text-[11px]">Como instalar no Android / Computador:</p>
                <ol className="space-y-2 list-decimal list-inside text-[11px] leading-relaxed text-slate-300">
                  <li>
                    Clique no menu de <strong className="text-white">3 pontinhos</strong> do navegador:
                    <Menu className="w-3.5 h-3.5 inline-block mx-1 text-amber-400" />
                  </li>
                  <li>
                    Selecione <strong className="text-white">"Instalar aplicativo"</strong> ou <strong className="text-white">"Adicionar à tela inicial"</strong>.
                  </li>
                  <li>Confirme para adicionar o Marcaí à sua tela inicial!</li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                localStorage.setItem('marcat_pwa_prompted', 'true');
                onClose();
              }}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white font-bold text-xs rounded-2xl transition-all"
            >
              Continuar no Navegador
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

