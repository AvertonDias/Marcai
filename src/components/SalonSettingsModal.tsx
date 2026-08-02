import React, { useState, useEffect } from 'react';
import { Settings, Scissors, Check } from 'lucide-react';
import { SalonConfig } from '../types';
import { formatPhone } from '../utils/phoneMask';
import { ImageUploadInput } from './ImageUploadInput';

interface SalonSettingsModalProps {
  salonConfig: SalonConfig;
  salonId?: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (newConfig: SalonConfig) => void;
}

const COLOR_PRESETS = [
  { name: 'Ouro Real', primary: '#f59e0b', primaryHover: '#d97706', secondary: '#1f2937', secondaryHover: '#111827' },
  { name: 'Rosa Soft', primary: '#ec4899', primaryHover: '#db2777', secondary: '#111827', secondaryHover: '#030712' },
  { name: 'Esmeralda', primary: '#10b981', primaryHover: '#059669', secondary: '#1e293b', secondaryHover: '#0f172a' },
  { name: 'Roxo Real', primary: '#8b5cf6', primaryHover: '#7c3aed', secondary: '#0f172a', secondaryHover: '#020617' },
  { name: 'Azul Naval', primary: '#0ea5e9', primaryHover: '#0284c7', secondary: '#0f172a', secondaryHover: '#020617' },
];

export const SalonSettingsModal: React.FC<SalonSettingsModalProps> = ({
  salonConfig,
  salonId,
  isOpen,
  onClose,
  onSave
}) => {
  const [name, setName] = useState<string>(salonConfig?.name || '');
  const [slogan, setSlogan] = useState<string>(salonConfig?.slogan || '');
  const [phone, setPhone] = useState<string>(salonConfig?.phone || '');
  const [whatsapp, setWhatsapp] = useState<string>(salonConfig?.whatsapp || '');
  const [address, setAddress] = useState<string>(salonConfig?.address || '');
  const [logoUrl, setLogoUrl] = useState<string>(salonConfig?.logoUrl || '');
  const [pixKey, setPixKey] = useState<string>(salonConfig?.pixKey || '');
  const [allowMultiPro, setAllowMultiPro] = useState<boolean>(!!salonConfig?.allowMultiPro);
  const [allowProInvites, setAllowProInvites] = useState<boolean>(salonConfig?.allowProInvites ?? true);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [primaryColor, setPrimaryColor] = useState<string>(salonConfig?.primaryColor || '#f59e0b');
  const [primaryColorHover, setPrimaryColorHover] = useState<string>(salonConfig?.primaryColorHover || '#d97706');
  const [secondaryColor, setSecondaryColor] = useState<string>(salonConfig?.secondaryColor || '#1f2937');
  const [secondaryColorHover, setSecondaryColorHover] = useState<string>(salonConfig?.secondaryColorHover || '#111827');

  useEffect(() => {
    if (isOpen && salonConfig) {
      setName(salonConfig.name || '');
      setSlogan(salonConfig.slogan || '');
      setPhone(salonConfig.phone || '');
      setWhatsapp(salonConfig.whatsapp || '');
      setAddress(salonConfig.address || '');
      setLogoUrl(salonConfig.logoUrl || '');
      setPixKey(salonConfig.pixKey || '');
      setAllowMultiPro(!!salonConfig.allowMultiPro);
      setAllowProInvites(salonConfig.allowProInvites ?? true);
      setPrimaryColor(salonConfig.primaryColor || '#f59e0b');
      setPrimaryColorHover(salonConfig.primaryColorHover || '#d97706');
      setSecondaryColor(salonConfig.secondaryColor || '#1f2937');
      setSecondaryColorHover(salonConfig.secondaryColorHover || '#111827');
    }
  }, [isOpen, salonConfig]);

  const isDirty = Boolean(
    isOpen && salonConfig && (
      name !== (salonConfig.name || '') ||
      slogan !== (salonConfig.slogan || '') ||
      phone !== (salonConfig.phone || '') ||
      whatsapp !== (salonConfig.whatsapp || '') ||
      address !== (salonConfig.address || '') ||
      logoUrl !== (salonConfig.logoUrl || '') ||
      pixKey !== (salonConfig.pixKey || '') ||
      allowMultiPro !== (!!salonConfig.allowMultiPro) ||
      allowProInvites !== (salonConfig.allowProInvites ?? true) ||
      primaryColor !== (salonConfig.primaryColor || '#f59e0b') ||
      primaryColorHover !== (salonConfig.primaryColorHover || '#d97706') ||
      secondaryColor !== (salonConfig.secondaryColor || '#1f2937') ||
      secondaryColorHover !== (salonConfig.secondaryColorHover || '#111827')
    )
  );

  useEffect(() => {
    if (!isOpen || !isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Existem alterações não salvas nas configurações do salão. Deseja sair sem salvar?';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, isDirty]);

  if (!isOpen) return null;

  const handleAttemptClose = () => {
    if (isDirty) {
      const confirmClose = window.confirm(
        'Você possui alterações não salvas nas configurações do salão. Deseja sair sem salvar?'
      );
      if (!confirmClose) return;
    }
    onClose();
  };

  const proInviteUrl = `${window.location.origin}?view=pro-join&salon=${salonId || 'default'}`;

  const handleCopyInviteLink = () => {
    navigator.clipboard.writeText(proInviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleApplyPreset = (preset: typeof COLOR_PRESETS[0]) => {
    setPrimaryColor(preset.primary);
    setPrimaryColorHover(preset.primaryHover);
    setSecondaryColor(preset.secondary);
    setSecondaryColorHover(preset.secondaryHover);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      alert('O nome do estabelecimento é obrigatório.');
      return;
    }

    onSave({
      ...salonConfig,
      name: trimmedName,
      slogan: slogan || '',
      phone: phone || '',
      whatsapp: whatsapp || '',
      address: address || '',
      logoUrl: logoUrl || '',
      pixKey: pixKey || '',
      allowMultiPro: !!allowMultiPro,
      allowProInvites: allowProInvites ?? true,
      primaryColor: primaryColor || '#f59e0b',
      primaryColorHover: primaryColorHover || '#d97706',
      secondaryColor: secondaryColor || '#1f2937',
      secondaryColorHover: secondaryColorHover || '#111827'
    });

    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) handleAttemptClose();
      }}
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-500" />
            Configurações do Salão & Estabelecimento
          </h3>
          <button onClick={handleAttemptClose} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nome do Estabelecimento *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Barber & Beauty Studio"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Slogan / Subtítulo
            </label>
            <input
              type="text"
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              placeholder="Ex: Cortes, Barba, Unhas e Cuidados Pessoais"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Telefone Principal
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="(11) 98888-7777"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp com DDD
              </label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(formatPhone(e.target.value))}
                placeholder="(11) 98888-7777"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Endereço Completo
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Av. Paulista, 1200 - São Paulo, SP"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chave PIX para Cobrança
              </label>
              <input
                type="text"
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                placeholder="CNPJ, E-mail ou Telefone"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none font-mono"
              />
            </div>

            <div>
              <ImageUploadInput
                label="Logo / Marca do Salão"
                value={logoUrl}
                onChange={setLogoUrl}
                placeholder="https://... ou faça upload da foto"
                aspect="square"
              />
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Identidade Visual & Cores do Salão
            </h4>

            {/* Presets */}
            <div>
              <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                Escolha um tema pré-definido:
              </span>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700 hover:border-slate-300 transition-all shadow-xs"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-slate-200 shrink-0"
                      style={{ backgroundColor: preset.primary }}
                    />
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom pickers */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Cor Principal (Destaque)
                </label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => {
                      setPrimaryColor(e.target.value);
                      setPrimaryColorHover(e.target.value);
                    }}
                    className="w-10 h-8 rounded-lg cursor-pointer border border-slate-200 shrink-0"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    placeholder="#f59e0b"
                    className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-xs text-slate-900 font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Cor Secundária (Fundo Escuro)
                </label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => {
                      setSecondaryColor(e.target.value);
                      setSecondaryColorHover(e.target.value);
                    }}
                    className="w-10 h-8 rounded-lg cursor-pointer border border-slate-200 shrink-0"
                  />
                  <input
                    type="text"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    placeholder="#1f2937"
                    className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-xs text-slate-900 font-mono focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              Modelo de Trabalho do Estabelecimento
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAllowMultiPro(false)}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                  !allowMultiPro
                    ? 'bg-amber-500/10 border-amber-500 text-amber-700 font-bold shadow-2xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                <span className="text-xs font-bold flex items-center gap-1">
                  👤 Trabalho Solo
                </span>
                <span className="text-[10px] opacity-80 leading-tight">
                  Sem comissões (100% faturamento direto).
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAllowMultiPro(true)}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                  allowMultiPro
                    ? 'bg-amber-500/10 border-amber-500 text-amber-700 font-bold shadow-2xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                <span className="text-xs font-bold flex items-center gap-1">
                  👥 Em Equipe
                </span>
                <span className="text-[10px] opacity-80 leading-tight">
                  Múltiplos profissionais (comissão opcional).
                </span>
              </button>
            </div>
          </div>

          {/* Professional Invite Link Toggle & Generator */}
          <div className="bg-amber-500/5 p-4 rounded-2xl border border-amber-500/20 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowProInvites}
                onChange={(e) => setAllowProInvites(e.target.checked)}
                className="rounded text-amber-500 focus:ring-amber-400"
              />
              <div>
                <span className="text-xs font-bold text-slate-900 block flex items-center gap-1.5">
                  ✨ Gerar Link de Convite para Profissionais da Equipe
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Ligue para disponibilizar um link para que novos profissionais se cadastrem diretamente na equipe do seu salão.
                </span>
              </div>
            </label>

            {allowProInvites && (
              <div className="pt-2 border-t border-amber-500/15 space-y-2">
                <span className="text-[11px] font-semibold text-slate-600 block">
                  Link de Convite do Salão:
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={proInviteUrl}
                    className="w-full bg-white border border-amber-500/30 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-mono select-all focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-xl shrink-0 transition-all shadow-xs"
                  >
                    {copiedLink ? '✓ Copiado!' : 'Copiar'}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Olá! Faça parte da equipe do ${name || 'nosso salão'}. Acesse o link para se cadastrar: ${proInviteUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3 py-1.5 rounded-xl shrink-0 transition-all flex items-center gap-1 shadow-xs"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleAttemptClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
