import React from 'react';
import { Award, Check, Sparkles, Gift, Crown, Smartphone, Info, ShieldCheck } from 'lucide-react';
import { Promotion } from '../types';
import { formatCurrency } from '../utils/storage';

interface LoyaltyCardProps {
  clientName?: string;
  clientPhone?: string;
  totalVisits: number; // Current completed visits
  loyaltyPromotion?: Promotion | null;
  theme?: 'dark' | 'light';
}

export const LoyaltyCard: React.FC<LoyaltyCardProps> = ({
  clientName = 'Cliente Especial',
  clientPhone = '',
  totalVisits = 0,
  loyaltyPromotion,
  theme = 'light'
}) => {
  // Extract target and reward details from the promotion or use default
  const targetVisits = loyaltyPromotion?.loyaltyTargetVisits || 10;
  const rewardDesc = loyaltyPromotion?.loyaltyRewardDescription || '1 Serviço ou Brinde Especial';
  const promoTitle = loyaltyPromotion?.title || 'Programa de Fidelidade';

  // Calculate stamps: each completed visit is a stamp. 
  // Each targetVisits completed equals a fully redeemed card.
  // Stamps remaining in the current card is totalVisits % targetVisits.
  // To keep it self-consistent, we count stamps correctly.
  // We can count total completed visits and compare with redeemed ones.
  // In the simple display, stampsCount is totalVisits % targetVisits:
  let stampsCount = totalVisits % targetVisits;
  if (totalVisits > 0 && stampsCount === 0) {
    // If they have completed exactly a multiple, and haven't claimed it yet, they have targetVisits stamps.
    stampsCount = targetVisits;
  }

  const remaining = targetVisits - stampsCount;
  const isCompleted = stampsCount === targetVisits;

  // Generate stamps array
  const stamps = Array.from({ length: targetVisits });
  const isDark = theme === 'dark';

  // Generate a premium Member Number based on their phone digits
  const cleanPhone = clientPhone.replace(/\D/g, '');
  const memberId = cleanPhone.length >= 8 
    ? `FID-${cleanPhone.substring(0, 2)}-${cleanPhone.substring(2, 6)}-${cleanPhone.substring(6)}` 
    : 'FID-MEMBER-NEW';

  return (
    <div className="space-y-3 w-full">
      {/* REAL PHYSICAL CARD VISUAL */}
      <div 
        className={`relative w-full overflow-hidden rounded-3xl border transition-all duration-300 transform hover:scale-[1.01] hover:shadow-xl ${
          isDark 
            ? 'bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-slate-800 shadow-2xl text-white' 
            : 'bg-gradient-to-br from-slate-50 via-white to-slate-100 border-slate-200/80 shadow-lg text-slate-800'
        }`}
      >
        {/* Decorative Top Holographic Glow */}
        <div className={`absolute -right-16 -top-16 w-44 h-44 rounded-full blur-3xl opacity-25 pointer-events-none ${
          isCompleted ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
        }`} />
        <div className="absolute -left-16 -bottom-16 w-40 h-40 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Diagonal subtle security line mesh */}
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:16px_16px]" />

        {/* Card Header */}
        <div className={`p-4 sm:p-5 flex items-start justify-between border-b ${
          isDark ? 'border-slate-800/80' : 'border-slate-100'
        }`}>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <Crown className={`w-4 h-4 ${isCompleted ? 'text-emerald-400 animate-bounce' : (isDark ? 'text-amber-400' : 'text-amber-600')}`} />
              <span className={`text-[9px] font-black tracking-widest uppercase ${
                isCompleted ? 'text-emerald-400' : (isDark ? 'text-amber-400' : 'text-amber-600')
              }`}>
                Fidelity Club Member
              </span>
            </div>
            <h4 className="text-sm font-black tracking-tight leading-tight uppercase">
              {promoTitle}
            </h4>
          </div>
          
          {/* Stamp counter badge */}
          <div className={`px-3 py-1.5 rounded-full text-[10px] font-black flex items-center gap-1.5 shrink-0 shadow-sm ${
            isCompleted 
              ? 'bg-emerald-500 text-white border border-emerald-400 animate-pulse' 
              : isDark 
                ? 'bg-amber-400/10 text-amber-300 border border-amber-400/20' 
                : 'bg-amber-100 text-amber-850 border border-amber-200'
          }`}>
            {isCompleted ? (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                PRÊMIO LIBERADO!
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                {stampsCount} de {targetVisits} Selos
              </>
            )}
          </div>
        </div>

        {/* Card Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* Card Meta & Golden Microchip */}
          <div className="flex items-center justify-between gap-4">
            {/* Golden EMV Smart Chip Visual */}
            <div className="w-10 h-8 rounded-lg bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 border border-amber-200/50 shadow-inner p-1 flex flex-col justify-between shrink-0 relative overflow-hidden">
              <div className="absolute inset-x-0 top-1/2 h-0.5 bg-slate-900/10" />
              <div className="absolute inset-y-0 left-1/2 w-0.5 bg-slate-900/10" />
              <div className="w-3 h-2 rounded bg-amber-400/30 border border-amber-300/40" />
              <div className="w-4 h-2 rounded bg-amber-400/30 border border-amber-300/40 align-self-end ml-auto" />
            </div>

            <div className="text-right space-y-0.5 flex-1 min-w-0">
              <span className={`text-[8px] font-black tracking-wider uppercase block ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}>
                Cardholder ID
              </span>
              <p className="font-mono text-xs font-bold tracking-widest text-slate-400 truncate">
                {memberId}
              </p>
            </div>
          </div>

          {/* Client Name Block */}
          <div className="space-y-0.5">
            <span className={`text-[8px] font-black tracking-wider uppercase block ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}>
              Member Name
            </span>
            <p className="font-black text-sm tracking-wide uppercase truncate">
              {clientName}
            </p>
          </div>

          {/* Stamp slots grid - "Stamps Booklet" */}
          <div className="space-y-1.5">
            <span className={`text-[8px] font-black tracking-wider uppercase block ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}>
              Selo-Cards Acumulados:
            </span>
            
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {stamps.map((_, index) => {
                const isStamped = index < stampsCount;
                const isLast = index === targetVisits - 1;
                
                return (
                  <div 
                    key={index} 
                    className={`relative aspect-square rounded-2xl flex items-center justify-center border-2 transition-all duration-300 ${
                      isStamped
                        ? 'bg-gradient-to-br from-amber-400 to-amber-500 border-amber-300 text-slate-950 scale-105 shadow-[0_0_10px_rgba(245,158,11,0.4)]'
                        : isLast
                          ? isDark
                            ? 'bg-slate-900 border-dashed border-emerald-500/40 text-emerald-400'
                            : 'bg-emerald-50 border-dashed border-emerald-500/40 text-emerald-600'
                          : isDark
                            ? 'bg-slate-950 border-slate-800 text-slate-800'
                            : 'bg-slate-100 border-slate-200 text-slate-300'
                    }`}
                    title={isLast ? 'Prêmio!' : `Selo ${index + 1}`}
                  >
                    {isStamped ? (
                      <Sparkles className="w-4 h-4 animate-pulse" />
                    ) : isLast ? (
                      <Gift className="w-4 h-4 animate-bounce" />
                    ) : (
                      <span className="text-[10px] font-black select-none">{index + 1}</span>
                    )}
                    
                    {/* Index label inside stamp */}
                    {isStamped && (
                      <span className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-black leading-none ${
                        isDark ? 'bg-slate-950 text-amber-300 border border-slate-800' : 'bg-white text-amber-700 border border-amber-200'
                      }`}>
                        {index + 1}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reward Goal Description */}
          <div className={`p-3.5 rounded-2xl border flex gap-3 items-center ${
            isCompleted
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              : isDark 
                ? 'bg-slate-950/60 border-slate-800 text-slate-200' 
                : 'bg-white border-slate-200 text-slate-700'
          }`}>
            <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-400'
                : isDark
                  ? 'bg-amber-400/10 text-amber-400'
                  : 'bg-amber-100 text-amber-700'
            }`}>
              <Award className="w-5 h-5 animate-pulse" />
            </div>
            <div className="space-y-0.5 text-xs flex-1">
              <p className="font-extrabold text-[11px]">Recompensa ao Completar:</p>
              <p className={`font-semibold text-xs leading-snug ${isCompleted ? 'text-emerald-300 font-bold' : 'text-slate-500'}`}>
                {rewardDesc}
              </p>
            </div>
          </div>
        </div>

        {/* Card Footer Status */}
        <div className={`p-3.5 text-center text-xs font-bold border-t ${
          isCompleted
            ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
            : isDark 
              ? 'bg-slate-950/40 border-slate-800/60 text-slate-400' 
              : 'bg-slate-50 border-slate-100 text-slate-600'
        }`}>
          {isCompleted ? (
            <div className="flex items-center justify-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span>Parabéns! Sua recompensa está liberada para uso!</span>
            </div>
          ) : (
            <span>Falta apenas {remaining} {remaining === 1 ? 'atendimento' : 'atendimentos'} para o seu prêmio!</span>
          )}
        </div>
      </div>

      {/* DETAILED GUIDES & INSTRUCTIONS BOX */}
      <div className={`p-3.5 rounded-2xl border text-[10px] leading-relaxed space-y-2 ${
        isDark 
          ? 'bg-slate-950/40 border-slate-800 text-slate-400' 
          : 'bg-slate-50 border-slate-200 text-slate-500'
      }`}>
        <p className="font-bold text-xs flex items-center gap-1.5 text-slate-400">
          <Info className="w-3.5 h-3.5" />
          Como funciona o Cartão Fidelidade?
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-slate-200/50 dark:border-slate-800/50 mt-1">
          <div className="space-y-1">
            <p className="font-black text-slate-300 dark:text-slate-300 uppercase flex items-center gap-1">
              <Smartphone className="w-3 h-3 text-amber-500" /> Para o Cliente:
            </p>
            <p>
              Ao fazer o agendamento e digitar seu telefone, você verá o seu cartão. Se ele estiver completo (cheio de selos), uma opção surgirá para você <strong>"Resgatar Recompensa"</strong>. O valor do serviço será zerado ou descontado na hora!
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-black text-slate-300 dark:text-slate-300 uppercase flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" /> Para o Profissional:
            </p>
            <p>
              Ao finalizar o agendamento do cliente e abrir o Checkout, se ele for elegível para prêmio, aparecerá um aviso destacado: <strong>"Recompensa Disponível"</strong>. Basta clicar em aplicar para registrar o desconto na fatura do salão.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
