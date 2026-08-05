import React, { useState, useEffect } from 'react';
import { Settings, Scissors, Check, Smartphone } from 'lucide-react';
import { SalonConfig } from '../types';
import { formatPhone } from '../utils/phoneMask';
import { ImageUploadInput } from './ImageUploadInput';
import { WhatsAppPairingModal } from './WhatsAppPairingModal';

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
  const [whatsappApiUrl, setWhatsappApiUrl] = useState<string>(salonConfig?.whatsappApiUrl || '');
  const [whatsappApiToken, setWhatsappApiToken] = useState<string>(salonConfig?.whatsappApiToken || '');
  const [whatsappApiProvider, setWhatsappApiProvider] = useState<'evolution' | 'zapi' | 'generic'>(salonConfig?.whatsappApiProvider || 'evolution');
  const [whatsappCustomTemplate, setWhatsappCustomTemplate] = useState<string>(salonConfig?.whatsappCustomTemplate || '');
  const [whatsappReminder24h, setWhatsappReminder24h] = useState<boolean>(salonConfig?.whatsappReminder24h ?? true);
  const [whatsappReminder2h, setWhatsappReminder2h] = useState<boolean>(salonConfig?.whatsappReminder2h ?? true);
  const [whatsappReminder1h, setWhatsappReminder1h] = useState<boolean>(salonConfig?.whatsappReminder1h ?? false);
  const [isPairingModalOpen, setIsPairingModalOpen] = useState<boolean>(false);
  const [isTestingWhatsApp, setIsTestingWhatsApp] = useState<boolean>(false);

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
      setWhatsappApiUrl(salonConfig.whatsappApiUrl || '');
      setWhatsappApiToken(salonConfig.whatsappApiToken || '');
      setWhatsappApiProvider(salonConfig.whatsappApiProvider || 'evolution');
      setWhatsappCustomTemplate(salonConfig.whatsappCustomTemplate || '');
      setWhatsappReminder24h(salonConfig.whatsappReminder24h ?? true);
      setWhatsappReminder2h(salonConfig.whatsappReminder2h ?? true);
      setWhatsappReminder1h(salonConfig.whatsappReminder1h ?? false);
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
      secondaryColorHover !== (salonConfig.secondaryColorHover || '#111827') ||
      whatsappApiUrl !== (salonConfig.whatsappApiUrl || '') ||
      whatsappApiToken !== (salonConfig.whatsappApiToken || '') ||
      whatsappApiProvider !== (salonConfig.whatsappApiProvider || 'evolution') ||
      whatsappCustomTemplate !== (salonConfig.whatsappCustomTemplate || '') ||
      whatsappReminder24h !== (salonConfig.whatsappReminder24h ?? true) ||
      whatsappReminder2h !== (salonConfig.whatsappReminder2h ?? true) ||
      whatsappReminder1h !== (salonConfig.whatsappReminder1h ?? false)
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
      secondaryColorHover: secondaryColorHover || '#111827',
      whatsappApiUrl: whatsappApiUrl || '',
      whatsappApiToken: whatsappApiToken || '',
      whatsappApiProvider,
      whatsappCustomTemplate: whatsappCustomTemplate || '',
      whatsappReminder24h,
      whatsappReminder2h,
      whatsappReminder1h
    });

    onClose();
  };

  const handleTestWhatsApp = async () => {
    if (!whatsappApiUrl) {
      alert('Por favor, informe a URL da API do WhatsApp.');
      return;
    }
    const targetPhone = prompt('Digite o número de telefone de teste com DDD (ex: 11999998888):', whatsapp || phone || '');
    if (!targetPhone) return;

    setIsTestingWhatsApp(true);
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: targetPhone,
          message: '✨ *Teste de Integração WhatsApp* - MarcAí Salão\n\nSua API do WhatsApp foi configurada e está funcionando perfeitamente! 🚀',
          apiUrl: whatsappApiUrl,
          apiToken: whatsappApiToken,
          provider: whatsappApiProvider
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert('✅ Mensagem de teste enviada com sucesso!');
      } else {
        alert(`❌ Falha ao enviar teste: ${data.error || data.message || 'Verifique a URL e a chave API'}`);
      }
    } catch (err: any) {
      alert(`❌ Erro de conexão ao enviar teste: ${err.message}`);
    } finally {
      setIsTestingWhatsApp(false);
    }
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

          {/* WhatsApp Automated Confirmations Settings */}
          <div className="bg-emerald-500/5 p-4 rounded-2xl border border-emerald-500/20 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Integração WhatsApp & Resposta Automática
              </h4>

              <button
                type="button"
                onClick={() => setIsPairingModalOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                Conectar por Código
              </button>
            </div>
            
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Você pode enviar confirmações e respostas via <strong>Evolution API</strong> (recomendado para Vercel/Render/Cloud), <strong>Z-API</strong> ou Conexão direta por Código de Pareamento de 8 dígitos.
            </p>

            {/* Provider selector */}
            <div className="bg-white p-3 rounded-xl border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-emerald-950">
                  ⚡ Escolha a Provedora do WhatsApp:
                </label>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md">
                  Vercel Compatible
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setWhatsappApiProvider('evolution');
                    if (!whatsappApiUrl) {
                      setWhatsappApiUrl('https://sua-evolution-api.com/message/sendText/minha-instancia');
                    }
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    whatsappApiProvider === 'evolution'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>🚀 Evolution API</span>
                    {whatsappApiProvider === 'evolution' && <span className="text-emerald-600 font-black">✓</span>}
                  </div>
                  <p className="text-[10px] font-normal text-slate-500 mt-1">
                    Open-source oficial (v1/v2). Perfeito para Vercel.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWhatsappApiProvider('zapi');
                    if (!whatsappApiUrl) {
                      setWhatsappApiUrl('https://api.z-api.io/instances/SUA_INSTANCIA/token/SEU_TOKEN/send-text');
                    }
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    whatsappApiProvider === 'zapi'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>⚡ Z-API</span>
                    {whatsappApiProvider === 'zapi' && <span className="text-emerald-600 font-black">✓</span>}
                  </div>
                  <p className="text-[10px] font-normal text-slate-500 mt-1">
                    Gateway de API pago Z-API.
                  </p>
                </button>
              </div>

              {/* Endpoint and Key inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {whatsappApiProvider === 'evolution'
                      ? 'URL de Envio da Evolution API:'
                      : 'URL de Envio da Z-API:'}
                  </label>
                  <input
                    type="url"
                    value={whatsappApiUrl}
                    onChange={(e) => setWhatsappApiUrl(e.target.value)}
                    placeholder={
                      whatsappApiProvider === 'evolution'
                        ? 'https://sua-evolution.com/message/sendText/nome-instancia'
                        : 'https://api.z-api.io/instances/.../send-text'
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {whatsappApiProvider === 'evolution' ? 'API Key da Instância (apikey):' : 'Client-Token / Security Token:'}
                  </label>
                  <input
                    type="password"
                    value={whatsappApiToken}
                    onChange={(e) => setWhatsappApiToken(e.target.value)}
                    placeholder={whatsappApiProvider === 'evolution' ? 'Ex: B6173E83729... ou Global API Key' : 'Token de segurança'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Test Button */}
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleTestWhatsApp}
                  disabled={isTestingWhatsApp || !whatsappApiUrl}
                  className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs px-3.5 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {isTestingWhatsApp ? 'Enviando Teste...' : '📲 Testar Envio de Mensagem'}
                </button>
              </div>
            </div>

            {/* Webhook Configuration box */}
            <div className="bg-white p-3 rounded-xl border border-emerald-200 space-y-2">
              <label className="block text-[11px] font-bold text-emerald-900">
                🤖 Webhook para Resposta Automática por IA (Gemini):
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/api/whatsapp/webhook?apiUrl=${encodeURIComponent(whatsappApiUrl)}&apiToken=${encodeURIComponent(whatsappApiToken)}&provider=${whatsappApiProvider}`}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-mono select-all focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const webhookUrl = `${window.location.origin}/api/whatsapp/webhook?apiUrl=${encodeURIComponent(whatsappApiUrl)}&apiToken=${encodeURIComponent(whatsappApiToken)}&provider=${whatsappApiProvider}`;
                    navigator.clipboard.writeText(webhookUrl);
                    alert('URL do Webhook copiada com sucesso! Cole na configuração de Webhook da sua Evolution API ou Z-API.');
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shrink-0 transition-colors cursor-pointer"
                >
                  Copiar
                </button>
              </div>
              <p className="text-[10px] text-slate-500 leading-normal">
                {whatsappApiProvider === 'evolution' ? (
                  <span>
                    Na <strong>Evolution API</strong>, ative Webhook na instância, selecione o evento <code>MESSAGES_UPSERT</code> e cole a URL acima.
                  </span>
                ) : (
                  <span>
                    No painel da <strong>Z-API</strong>, vá em <em>Webhooks &rarr; Ao Receber Mensagem</em> e cole o link acima.
                  </span>
                )}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Modelo da Mensagem Personalizada de Confirmação (Opcional)
              </label>
              <textarea
                rows={2}
                value={whatsappCustomTemplate}
                onChange={(e) => setWhatsappCustomTemplate(e.target.value)}
                placeholder="Olá {cliente}! Seu agendamento de {servico} para {data} às {hora} com {profissional} no {salao} foi confirmado! Link da agenda: {agenda_link}"
                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-sans"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Tags suportadas: <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700">{'{cliente}'}</code>, <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700">{'{servico}'}</code>, <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700">{'{data}'}</code>, <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700">{'{hora}'}</code>, <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700">{'{profissional}'}</code>, <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700">{'{salao}'}</code>, <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-700">{'{agenda_link}'}</code>
              </span>
            </div>

            {/* Scheduled Reminder Options */}
            <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
              <label className="block text-[11px] font-bold text-slate-800">
                ⏰ Horários para Envio de Lembretes Automáticos:
              </label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <label className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={whatsappReminder24h}
                    onChange={(e) => setWhatsappReminder24h(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                  />
                  <span className="font-semibold text-slate-700">24h Antes</span>
                </label>

                <label className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={whatsappReminder2h}
                    onChange={(e) => setWhatsappReminder2h(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                  />
                  <span className="font-semibold text-slate-700">2h Antes</span>
                </label>

                <label className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={whatsappReminder1h}
                    onChange={(e) => setWhatsappReminder1h(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                  />
                  <span className="font-semibold text-slate-700">1h Antes</span>
                </label>
              </div>
            </div>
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

      {/* WHATSAPP PAIRING MODAL */}
      <WhatsAppPairingModal
        isOpen={isPairingModalOpen}
        onClose={() => setIsPairingModalOpen(false)}
        professionalName={name || 'Studio Bella & Estilo'}
        defaultPhone={whatsapp || phone}
      />
    </div>
  );
};
