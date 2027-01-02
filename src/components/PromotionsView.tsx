import React, { useState } from 'react';
import { MoneyInput, IntegerInput } from './NumericInputs';
import {
  Tag,
  Gift,
  Plus,
  Trash2,
  Edit2,
  Copy,
  Check,
  Percent,
  Clock,
  Award,
  Users,
  Sparkles,
  Search,
  Calendar,
  Zap,
  TrendingUp,
  X,
  Share2,
  ShieldCheck,
  CheckCircle2,
  HeartHandshake
} from 'lucide-react';
import { Promotion, PromotionType, Service } from '../types';
import { formatCurrency, formatDateBR } from '../utils/storage';

const PROMOTION_TEMPLATES = [
  {
    category: "Boas-Vindas & Atração",
    items: [
      {
        id: "first_15",
        name: "🎁 Boas-Vindas (15% OFF) - Código: BEMVINDO15",
        title: "Bem-Vindo ao Salão! 15% OFF",
        code: "BEMVINDO15",
        description: "Ganhe 15% de desconto na sua primeira visita ao nosso salão em qualquer serviço.",
        type: "first_visit" as PromotionType,
        discountType: "percentage" as const,
        discountValue: 15,
        minSpend: 0,
        maxUsages: 100
      },
      {
        id: "first_fixed",
        name: "✨ Primeira Visita (R$ 20 Grátis) - Código: QUEROSERVIP",
        title: "R$ 20 OFF na Primeira Visita",
        code: "QUEROSERVIP",
        description: "Ganhe R$ 20 de desconto de presente de boas-vindas na sua primeira visita com agendamento mínimo de R$ 80.",
        type: "first_visit" as PromotionType,
        discountType: "fixed" as const,
        discountValue: 20,
        minSpend: 80,
        maxUsages: 150
      }
    ]
  },
  {
    category: "Fidelização & Recorrência",
    items: [
      {
        id: "loyalty_10",
        name: "🏆 Cartão Fidelidade Clássico (10 Selos -> Serviço Grátis)",
        title: "Cartão Fidelidade VIP",
        code: "",
        description: "A cada serviço realizado você ganha 1 selo. Ao completar 10 selos, você ganha 1 corte ou serviço grátis de recompensa!",
        type: "loyalty" as PromotionType,
        discountType: "free_service" as const,
        discountValue: 0,
        minSpend: 0,
        loyaltyTargetVisits: 10,
        loyaltyRewardDescription: "1 Corte ou Serviço Grátis de Recompensa"
      },
      {
        id: "loyalty_5",
        name: "⭐ Fidelidade Express (5 Selos -> R$ 30 OFF)",
        title: "Fidelidade Express",
        code: "",
        description: "Complete 5 selos e receba R$ 30 de desconto fixo em qualquer serviço do salão.",
        type: "loyalty" as PromotionType,
        discountType: "fixed" as const,
        discountValue: 30,
        minSpend: 0,
        loyaltyTargetVisits: 5,
        loyaltyRewardDescription: "R$ 30 de desconto em qualquer serviço"
      }
    ]
  },
  {
    category: "Aumento de Ticket Médio",
    items: [
      {
        id: "spend_vip",
        name: "💎 Cupom Cliente VIP (R$ 50 OFF para gastos acima de R$ 200) - Código: VIP50",
        title: "Cliente VIP R$ 50 OFF",
        code: "VIP50",
        description: "Desconto especial de R$ 50 para agendamentos com valor total a partir de R$ 200.",
        type: "coupon" as PromotionType,
        discountType: "fixed" as const,
        discountValue: 50,
        minSpend: 200,
        maxUsages: 200
      },
      {
        id: "combo_match",
        name: "⚡ Combo Casal / Amigo (R$ 30 OFF) - Código: COMBO30",
        title: "Combo Casal & Amigo",
        code: "COMBO30",
        description: "Agende serviços casados ou traga um acompanhante e ganhe R$ 30 de desconto no valor total.",
        type: "combo" as PromotionType,
        discountType: "fixed" as const,
        discountValue: 30,
        minSpend: 100,
        maxUsages: 100
      }
    ]
  },
  {
    category: "Dias de Pouco Movimento & Happy Hour",
    items: [
      {
        id: "happy_tue",
        name: "🕒 Terça e Quarta de Manhã (20% OFF) - Código: TERCA20",
        title: "Happy Hour de Terça a Quinta",
        code: "TERCA20",
        description: "Desconto especial de 20% para agendamentos realizados de Terça a Quinta, entre 09:00 e 12:00.",
        type: "happy_hour" as PromotionType,
        discountType: "percentage" as const,
        discountValue: 20,
        minSpend: 0,
        happyHourDays: [2, 3, 4],
        happyHourStart: "09:00",
        happyHourEnd: "12:00"
      },
      {
        id: "happy_afternoon",
        name: "☕ Tarde Relaxante (R$ 15 OFF Quinta-Feira)",
        title: "Quinta à Tarde com Desconto",
        code: "RELAXQUINTA",
        description: "Ganhe R$ 15 de desconto em qualquer agendamento de Quinta-Feira entre as 13:00 e as 17:00.",
        type: "happy_hour" as PromotionType,
        discountType: "fixed" as const,
        discountValue: 15,
        minSpend: 50,
        happyHourDays: [5],
        happyHourStart: "13:00",
        happyHourEnd: "17:00"
      }
    ]
  },
  {
    category: "Datas Especiais & Indicação",
    items: [
      {
        id: "bday_gift",
        name: "🎉 Aniversariante Especial (R$ 25 de Presente) - Código: MEUNIVER",
        title: "Parabéns! Presente de R$ 25",
        code: "MEUNIVER",
        description: "Ganhe R$ 25 de presente de aniversário para usar em qualquer dia do seu mês festivo!",
        type: "birthday" as PromotionType,
        discountType: "fixed" as const,
        discountValue: 25,
        minSpend: 60,
        maxUsages: 500
      },
      {
        id: "refer_friend",
        name: "📣 Indique um Amigo (Ganhe R$ 15 e Amigo Ganhe R$ 15) - Código: AMIGO15",
        title: "Programa Indique e Ganhe R$ 15",
        code: "AMIGO15",
        description: "Indique seus amigos! O amigo ganha R$ 15 na primeira visita e você ganha R$ 15 de bônus no seu próximo serviço.",
        type: "referral" as PromotionType,
        discountType: "fixed" as const,
        discountValue: 15,
        minSpend: 0,
        referralBonusAmount: 15
      }
    ]
  }
];

interface PromotionsViewProps {
  promotions: Promotion[];
  services: Service[];
  onAddPromotion: (promotion: Promotion) => void;
  onUpdatePromotion: (promotion: Promotion) => void;
  onDeletePromotion: (id: string) => void;
}

export const PromotionsView: React.FC<PromotionsViewProps> = ({
  promotions,
  services,
  onAddPromotion,
  onUpdatePromotion,
  onDeletePromotion
}) => {
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [promoToDelete, setPromoToDelete] = useState<Promotion | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Loyalty Phone Checker State
  const [testClientPhone, setTestClientPhone] = useState<string>('');
  const [simulatedStamps, setSimulatedStamps] = useState<number | null>(null);

  // Modal Form State
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [type, setType] = useState<PromotionType>('coupon');
  const [code, setCode] = useState<string>('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed' | 'free_service'>('percentage');
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [minSpend, setMinSpend] = useState<number>(0);
  const [validUntil, setValidUntil] = useState<string>('');
  const [active, setActive] = useState<boolean>(true);
  const [maxUsages, setMaxUsages] = useState<number>(100);
  const [maxUsesPerClient, setMaxUsesPerClient] = useState<number>(0);
  
  // Happy Hour specific
  const [happyHourDays, setHappyHourDays] = useState<number[]>([2, 3, 4]); // Ter, Qua, Qui
  const [happyHourStart, setHappyHourStart] = useState<string>('09:00');
  const [happyHourEnd, setHappyHourEnd] = useState<string>('12:00');

  // Loyalty specific
  const [loyaltyTargetVisits, setLoyaltyTargetVisits] = useState<number>(10);
  const [loyaltyRewardDescription, setLoyaltyRewardDescription] = useState<string>('1 Corte ou Serviço Grátis (Até R$ 50)');

  // Referral specific
  const [referralBonusAmount, setReferralBonusAmount] = useState<number>(15);

  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [showTemplateSuccess, setShowTemplateSuccess] = useState<boolean>(false);

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
    if (!templateId) return;

    // Find the template
    let foundItem: any = null;
    for (const cat of PROMOTION_TEMPLATES) {
      const match = cat.items.find(item => item.id === templateId);
      if (match) {
        foundItem = match;
        break;
      }
    }

    if (foundItem) {
      setTitle(foundItem.title);
      setDescription(foundItem.description);
      setType(foundItem.type);
      setCode(foundItem.code);
      setDiscountType(foundItem.discountType);
      setDiscountValue(foundItem.discountValue);
      setMinSpend(foundItem.minSpend);
      if (foundItem.maxUsages !== undefined) {
        setMaxUsages(foundItem.maxUsages);
      }
      setMaxUsesPerClient(foundItem.maxUsesPerClient || 0);
      if (foundItem.type === 'happy_hour' && foundItem.happyHourDays) {
        setHappyHourDays(foundItem.happyHourDays);
        setHappyHourStart(foundItem.happyHourStart);
        setHappyHourEnd(foundItem.happyHourEnd);
      }
      if (foundItem.type === 'loyalty') {
        setLoyaltyTargetVisits(foundItem.loyaltyTargetVisits || 10);
        setLoyaltyRewardDescription(foundItem.loyaltyRewardDescription || '1 Serviço Grátis');
      }
      if (foundItem.type === 'referral') {
        setReferralBonusAmount(foundItem.referralBonusAmount || 15);
      }

      setShowTemplateSuccess(true);
      setTimeout(() => setShowTemplateSuccess(false), 3000);
    }
  };

  const openNewModal = (initialType: PromotionType = 'coupon') => {
    setEditingPromotion(null);
    setSelectedTemplate('');
    setTitle('');
    setDescription('');
    setType(initialType);
    setCode(initialType === 'coupon' ? 'CUPOM10' : initialType === 'first_visit' ? 'BEMVINDO15' : '');
    setDiscountType('percentage');
    setDiscountValue(15);
    setMinSpend(0);
    setValidUntil('');
    setActive(true);
    setMaxUsages(100);
    setMaxUsesPerClient(0);
    setHappyHourDays([2, 3, 4]);
    setHappyHourStart('09:00');
    setHappyHourEnd('12:00');
    setLoyaltyTargetVisits(10);
    setLoyaltyRewardDescription('1 Corte ou Serviço Grátis');
    setReferralBonusAmount(15);
    setIsModalOpen(true);
  };

  const openEditModal = (promo: Promotion) => {
    setEditingPromotion(promo);
    setSelectedTemplate('');
    setTitle(promo.title);
    setDescription(promo.description);
    setType(promo.type);
    setCode(promo.code || '');
    setDiscountType(promo.discountType === 'points' ? 'percentage' : promo.discountType);
    setDiscountValue(promo.discountValue);
    setMinSpend(promo.minSpend || 0);
    setValidUntil(promo.validUntil || '');
    setActive(promo.active);
    setMaxUsages(promo.maxUsages || 100);
    setMaxUsesPerClient(promo.maxUsesPerClient || 0);
    setHappyHourDays(promo.happyHourDays || [2, 3, 4]);
    setHappyHourStart(promo.happyHourStart || '09:00');
    setHappyHourEnd(promo.happyHourEnd || '12:00');
    setLoyaltyTargetVisits(promo.loyaltyTargetVisits || 10);
    setLoyaltyRewardDescription(promo.loyaltyRewardDescription || '1 Serviço Grátis');
    setReferralBonusAmount(promo.referralBonusAmount || 15);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('Por favor, informe o título da promoção.');
      return;
    }

    const promoData: Promotion = {
      id: editingPromotion ? editingPromotion.id : `promo-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      type,
      code: code ? code.trim().toUpperCase() : undefined,
      discountType,
      discountValue: Number(discountValue) || 0,
      minSpend: minSpend ? Number(minSpend) : undefined,
      validUntil: validUntil || undefined,
      active,
      maxUsages: maxUsages ? Number(maxUsages) : undefined,
      maxUsesPerClient: maxUsesPerClient ? Number(maxUsesPerClient) : undefined,
      usageCount: editingPromotion ? editingPromotion.usageCount : 0,
      happyHourDays: type === 'happy_hour' ? happyHourDays : undefined,
      happyHourStart: type === 'happy_hour' ? happyHourStart : undefined,
      happyHourEnd: type === 'happy_hour' ? happyHourEnd : undefined,
      loyaltyTargetVisits: type === 'loyalty' ? Number(loyaltyTargetVisits) : undefined,
      loyaltyRewardDescription: type === 'loyalty' ? loyaltyRewardDescription : undefined,
      referralBonusAmount: type === 'referral' ? Number(referralBonusAmount) : undefined,
      createdAt: editingPromotion ? editingPromotion.createdAt : new Date().toISOString().split('T')[0]
    };

    if (editingPromotion) {
      onUpdatePromotion(promoData);
    } else {
      onAddPromotion(promoData);
    }

    setIsModalOpen(false);
  };

  const handleCopyCode = (couponCode: string) => {
    navigator.clipboard.writeText(couponCode);
    setCopiedCode(couponCode);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleToggleActive = (promo: Promotion) => {
    onUpdatePromotion({
      ...promo,
      active: !promo.active
    });
  };

  const filteredPromotions = promotions.filter((p) => {
    const matchesFilter =
      filterType === 'all' ||
      (filterType === 'coupon' && p.type === 'coupon') ||
      (filterType === 'loyalty' && p.type === 'loyalty') ||
      (filterType === 'happy_hour' && p.type === 'happy_hour') ||
      (filterType === 'combo' && p.type === 'combo') ||
      (filterType === 'others' && ['referral', 'birthday', 'first_visit'].includes(p.type));

    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const loyaltyPromotion = promotions.find((p) => p.type === 'loyalty' && p.active);

  // Promotion type labels and visual badges
  const getTypeBadge = (pType: PromotionType) => {
    switch (pType) {
      case 'coupon':
        return { label: 'Cupom de Desconto', bg: 'bg-emerald-500/10 text-emerald-700 border-emerald-200', icon: <Tag className="w-3.5 h-3.5" /> };
      case 'loyalty':
        return { label: 'Cartão Fidelidade', bg: 'bg-purple-500/10 text-purple-700 border-purple-200', icon: <Award className="w-3.5 h-3.5" /> };
      case 'happy_hour':
        return { label: 'Happy Hour (Pouco Movimento)', bg: 'bg-amber-500/10 text-amber-800 border-amber-200', icon: <Clock className="w-3.5 h-3.5" /> };
      case 'combo':
        return { label: 'Combo / Pacote', bg: 'bg-blue-500/10 text-blue-700 border-blue-200', icon: <Zap className="w-3.5 h-3.5" /> };
      case 'referral':
        return { label: 'Indique um Amigo', bg: 'bg-rose-500/10 text-rose-700 border-rose-200', icon: <HeartHandshake className="w-3.5 h-3.5" /> };
      case 'birthday':
        return { label: 'Aniversariante', bg: 'bg-pink-500/10 text-pink-700 border-pink-200', icon: <Gift className="w-3.5 h-3.5" /> };
      case 'first_visit':
        return { label: 'Boas-Vindas (1º Agendamento)', bg: 'bg-teal-500/10 text-teal-700 border-teal-200', icon: <Sparkles className="w-3.5 h-3.5" /> };
      default:
        return { label: 'Promoção', bg: 'bg-slate-100 text-slate-700 border-slate-200', icon: <Tag className="w-3.5 h-3.5" /> };
    }
  };

  const activeCount = promotions.filter((p) => p.active).length;
  const totalRedemptions = promotions.reduce((acc, curr) => acc + (curr.usageCount || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-50 via-white to-amber-100 dark:from-slate-900 dark:via-slate-800 dark:to-amber-950 text-slate-900 dark:text-white rounded-3xl border border-amber-200/80 dark:border-transparent p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-12 -mt-12 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="bg-amber-400/20 text-amber-700 dark:text-amber-300 text-xs font-bold px-3 py-1 rounded-full border border-amber-400/30 flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Aumente Suas Vendas & Fidelize Clientes
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Promoções, Cupons & Programa de Fidelidade
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Crie cupons de desconto, cartão de fidelidade digital, desconto para horários de pouco movimento (Happy Hour), ofertas de aniversariante e bônus de indicação.
            </p>
          </div>

          <button
            onClick={() => openNewModal('coupon')}
            className="bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-xs sm:text-sm px-5 py-3 rounded-2xl shadow-lg hover:shadow-amber-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 border border-amber-300/40"
          >
            <Plus className="w-5 h-5" />
            <span>Criar Nova Promoção</span>
          </button>
        </div>

        {/* Quick Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-amber-200/80 dark:border-slate-700/60">
          <div className="bg-white/70 dark:bg-slate-950/40 backdrop-blur-md p-3.5 rounded-2xl border border-amber-200/80 dark:border-slate-700/50">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Promoções Ativas</p>
            <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5">{activeCount}</p>
          </div>

          <div className="bg-white/70 dark:bg-slate-950/40 backdrop-blur-md p-3.5 rounded-2xl border border-amber-200/80 dark:border-slate-700/50">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total de Usos / Cupons</p>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{totalRedemptions}</p>
          </div>

          <div className="bg-white/70 dark:bg-slate-950/40 backdrop-blur-md p-3.5 rounded-2xl border border-amber-200/80 dark:border-slate-700/50">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Programa Fidelidade</p>
            <p className="text-sm font-bold text-purple-700 dark:text-purple-300 mt-1 flex items-center gap-1">
              {loyaltyPromotion ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  <span>{loyaltyPromotion.loyaltyTargetVisits || 10} Selos = Prêmio</span>
                </>
              ) : (
                <span className="text-slate-500 text-xs font-normal">Não ativado</span>
              )}
            </p>
          </div>

          <div className="bg-white/70 dark:bg-slate-950/40 backdrop-blur-md p-3.5 rounded-2xl border border-amber-200/80 dark:border-slate-700/50">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Modalidade Desconto</p>
            <p className="text-xs font-bold text-sky-700 dark:text-sky-300 mt-1">
              Cupons, Happy Hour, Combo & Indique
            </p>
          </div>
        </div>
      </div>

      {/* Cartão Fidelidade Digital - Interactive Showcase Card */}
      <div className="bg-gradient-to-br from-purple-50 via-white to-purple-100 dark:from-purple-900 dark:via-slate-900 dark:to-slate-950 text-slate-900 dark:text-white rounded-3xl p-6 sm:p-8 border border-purple-200 dark:border-purple-500/30 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="bg-purple-500/15 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-400/40 dark:border-purple-400/30 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
                <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                Cartão Fidelidade Digital do Cliente
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {loyaltyPromotion ? loyaltyPromotion.title : 'Ative o Cartão Fidelidade no Seu Salão'}
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
              {loyaltyPromotion
                ? loyaltyPromotion.description
                : 'A cada agendamento concluído, o cliente acumula 1 selo/carimbo automático. Ao completar a meta, ganha o presente configurado!'}
            </p>

            <div className="pt-1 flex items-center gap-3">
              {loyaltyPromotion ? (
                <button
                  onClick={() => openEditModal(loyaltyPromotion)}
                  className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Editar Regra do Cartão</span>
                </button>
              ) : (
                <button
                  onClick={() => openNewModal('loyalty')}
                  className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Criar Cartão Fidelidade Agora</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Visual Stamp Card Preview */}
          <div className="bg-white/80 dark:bg-slate-950/80 border border-purple-200 dark:border-purple-500/40 p-5 rounded-2xl w-full max-w-md shadow-2xl space-y-4 shrink-0">
            <div className="flex items-center justify-between border-b border-purple-100 dark:border-slate-800 pb-3">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-purple-600 dark:text-purple-400">Cartão de Selos VIP</p>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Acumule e Ganhe Prêmios</p>
              </div>
              <span className="text-xs font-black bg-purple-500/15 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 px-2.5 py-1 rounded-lg border border-purple-500/30">
                10 Selos = Próximo Grátis
              </span>
            </div>

            {/* 10 Stamp Grid */}
            <div className="grid grid-cols-5 gap-2.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((stampNum) => {
                const isStamped = stampNum <= 7; // Show 7 stamps for preview
                return (
                  <div
                    key={stampNum}
                    className={`aspect-square rounded-xl border flex flex-col items-center justify-center relative transition-all ${
                      isStamped
                        ? 'bg-gradient-to-tr from-purple-600 to-indigo-500 border-purple-400 text-white shadow-md scale-102'
                        : 'bg-purple-50 dark:bg-slate-900 border-purple-100 dark:border-slate-800 text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {stampNum === 10 ? (
                      <Gift className={`w-5 h-5 ${isStamped ? 'text-amber-300 animate-bounce' : 'text-slate-600'}`} />
                    ) : isStamped ? (
                      <CheckCircle2 className="w-5 h-5 text-white" />
                    ) : (
                      <span className="text-xs font-bold">{stampNum}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="bg-purple-100/70 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-500/30 p-2.5 rounded-xl text-center">
              <p className="text-[11px] text-purple-800 dark:text-purple-200">
                🎁 Prêmio Atual: <strong>{loyaltyPromotion?.loyaltyRewardDescription || '1 Serviço Grátis a cada 10 visitas'}</strong>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Filter Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                filterType === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todas ({promotions.length})
            </button>

            <button
              onClick={() => setFilterType('coupon')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                filterType === 'coupon'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              Cupons
            </button>

            <button
              onClick={() => setFilterType('loyalty')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                filterType === 'loyalty'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Fidelidade
            </button>

            <button
              onClick={() => setFilterType('happy_hour')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                filterType === 'happy_hour'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Happy Hour
            </button>

            <button
              onClick={() => setFilterType('combo')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                filterType === 'combo'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50 text-blue-800 hover:bg-blue-100'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Combos
            </button>

            <button
              onClick={() => setFilterType('others')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                filterType === 'others'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              Especiais
            </button>
          </div>

          {/* Search Box */}
          <div className="relative shrink-0 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cupom, título..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:bg-white focus:border-amber-500 transition-all"
            />
          </div>
        </div>
      </div>

      {/* Promotions Cards Grid */}
      {filteredPromotions.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 space-y-3">
          <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
            <Gift className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-slate-800 text-base">Nenhuma promoção encontrada</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Crie novos cupons de desconto, cartão fidelidade ou campanhas de horário de pouco movimento para engajar seus clientes.
          </p>
          <button
            onClick={() => openNewModal('coupon')}
            className="mt-2 inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-4 py-2 rounded-xl shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Criar Primeira Promoção</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPromotions.map((promo) => {
            const badge = getTypeBadge(promo.type);

            return (
              <div
                key={promo.id}
                className={`bg-white rounded-2xl border transition-all hover:shadow-md flex flex-col justify-between overflow-hidden relative ${
                  promo.active ? 'border-slate-200' : 'border-slate-200 opacity-60 bg-slate-50'
                }`}
              >
                {/* Card Top Header */}
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${badge.bg}`}>
                      {badge.icon}
                      <span>{badge.label}</span>
                    </span>

                    <button
                      onClick={() => handleToggleActive(promo)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                        promo.active
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      {promo.active ? '● Ativo' : '○ Pausado'}
                    </button>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base leading-snug">{promo.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">{promo.description}</p>
                  </div>

                  {/* Code Display or Discount Badge */}
                  {promo.code && (
                    <div className="bg-amber-50 dark:bg-slate-900 text-slate-900 dark:text-white border border-amber-200/80 dark:border-transparent rounded-xl p-3 flex items-center justify-between gap-2 shadow-inner">
                      <div>
                        <p className="text-[9px] uppercase font-bold text-amber-700 dark:text-amber-400 tracking-wider">Código do Cupom</p>
                        <p className="text-sm font-mono font-black tracking-wider text-slate-900 dark:text-white">{promo.code}</p>
                      </div>
                      <button
                        onClick={() => handleCopyCode(promo.code!)}
                        className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedCode === promo.code ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Dynamic Rule Details */}
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1.5 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Valor do Desconto:</span>
                      <span className="font-bold text-slate-900">
                        {promo.discountType === 'percentage'
                          ? `${promo.discountValue}% OFF`
                          : promo.discountType === 'free_service'
                          ? 'Serviço Grátis'
                          : formatCurrency(promo.discountValue)}
                      </span>
                    </div>

                    {promo.minSpend ? (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Mínimo do Agendamento:</span>
                        <span className="font-medium text-slate-800">{formatCurrency(promo.minSpend)}</span>
                      </div>
                    ) : null}

                    {promo.type === 'happy_hour' && promo.happyHourStart && (
                      <div className="text-amber-900 bg-amber-50 p-2 rounded-xl border border-amber-200/60 space-y-1 text-xs">
                        <div className="flex items-center justify-between font-semibold">
                          <span>Horário Válido:</span>
                          <span>{promo.happyHourStart} às {promo.happyHourEnd}</span>
                        </div>
                        {promo.happyHourDays && promo.happyHourDays.length > 0 && (
                          <div className="flex items-center justify-between text-[11px] text-amber-800">
                            <span>Dias da Semana:</span>
                            <span className="font-bold">
                              {promo.happyHourDays
                                .map((day) => ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][day])
                                .join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {promo.validUntil ? (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Válido até:</span>
                        <span className="font-medium text-slate-800">{formatDateBR(promo.validUntil)}</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Validade:</span>
                        <span className="font-medium text-emerald-700">Indefinida / Sem Expiração</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Bottom Footer */}
                <div className="bg-slate-50 border-t border-slate-100 px-5 py-3 flex items-center justify-between text-xs">
                  <div className="text-slate-500 font-medium">
                    Usado <strong>{promo.usageCount || 0}</strong> vezes
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(promo)}
                      title="Editar Promoção"
                      className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-all cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setPromoToDelete(promo)}
                      title="Excluir Promoção"
                      className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal - Create / Edit Promotion */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto animate-fadeIn py-4 sm:py-8 my-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 space-y-4 sm:space-y-6 my-auto max-h-[calc(100dvh-2rem)] sm:max-h-[92dvh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Gift className="w-5 h-5 text-amber-500" />
                  {editingPromotion ? 'Editar Promoção' : 'Criar Nova Promoção'}
                </h3>
                <p className="text-xs text-slate-500">
                  Configure as regras do cupom, desconto ou fidelidade para o seu salão.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {/* Template / Presets Suggestions Dropdown */}
              <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-600 animate-pulse" />
                    💡 Ideias e Códigos de Cupons (Modelos de Sucesso)
                  </label>
                  {showTemplateSuccess && (
                    <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200 animate-pulse">
                      ✨ Carregado!
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  Não sabe qual promoção criar? Selecione uma ideia pronta de sucesso abaixo para preencher o formulário automaticamente:
                </p>
                <select
                  value={selectedTemplate}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-amber-500 shadow-2xs cursor-pointer"
                >
                  <option value="">-- Selecionar uma Ideia de Promoção / Cupom... --</option>
                  {PROMOTION_TEMPLATES.map((group) => (
                    <optgroup key={group.category} label={group.category}>
                      {group.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Type Selection Grid */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-2">
                  Tipo de Promoção:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {[
                    { id: 'coupon', label: 'Cupom Desconto', icon: <Tag className="w-4 h-4" /> },
                    { id: 'loyalty', label: 'Cartão Fidelidade', icon: <Award className="w-4 h-4" /> },
                    { id: 'happy_hour', label: 'Happy Hour (Folga)', icon: <Clock className="w-4 h-4" /> },
                    { id: 'combo', label: 'Combo Serviços', icon: <Zap className="w-4 h-4" /> },
                    { id: 'referral', label: 'Indique Amigo', icon: <HeartHandshake className="w-4 h-4" /> },
                    { id: 'birthday', label: 'Aniversariante', icon: <Gift className="w-4 h-4" /> },
                    { id: 'first_visit', label: 'Boas-Vindas 1º', icon: <Sparkles className="w-4 h-4" /> }
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setType(item.id as PromotionType)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                        type === item.id
                          ? 'border-amber-500 bg-amber-50 text-slate-950 font-bold shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-amber-600">{item.icon}</span>
                        {type === item.id && <span className="text-amber-600 font-bold">✓</span>}
                      </div>
                      <span className="text-[11px] mt-0.5">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Title and Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Título da Promoção *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: Cupom de Primavera 20%"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:bg-white focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Código do Cupom (Opcional)
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Ex: PRIMAVERA20"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono font-bold focus:outline-none focus:bg-white focus:border-amber-500 uppercase"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descrição Explicativa
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explicativo curto exibido para o cliente no agendamento..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:bg-white focus:border-amber-500"
                />
              </div>

              {/* Discount Value & Type */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Modalidade
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value="percentage">Porcentagem (%)</option>
                    <option value="fixed">Valor Fixo em Reais (R$)</option>
                    <option value="free_service">Serviço Grátis</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Valor do Desconto
                  </label>
                  {discountType === 'percentage' ? (
                  <IntegerInput
                    min={0}
                    max={100}
                    value={discountValue}
                    onChange={(v) => setDiscountValue(v === '' ? 0 : v)}
                    disabled={discountType === 'free_service'}
                    placeholder="15 (%)"
                  />
                  ) : (
                  <MoneyInput
                    value={discountValue}
                    onChange={(v) => setDiscountValue(v === '' ? 0 : v)}
                    disabled={discountType === 'free_service'}
                    placeholder="20,00 (R$)" 
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none disabled:opacity-50"
                  />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Valor Mínimo (R$)
                  </label>
                  <MoneyInput
                    value={minSpend}
                    onChange={(v) => setMinSpend(v === '' ? 0 : v)}
                    placeholder="0,00 (Sem mínimo)" 
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              {/* Specific Happy Hour Fields */}
              {type === 'happy_hour' && (
                <div className="bg-amber-50 border border-amber-200 p-3 rounded-2xl space-y-3">
                  <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    Horário do Happy Hour (Dias de Pouco Movimento)
                  </p>
                  
                  {/* Day of Week Selector */}
                  <div className="space-y-1">
                    <label className="block text-[10px] text-amber-900 font-semibold mb-1">Escolha os Dias da Semana:</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { value: 0, label: 'Dom' },
                        { value: 1, label: 'Seg' },
                        { value: 2, label: 'Ter' },
                        { value: 3, label: 'Qua' },
                        { value: 4, label: 'Qui' },
                        { value: 5, label: 'Sex' },
                        { value: 6, label: 'Sáb' },
                      ].map((day) => {
                        const isSelected = (happyHourDays || []).includes(day.value);
                        return (
                          <button
                            key={day.value}
                            type="button"
                            onClick={() => {
                              const currentDays = happyHourDays || [];
                              if (isSelected) {
                                setHappyHourDays(currentDays.filter((d) => d !== day.value));
                              } else {
                                setHappyHourDays([...currentDays, day.value]);
                              }
                            }}
                            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-white text-slate-600 border border-amber-200 hover:bg-amber-100'
                            }`}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] text-amber-900 font-semibold mb-1">Início (HH:mm)</label>
                      <input
                        type="time"
                        value={happyHourStart}
                        onChange={(e) => setHappyHourStart(e.target.value)}
                        className="w-full bg-white border border-amber-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-amber-900 font-semibold mb-1">Fim (HH:mm)</label>
                      <input
                        type="time"
                        value={happyHourEnd}
                        onChange={(e) => setHappyHourEnd(e.target.value)}
                        className="w-full bg-white border border-amber-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Specific Loyalty Fields */}
              {type === 'loyalty' && (
                <div className="bg-purple-50 border border-purple-200 p-3 rounded-2xl space-y-2">
                  <p className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-purple-600" />
                    Configuração do Cartão Fidelidade
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] text-purple-900 font-semibold mb-1">Número de Visitas para Ganhar</label>
                      <IntegerInput
                        min={1}
                        max={30}
                        value={loyaltyTargetVisits}
                        onChange={(v) => setLoyaltyTargetVisits(v === '' ? 0 : v)}
                        className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-purple-900 font-semibold mb-1">Prêmio Oferecido ao Cliente</label>
                      <input
                        type="text"
                        value={loyaltyRewardDescription}
                        onChange={(e) => setLoyaltyRewardDescription(e.target.value)}
                        placeholder="Ex: 1 Corte de Cabelo Grátis"
                        className="w-full bg-white border border-purple-200 rounded-xl px-3 py-1.5 font-bold"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Limits and Validity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Uso Máximo p/ Cliente
                    </label>
                    <div className="flex items-center gap-3 mb-2">
                      <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                        <input
                          type="radio"
                          checked={maxUsesPerClient === 1}
                          onChange={() => setMaxUsesPerClient(1)}
                          className="accent-amber-500"
                        />
                        Uso Único
                      </label>
                      <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                        <input
                          type="radio"
                          checked={maxUsesPerClient === 0}
                          onChange={() => setMaxUsesPerClient(0)}
                          className="accent-amber-500"
                        />
                        Ilimitado
                      </label>
                      <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                        <input
                          type="radio"
                          checked={maxUsesPerClient > 1}
                          onChange={() => setMaxUsesPerClient(2)}
                          className="accent-amber-500"
                        />
                        Várias
                      </label>
                    </div>
                    {maxUsesPerClient > 1 && (
                      <IntegerInput
                        min={2}
                        value={maxUsesPerClient}
                        onChange={(v) => setMaxUsesPerClient(v === '' ? 0 : v)}
                        placeholder="Qts. vezes?"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                      />
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Limite de Uso Geral (Total)
                    </label>
                    <IntegerInput
                      min={0}
                      value={maxUsages}
                      onChange={(v) => setMaxUsages(v === '' ? 0 : v)}
                      placeholder="0 = ilimitado" 
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Válido até (Opcional)
                    </label>
                    <input
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
                <span className="text-xs font-bold text-slate-800">
                  {active ? 'Promoção Ativa' : 'Promoção Pausada'}
                </span>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all shadow-md cursor-pointer"
                >
                  {editingPromotion ? 'Salvar Alterações' : 'Criar Promoção'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Delete Confirmation */}
      {promoToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto animate-fadeIn py-4 sm:py-8 my-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-4 sm:p-6 shadow-xl border border-slate-100 my-auto max-h-[calc(100dvh-2rem)] flex flex-col overflow-y-auto">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-600 flex-shrink-0 animate-pulse">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h3 className="text-sm font-black text-slate-900">
                  Excluir Promoção
                </h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  Tem certeza que deseja excluir a promoção <strong className="text-slate-800">"{promoToDelete.title}"</strong>? Esta ação é irreversível e os clientes não poderão mais usar este cupom ou participar deste programa.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPromoToDelete(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePromotion(promoToDelete.id);
                  setPromoToDelete(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all shadow-md cursor-pointer"
              >
                Excluir Promoção
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
