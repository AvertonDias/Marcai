import React, { useState, useEffect } from 'react';
import { Settings, Scissors, Check, Smartphone, Palette, Sun, Moon, Sparkles, CheckCircle2, Bell, Volume2, ShieldCheck, QrCode, Building2, Eye, EyeOff, CheckCircle, Info } from 'lucide-react';
import { SalonConfig, ThemeCategory, ThemeConfig, PixKeyType } from '../types';
import { formatPhone } from '../utils/phoneMask';
import { serverTokenHeaders } from '../utils/serverToken';
import { ImageUploadInput } from './ImageUploadInput';
import { WhatsAppPairingModal } from './WhatsAppPairingModal';
import { PRESET_THEMES, getThemePalette, ThemePalette } from '../utils/themeEngine';
import { ThemePreviewCard } from './ThemePreviewCard';
import { PixPaymentDisplay } from './PixPaymentDisplay';
import { normalizePixKey } from '../utils/pixUtils';

interface SalonSettingsModalProps {
  salonConfig: SalonConfig;
  salonId?: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (newConfig: SalonConfig) => void;
}

const BRAND_SWATCHES = [
  { name: 'Vinho / Marsala', hex: '#8C1D40' },
  { name: 'Azul Real', hex: '#1E88E5' },
  { name: 'Verde Floresta', hex: '#2E7D32' },
  { name: 'Vermelho Rubro', hex: '#B71C1C' },
  { name: 'Âmbar Dourado', hex: '#D97706' },
  { name: 'Roxo Imperial', hex: '#7C3AED' },
  { name: 'Rosa Chic', hex: '#DB2777' },
  { name: 'Preto Nobre', hex: '#111111' },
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
  const [pixKeyType, setPixKeyType] = useState<PixKeyType>(salonConfig?.pixKeyType || 'cpf_cnpj');
  const [pixBeneficiaryName, setPixBeneficiaryName] = useState<string>(salonConfig?.pixBeneficiaryName || salonConfig?.name || '');
  const [pixCity, setPixCity] = useState<string>(salonConfig?.pixCity || 'SAO PAULO');
  const [pixEnabledForBooking, setPixEnabledForBooking] = useState<boolean>(salonConfig?.pixEnabledForBooking ?? true);
  const [showPixLivePreview, setShowPixLivePreview] = useState<boolean>(false);
  const [allowMultiPro, setAllowMultiPro] = useState<boolean>(!!salonConfig?.allowMultiPro);
  const [allowProInvites, setAllowProInvites] = useState<boolean>(salonConfig?.allowProInvites ?? true);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // New Theme Engine state
  const [selectedThemeId, setSelectedThemeId] = useState<string>(
    salonConfig?.theme?.id || 'marsala'
  );
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(
    salonConfig?.theme?.mode || 'light'
  );
  const [customColor, setCustomColor] = useState<string>(
    salonConfig?.theme?.customPrimaryColor || salonConfig?.primaryColor || '#8C1D40'
  );
  const [activeCategory, setActiveCategory] = useState<ThemeCategory>('barbearia');

  const [whatsappApiUrl, setWhatsappApiUrl] = useState<string>(salonConfig?.whatsappApiUrl || '');
  const [whatsappApiToken, setWhatsappApiToken] = useState<string>(salonConfig?.whatsappApiToken || '');
  const [whatsappApiProvider, setWhatsappApiProvider] = useState<'evolution' | 'web' | 'generic'>(salonConfig?.whatsappApiProvider || 'web');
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
      setPixKeyType(salonConfig.pixKeyType || 'cpf_cnpj');
      setPixBeneficiaryName(salonConfig.pixBeneficiaryName || salonConfig.name || '');
      setPixCity(salonConfig.pixCity || 'SAO PAULO');
      setPixEnabledForBooking(salonConfig.pixEnabledForBooking ?? true);
      setAllowMultiPro(!!salonConfig.allowMultiPro);
      setAllowProInvites(salonConfig.allowProInvites ?? true);

      setSelectedThemeId(salonConfig.theme?.id || (salonConfig.primaryColor ? 'custom' : 'marsala'));
      setThemeMode(salonConfig.theme?.mode || 'light');
      setCustomColor(salonConfig.theme?.customPrimaryColor || salonConfig.primaryColor || '#8C1D40');

      const preset = PRESET_THEMES.find((p) => p.id === (salonConfig.theme?.id || 'marsala'));
      if (preset) {
        setActiveCategory(preset.category);
      } else if (salonConfig.theme?.id === 'custom') {
        setActiveCategory('custom');
      }

      setWhatsappApiUrl(salonConfig.whatsappApiUrl || '');
      setWhatsappApiToken(salonConfig.whatsappApiToken || '');
      setWhatsappApiProvider(salonConfig.whatsappApiProvider || 'evolution');
      setWhatsappCustomTemplate(salonConfig.whatsappCustomTemplate || '');
      setWhatsappReminder24h(salonConfig.whatsappReminder24h ?? true);
      setWhatsappReminder2h(salonConfig.whatsappReminder2h ?? true);
      setWhatsappReminder1h(salonConfig.whatsappReminder1h ?? false);
    }
  }, [isOpen, salonConfig]);

  const livePalette = getThemePalette({
    id: selectedThemeId,
    mode: themeMode,
    customPrimaryColor: customColor
  });

  const isDirty = Boolean(
    isOpen && salonConfig && (
      name !== (salonConfig.name || '') ||
      slogan !== (salonConfig.slogan || '') ||
      phone !== (salonConfig.phone || '') ||
      whatsapp !== (salonConfig.whatsapp || '') ||
      address !== (salonConfig.address || '') ||
      logoUrl !== (salonConfig.logoUrl || '') ||
      pixKey !== (salonConfig.pixKey || '') ||
      pixKeyType !== (salonConfig.pixKeyType || 'cpf_cnpj') ||
      pixBeneficiaryName !== (salonConfig.pixBeneficiaryName || salonConfig.name || '') ||
      pixCity !== (salonConfig.pixCity || 'SAO PAULO') ||
      pixEnabledForBooking !== (salonConfig.pixEnabledForBooking ?? true) ||
      allowMultiPro !== (!!salonConfig.allowMultiPro) ||
      allowProInvites !== (salonConfig.allowProInvites ?? true) ||
      selectedThemeId !== (salonConfig.theme?.id || 'marsala') ||
      themeMode !== (salonConfig.theme?.mode || 'light') ||
      customColor !== (salonConfig.theme?.customPrimaryColor || salonConfig.primaryColor || '#8C1D40') ||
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
      let confirmClose = true;
      try {
        confirmClose = window.confirm(
          'Você possui alterações não salvas nas configurações do salão. Deseja sair sem salvar?'
        );
      } catch (e) {
        confirmClose = true;
      }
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      alert('O nome do estabelecimento é obrigatório.');
      return;
    }

    const finalThemeConfig: ThemeConfig = {
      id: selectedThemeId,
      mode: themeMode,
      customPrimaryColor: selectedThemeId === 'custom' ? customColor : undefined
    };

    const computedPalette = getThemePalette(finalThemeConfig);

    onSave({
      ...salonConfig,
      name: trimmedName,
      slogan: slogan || '',
      phone: phone || '',
      whatsapp: whatsapp || '',
      address: address || '',
      logoUrl: logoUrl || '',
      pixKey: pixKey || '',
      pixKeyType: pixKeyType || 'cpf_cnpj',
      pixBeneficiaryName: pixBeneficiaryName || '',
      pixCity: pixCity || 'SAO PAULO',
      pixEnabledForBooking: pixEnabledForBooking ?? true,
      allowMultiPro: !!allowMultiPro,
      allowProInvites: allowProInvites ?? true,
      theme: finalThemeConfig,
      primaryColor: computedPalette.primary,
      primaryColorHover: computedPalette.primaryHover,
      secondaryColor: computedPalette.bg,
      secondaryColorHover: computedPalette.cardBg,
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
        headers: { 'Content-Type': 'application/json', ...serverTokenHeaders() },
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
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 overflow-y-auto p-2 sm:p-4 flex items-start sm:items-center justify-center my-auto py-4 sm:py-8"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 border border-slate-200 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-500" />
            Configurações do Salão
          </h3>
          <button onClick={handleAttemptClose} className="text-slate-400 hover:text-slate-600 p-1">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto pr-1 flex-1 min-h-0">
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

          <div>
            <ImageUploadInput
              label="Logo / Marca do Salão"
              value={logoUrl}
              onChange={setLogoUrl}
              placeholder="https://... ou faça upload da foto"
              aspect="square"
            />
          </div>

          {/* PIX PAYMENT CONFIGURATION SECTION */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 p-4 sm:p-5 rounded-2xl border border-emerald-500/30 text-white space-y-4 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <QrCode className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    Recebimento via PIX & QR Code
                    <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-2 py-0.5 rounded-full font-bold border border-emerald-500/30 lowercase">
                      pagamentos digitais
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Configure a chave do salão para exibir o QR Code nos agendamentos online e no caixa
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPixLivePreview(!showPixLivePreview)}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-1 rounded-xl transition-all flex items-center gap-1.5"
              >
                {showPixLivePreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPixLivePreview ? 'Ocultar Prévia' : 'Ver Prévia QR Code'}</span>
              </button>
            </div>

            {/* Pix Enable for Booking Toggle */}
            <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60 flex items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <span className="font-bold text-slate-200 block">
                  Exibir QR Code PIX no Checkout de Agendamento Online
                </span>
                <span className="text-[11px] text-slate-400 block">
                  Permite aos clientes pagarem na finalização do agendamento ou copiarem o código Pix Copia e Cola.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={pixEnabledForBooking}
                  onChange={(e) => setPixEnabledForBooking(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            {/* Type selector + Key Input */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Tipo de Chave
                </label>
                <select
                  value={pixKeyType}
                  onChange={(e) => setPixKeyType(e.target.value as PixKeyType)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium cursor-pointer"
                >
                  <option value="cpf_cnpj">CPF ou CNPJ</option>
                  <option value="phone">Celular (com DDD)</option>
                  <option value="email">E-mail</option>
                  <option value="random">Chave Aleatória (EVP)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Chave PIX Oficial *
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  placeholder={
                    pixKeyType === 'cpf_cnpj'
                      ? 'Ex: 12.345.678/0001-90 ou 123.456.789-00'
                      : pixKeyType === 'phone'
                      ? 'Ex: (11) 98888-7777 ou 11988887777'
                      : pixKeyType === 'email'
                      ? 'Ex: financeiro@meusalao.com.br'
                      : 'Ex: 123e4567-e89b-12d3-a456-426614174000'
                  }
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-300 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>
            </div>

            {/* Beneficiary Name and City */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nome do Titular / Razão Social
                </label>
                <input
                  type="text"
                  value={pixBeneficiaryName}
                  onChange={(e) => setPixBeneficiaryName(e.target.value)}
                  placeholder="Nome que aparece na conta bancária"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  Exibido para o cliente antes de efetuar a transferência
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Cidade da Conta Bancária
                </label>
                <input
                  type="text"
                  value={pixCity}
                  onChange={(e) => setPixCity(e.target.value)}
                  placeholder="Ex: São Paulo, Rio de Janeiro..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  Requisito padrão do padrão EMV / Banco Central
                </span>
              </div>
            </div>

            {/* Live QR Code Preview Box */}
            {showPixLivePreview && (
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-emerald-500/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Prévia do QR Code Pix em Tempo Real (Demonstração)
                  </span>
                  <span className="text-[10px] text-slate-400">Valor de exemplo: R$ 50,00</span>
                </div>
                <PixPaymentDisplay
                  amount={50}
                  salonName={name || 'Salão'}
                  pixKey={pixKey}
                  pixKeyType={pixKeyType}
                  pixBeneficiaryName={pixBeneficiaryName || name}
                  pixCity={pixCity}
                  clientName="Cliente de Teste"
                  serviceName="Corte + Barba"
                  theme="dark"
                />
              </div>
            )}
          </div>

          {/* THEME & BRAND COLOR SYSTEM WITH LIVE REAL-TIME PREVIEW */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-amber-500" />
                Identidade Visual, Temas & Cor da Marca
              </h4>

              {/* Light / Dark Mode Toggle */}
              <div className="flex bg-slate-200/80 p-0.5 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setThemeMode('light')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                    themeMode === 'light'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  Claro
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode('dark')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                    themeMode === 'dark'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 text-amber-400" />
                  Escuro
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              O sistema calcula automaticamente as cores dos botões, cards, fundos e textos garantindo alto contraste e acessibilidade.
            </p>

            {/* Category Tabs */}
            <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveCategory('barbearia')}
                className={`flex-1 min-w-[90px] py-1.5 px-2 rounded-lg text-center transition-all ${
                  activeCategory === 'barbearia'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                💈 Barbearia
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('salao_feminino')}
                className={`flex-1 min-w-[90px] py-1.5 px-2 rounded-lg text-center transition-all ${
                  activeCategory === 'salao_feminino'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                💅 Feminino
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('estetica')}
                className={`flex-1 min-w-[90px] py-1.5 px-2 rounded-lg text-center transition-all ${
                  activeCategory === 'estetica'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                🌿 Estética
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('custom');
                  setSelectedThemeId('custom');
                }}
                className={`flex-1 min-w-[90px] py-1.5 px-2 rounded-lg text-center transition-all ${
                  activeCategory === 'custom' || selectedThemeId === 'custom'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                🎨 Cor da Marca
              </button>
            </div>

            {/* Theme Presets list for selected category */}
            {activeCategory !== 'custom' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PRESET_THEMES.filter((p) => p.category === activeCategory).map((preset) => {
                  const isSelected = selectedThemeId === preset.id;
                  const colorSample = themeMode === 'dark' ? preset.dark.primary : preset.light.primary;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedThemeId(preset.id)}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-white border-amber-500 ring-2 ring-amber-500/20 text-slate-900 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/10 shrink-0 shadow-2xs"
                        style={{ backgroundColor: colorSample }}
                      />
                      <span className="truncate flex-1">{preset.name}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Custom "Cor da Marca" Single HEX Generator */}
            {(activeCategory === 'custom' || selectedThemeId === 'custom') && (
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Informe a Cor Principal (HEX da Logomarca)
                  </label>
                  <p className="text-[10px] text-slate-500 mb-2">
                    Digite ou selecione a cor principal do seu estabelecimento. O sistema cria a paleta inteira automaticamente.
                  </p>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        setSelectedThemeId('custom');
                      }}
                      className="w-10 h-9 rounded-xl cursor-pointer border border-slate-200 shrink-0"
                    />
                    <input
                      type="text"
                      value={customColor}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        setSelectedThemeId('custom');
                      }}
                      placeholder="#8C1D40"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Quick Swatches */}
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 block mb-1.5">
                    Sugestões de cores elegantes:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {BRAND_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => {
                          setCustomColor(swatch.hex);
                          setSelectedThemeId('custom');
                        }}
                        className="flex items-center gap-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-semibold text-slate-700 hover:border-slate-300 transition-all"
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/10 shrink-0"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        {swatch.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* REAL-TIME LIVE PREVIEW COMPONENT */}
            <div className="pt-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-2">
                ⚡ Preview em Tempo Real (Demonstração):
              </span>
              <ThemePreviewCard palette={livePalette} />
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
              Você pode enviar confirmações via <strong>WhatsApp Web Direto (pelo Número)</strong> ou automatizar envios via <strong>Evolution API</strong>.
            </p>

            {/* Provider selector */}
            <div className="bg-white p-3 rounded-xl border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-emerald-950">
                  ⚡ Escolha o Método de Envio do WhatsApp:
                </label>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md">
                  Pelo Número de Celular
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setWhatsappApiProvider('web');
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    whatsappApiProvider === 'web'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>📱 WhatsApp Web</span>
                    {whatsappApiProvider === 'web' && <span className="text-emerald-600 font-black">✓</span>}
                  </div>
                  <p className="text-[10px] font-normal text-slate-500 mt-1">
                    Direto pelo número (Sem QR Code, 100% Grátis).
                  </p>
                </button>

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
                    Envio automático em segundo plano pelo servidor.
                  </p>
                </button>
              </div>

              {/* Endpoint and Key inputs for Evolution API */}
              {whatsappApiProvider === 'evolution' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      URL de Envio da Evolution API:
                    </label>
                    <input
                      type="url"
                      value={whatsappApiUrl}
                      onChange={(e) => setWhatsappApiUrl(e.target.value)}
                      placeholder="https://sua-evolution.com/message/sendText/nome-instancia"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:bg-white focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      API Key da Instância (apikey):
                    </label>
                    <input
                      type="password"
                      value={whatsappApiToken}
                      onChange={(e) => setWhatsappApiToken(e.target.value)}
                      placeholder="Ex: B6173E83729... ou Global API Key"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:bg-white focus:border-emerald-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                  💡 <strong>Modo WhatsApp Web por Número Ativo:</strong> Ao clicar para notificar um agendamento, o app abre a conversa diretamente com o número do cliente com a mensagem preenchida. Não exige QR Code nem servidor pago!
                </div>
              )}

              {/* Test Button */}
              {whatsappApiProvider === 'evolution' && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleTestWhatsApp}
                    disabled={isTestingWhatsApp || !whatsappApiUrl}
                    className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs px-3.5 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {isTestingWhatsApp ? 'Enviando Teste...' : '📲 Testar Envio por API'}
                  </button>
                </div>
              )}
            </div>

            {/* Webhook Configuration box (Evolution API) */}
            {whatsappApiProvider === 'evolution' && (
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
                      alert('URL do Webhook copiada com sucesso! Cole na sua Evolution API.');
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shrink-0 transition-colors cursor-pointer"
                  >
                    Copiar
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal">
                  Na <strong>Evolution API</strong>, ative Webhook na instância, selecione o evento <code>MESSAGES_UPSERT</code> e cole a URL acima.
                </p>
              </div>
            )}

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

          {/* Web Push Notifications Card */}
          <div className="bg-amber-500/5 p-4 rounded-2xl border border-amber-500/20 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                <Bell className="w-4 h-4 text-amber-500" />
                Notificações Push no Navegador & PWA
              </h4>
              <span className="text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Push Ativo
              </span>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed">
              O sistema dispara notificações nativas no computador e celular para <strong>Profissionais</strong> (novos agendamentos, alterações e finalizações) e <strong>Clientes</strong> (comprovantes e lembretes).
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">VAPID Key (Web Push)</span>
                <span className="font-mono text-[10px] text-slate-700 truncate block">BAQwf_s2...KK__8</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">FCM Sender ID</span>
                <span className="font-mono text-[10px] text-slate-700 truncate block">728273165669</span>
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
        apiUrl={whatsappApiUrl}
      />
    </div>
  );
};
