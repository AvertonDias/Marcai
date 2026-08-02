import React from 'react';
import { Download, X, Smartphone, Share, PlusSquare, Sparkles } from 'lucide-react';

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
  if (!isOpen) return null;

  const isIOS = () => {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`PWA install prompt outcome: ${outcome}`);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn" id="pwa-install-modal">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl relative space-y-5 overflow-hidden">
        {/* Decorative ambient light */}
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-850 p-1.5 rounded-full border border-slate-800 transition-colors"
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
              <Sparkles className="w-3 h-3" /> Instale o Aplicativo (PWA)
            </span>
            <h3 className="text-lg font-black text-white">Adicionar à Tela de Início</h3>
          </div>
          
          <p className="text-xs text-slate-400 leading-relaxed px-2">
            Tenha acesso ultra rápido à sua agenda, envie notificações e gerencie seus agendamentos diretamente pela tela inicial do seu celular ou computador!
          </p>
        </div>

        {/* Dynamic content depending on platform */}
        {deferredPrompt ? (
          <div className="space-y-3 pt-2">
            <button
              onClick={handleInstallClick}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-md flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Instalar Agora
            </button>
            <button
              onClick={onClose}
              className="w-full py-2.5 bg-slate-850 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white font-bold text-xs rounded-2xl transition-all"
            >
              Lembrar Mais Tarde
            </button>
          </div>
        ) : isIOS() ? (
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 space-y-3 text-xs text-slate-300">
            <p className="font-bold text-center text-amber-400 mb-1">Como instalar no iPhone (Safari):</p>
            <ol className="space-y-2.5 list-decimal list-inside pl-1 text-[11px] leading-relaxed">
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-amber-400">1.</span>
                <span>Toque no botão de <strong className="text-white">Compartilhar</strong> na barra de ferramentas do Safari:
                  <Share className="w-3.5 h-3.5 inline-block mx-1 text-sky-400" />
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-amber-400">2.</span>
                <span>Role a tela e toque na opção <strong className="text-white">Adicionar à Tela de Início</strong>:
                  <PlusSquare className="w-3.5 h-3.5 inline-block mx-1 text-emerald-400" />
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-amber-400">3.</span>
                <span>Toque em <strong className="text-white">Adicionar</strong> no canto superior direito para concluir.</span>
              </li>
            </ol>
            <button
              onClick={onClose}
              className="w-full py-2 bg-slate-900 hover:bg-slate-850 text-slate-300 font-bold text-xs rounded-xl transition-all mt-2"
            >
              Entendi
            </button>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <div className="bg-slate-950/40 border border-slate-850 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Para instalar, clique nos <strong className="text-white">três pontinhos</strong> do navegador no topo e selecione <strong className="text-white">"Adicionar à tela de início"</strong> ou <strong className="text-white">"Instalar Aplicativo"</strong>.
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-full py-2.5 bg-slate-850 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white font-bold text-xs rounded-2xl transition-all"
            >
              Entendi, obrigado!
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
