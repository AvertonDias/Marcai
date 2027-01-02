import React, { useState, useEffect } from 'react';
import { User, Users, Percent, Info } from 'lucide-react';
import { IntegerInput } from './NumericInputs';

interface WorkTypeCommissionSelectorProps {
  workType?: 'solo' | 'team';
  onChangeWorkType?: (type: 'solo' | 'team') => void;
  commissionRate: number;
  onChangeCommissionRate: (rate: number) => void;
  dark?: boolean;
}

export const WorkTypeCommissionSelector: React.FC<WorkTypeCommissionSelectorProps> = ({
  workType: externalWorkType,
  onChangeWorkType,
  commissionRate,
  onChangeCommissionRate,
  dark = false
}) => {
  const [internalWorkType, setInternalWorkType] = useState<'solo' | 'team'>(() => {
    if (externalWorkType) return externalWorkType;
    return commissionRate > 0 ? 'team' : 'solo';
  });

  const [hasTeamCommission, setHasTeamCommission] = useState<boolean>(() => {
    return commissionRate > 0;
  });

  const mode = externalWorkType !== undefined ? externalWorkType : internalWorkType;

  useEffect(() => {
    if (externalWorkType !== undefined) {
      setInternalWorkType(externalWorkType);
    }
  }, [externalWorkType]);

  const handleSelectType = (type: 'solo' | 'team') => {
    setInternalWorkType(type);
    if (onChangeWorkType) onChangeWorkType(type);

    if (type === 'solo') {
      onChangeCommissionRate(0);
    } else {
      if (hasTeamCommission) {
        if (commissionRate === 0) onChangeCommissionRate(50);
      } else {
        onChangeCommissionRate(0);
      }
    }
  };

  const handleToggleTeamCommission = (enabled: boolean) => {
    setHasTeamCommission(enabled);
    if (!enabled) {
      onChangeCommissionRate(0);
    } else {
      onChangeCommissionRate(commissionRate > 0 ? commissionRate : 50);
    }
  };

  const containerBg = dark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const cardBg = dark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const labelColor = dark ? 'text-slate-200' : 'text-slate-800';
  const subTextColor = dark ? 'text-slate-400' : 'text-slate-500';
  const inputBg = dark
    ? 'bg-slate-950 border-slate-700 text-white focus:border-amber-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500';

  return (
    <div className={`p-4 rounded-2xl border ${containerBg} space-y-3`}>
      <div className="flex items-center justify-between">
        <label className={`text-xs font-bold ${labelColor} flex items-center gap-1.5`}>
          <Percent className="w-4 h-4 text-amber-500" />
          Modelo de Atendimento & Comissão
        </label>
      </div>

      {/* Select Mode: Solo vs Equipe */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleSelectType('solo')}
          className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
            mode === 'solo'
              ? 'bg-amber-500/10 border-amber-500 text-amber-600 dark:text-amber-400 shadow-2xs'
              : `${cardBg} ${subTextColor} hover:border-slate-300 dark:hover:border-slate-700`
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              Trabalho Solo
            </span>
            {mode === 'solo' && <span className="text-[10px] bg-amber-500 text-slate-950 font-bold px-1.5 py-0.5 rounded-md">Ativo</span>}
          </div>
          <p className="text-[10px] opacity-80 leading-tight">
            Sem comissão (100% faturamento direto do profissional)
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleSelectType('team')}
          className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
            mode === 'team'
              ? 'bg-amber-500/10 border-amber-500 text-amber-600 dark:text-amber-400 shadow-2xs'
              : `${cardBg} ${subTextColor} hover:border-slate-300 dark:hover:border-slate-700`
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Em Equipe
            </span>
            {mode === 'team' && <span className="text-[10px] bg-amber-500 text-slate-950 font-bold px-1.5 py-0.5 rounded-md">Ativo</span>}
          </div>
          <p className="text-[10px] opacity-80 leading-tight">
            Para salões/barbearias (Comissão opcional)
          </p>
        </button>
      </div>

      {/* Mode Details */}
      {mode === 'solo' && (
        <div className={`p-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300 text-[11px] flex items-center gap-2`}>
          <Info className="w-4 h-4 shrink-0 text-amber-500" />
          <span><strong>Trabalho Solo:</strong> Não há comissão configurada (0%). Todo o valor dos atendimentos permanece com o profissional.</span>
        </div>
      )}

      {mode === 'team' && (
        <div className={`p-3 rounded-xl border ${cardBg} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${labelColor}`}>
              Usar comissão de repasse para a equipe?
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={hasTeamCommission}
                onChange={(e) => handleToggleTeamCommission(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-8 h-4 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
            </label>
          </div>

          {hasTeamCommission ? (
            <div className="flex items-center gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="flex-1">
                <label className={`block text-[11px] font-semibold ${subTextColor} mb-1`}>
                  Porcentagem de Comissão da Equipe (%)
                </label>
                <div className="flex items-center gap-2">
                  <IntegerInput
                    min={0}
                    max={100}
                    value={commissionRate}
                    onChange={(v) => onChangeCommissionRate(v === '' ? 0 : Math.min(100, Math.max(0, v)))}
                    className={`w-28 border rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none ${inputBg}`}
                  />
                  <span className={`text-xs font-bold ${labelColor}`}>% do valor do serviço</span>
                </div>
              </div>
            </div>
          ) : (
            <p className={`text-[10px] ${subTextColor} italic border-t border-slate-100 dark:border-slate-800 pt-2`}>
              Comissão desativada (0%). Os profissionais da equipe receberão o valor integral dos atendimentos.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
