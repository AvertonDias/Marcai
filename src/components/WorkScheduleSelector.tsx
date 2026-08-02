import React, { useState } from 'react';
import { Clock, Coffee, Calendar, SlidersHorizontal, Check } from 'lucide-react';
import { WEEKDAYS } from '../utils/constants';
import { DailySchedule } from '../types';

interface WorkScheduleSelectorProps {
  workingDays: number[];
  onChangeWorkingDays: (days: number[]) => void;
  workStart: string;
  onChangeWorkStart: (time: string) => void;
  workEnd: string;
  onChangeWorkEnd: (time: string) => void;
  breakStart?: string;
  onChangeBreakStart?: (time: string) => void;
  breakEnd?: string;
  onChangeBreakEnd?: (time: string) => void;
  hasBreak?: boolean;
  onToggleHasBreak?: (has: boolean) => void;
  dailySchedules?: Record<number, DailySchedule>;
  onChangeDailySchedules?: (schedules: Record<number, DailySchedule>) => void;
  dark?: boolean;
}

export const WorkScheduleSelector: React.FC<WorkScheduleSelectorProps> = ({
  workingDays,
  onChangeWorkingDays,
  workStart,
  onChangeWorkStart,
  workEnd,
  onChangeWorkEnd,
  breakStart = '12:00',
  onChangeBreakStart,
  breakEnd = '13:00',
  onChangeBreakEnd,
  hasBreak = true,
  onToggleHasBreak,
  dailySchedules = {},
  onChangeDailySchedules,
  dark = false
}) => {
  const [isCustomMode, setIsCustomMode] = useState<boolean>(() => {
    return Object.keys(dailySchedules).length > 0;
  });

  const toggleDay = (dayId: number) => {
    if (workingDays.includes(dayId)) {
      if (workingDays.length === 1) {
        alert('Selecione ao menos um dia de trabalho.');
        return;
      }
      const updatedDays = workingDays.filter((d) => d !== dayId);
      onChangeWorkingDays(updatedDays);

      if (onChangeDailySchedules) {
        const updatedSchedules = { ...dailySchedules };
        delete updatedSchedules[dayId];
        onChangeDailySchedules(updatedSchedules);
      }
    } else {
      const updatedDays = [...workingDays, dayId].sort();
      onChangeWorkingDays(updatedDays);

      if (onChangeDailySchedules) {
        const updatedSchedules = {
          ...dailySchedules,
          [dayId]: {
            workStart,
            workEnd,
            hasBreak,
            breakStart,
            breakEnd
          }
        };
        onChangeDailySchedules(updatedSchedules);
      }
    }
  };

  const updateDaySchedule = (dayId: number, patch: Partial<DailySchedule>) => {
    if (!onChangeDailySchedules) return;
    const current = dailySchedules[dayId] || {
      workStart,
      workEnd,
      hasBreak,
      breakStart,
      breakEnd
    };
    const updated = {
      ...dailySchedules,
      [dayId]: { ...current, ...patch }
    };
    onChangeDailySchedules(updated);
  };

  const toggleCustomMode = (enabled: boolean) => {
    setIsCustomMode(enabled);
    if (enabled && onChangeDailySchedules) {
      // Initialize daily schedules for all selected working days
      const initSchedules: Record<number, DailySchedule> = { ...dailySchedules };
      workingDays.forEach((dayId) => {
        if (!initSchedules[dayId]) {
          initSchedules[dayId] = {
            workStart,
            workEnd,
            hasBreak,
            breakStart,
            breakEnd
          };
        }
      });
      onChangeDailySchedules(initSchedules);
    } else if (!enabled && onChangeDailySchedules) {
      // Clear custom daily schedules to fallback to uniform
      onChangeDailySchedules({});
    }
  };

  const containerBg = dark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const labelColor = dark ? 'text-slate-300' : 'text-slate-700';
  const cardBg = dark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const inputBg = dark
    ? 'bg-slate-950 border-slate-700 text-white focus:border-amber-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500';

  const handleTimePickerClick = (e: React.MouseEvent<HTMLInputElement>) => {
    try {
      e.currentTarget.showPicker?.();
    } catch {
      // Ignored cross-origin iframe SecurityError
    }
  };

  return (
    <div className={`p-4 rounded-2xl border ${containerBg} space-y-4`}>
      {/* Header: Mode Switcher */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200/50 dark:border-slate-800">
        <label className={`text-xs font-bold ${labelColor} flex items-center gap-1.5`}>
          <Calendar className="w-4 h-4 text-amber-500" />
          Dias de Trabalho & Horários
        </label>

        <div className="flex items-center gap-1 bg-slate-200/60 dark:bg-slate-900 p-0.5 rounded-xl border border-slate-300/40 dark:border-slate-800">
          <button
            type="button"
            onClick={() => toggleCustomMode(false)}
            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all ${
              !isCustomMode
                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Horário Único
          </button>
          <button
            type="button"
            onClick={() => toggleCustomMode(true)}
            className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 ${
              isCustomMode
                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            Por Dia Individual
          </button>
        </div>
      </div>

      {/* 1. Dias da Semana */}
      <div>
        <span className={`block text-[11px] font-semibold ${labelColor} mb-2`}>
          Selecione os dias de atendimento:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((day) => {
            const isSelected = workingDays.includes(day.id);
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => toggleDay(day.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  isSelected
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : dark
                    ? 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    : 'bg-white text-slate-500 border border-slate-200 hover:text-slate-800'
                }`}
                title={day.name}
              >
                {day.short}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. MODE A: UNIFORM SCHEDULE */}
      {!isCustomMode && (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={`block text-[11px] font-bold ${labelColor} mb-1 flex items-center gap-1`}>
                <Clock className="w-3 h-3 text-amber-500" />
                Início da Jornada
              </label>
              <input
                type="time"
                value={workStart}
                onClick={handleTimePickerClick}
                onChange={(e) => onChangeWorkStart(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
              />
            </div>

            <div>
              <label className={`block text-[11px] font-bold ${labelColor} mb-1 flex items-center gap-1`}>
                <Clock className="w-3 h-3 text-amber-500" />
                Fim da Jornada
              </label>
              <input
                type="time"
                value={workEnd}
                onClick={handleTimePickerClick}
                onChange={(e) => onChangeWorkEnd(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
              />
            </div>
          </div>

          {/* Intervalo de Almoço */}
          <div className="pt-2 border-t border-slate-200/20 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <label className={`text-xs font-bold ${labelColor} flex items-center gap-1.5`}>
                <Coffee className="w-3.5 h-3.5 text-amber-500" />
                Pausa / Intervalo para Almoço
              </label>
              {onToggleHasBreak && (
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasBreak}
                    onChange={(e) => onToggleHasBreak(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              )}
            </div>

            {hasBreak && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className={`block text-[10px] font-semibold ${labelColor} mb-1`}>
                    Início do Almoço
                  </span>
                  <input
                    type="time"
                    value={breakStart}
                    onClick={handleTimePickerClick}
                    onChange={(e) => onChangeBreakStart && onChangeBreakStart(e.target.value)}
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                  />
                </div>
                <div>
                  <span className={`block text-[10px] font-semibold ${labelColor} mb-1`}>
                    Fim do Almoço
                  </span>
                  <input
                    type="time"
                    value={breakEnd}
                    onClick={handleTimePickerClick}
                    onChange={(e) => onChangeBreakEnd && onChangeBreakEnd(e.target.value)}
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. MODE B: INDIVIDUAL DAILY SCHEDULES */}
      {isCustomMode && (
        <div className="space-y-3 pt-1">
          <p className={`text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1`}>
            <Check className="w-3.5 h-3.5" />
            Configure o horário específico de atendimento para cada dia:
          </p>

          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {WEEKDAYS.filter((d) => workingDays.includes(d.id)).map((day) => {
              const schedule = dailySchedules[day.id] || {
                workStart,
                workEnd,
                hasBreak,
                breakStart,
                breakEnd
              };

              const dayHasBreak = schedule.hasBreak ?? true;

              return (
                <div key={day.id} className={`p-3 rounded-xl border ${cardBg} space-y-2 shadow-2xs`}>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                      {day.name}
                    </span>

                    <label className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={dayHasBreak}
                        onChange={(e) => updateDaySchedule(day.id, { hasBreak: e.target.checked })}
                        className="rounded text-amber-500 focus:ring-amber-500"
                      />
                      Ter Almoço
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                        Início
                      </span>
                      <input
                        type="time"
                        value={schedule.workStart}
                        onClick={handleTimePickerClick}
                        onChange={(e) => updateDaySchedule(day.id, { workStart: e.target.value })}
                        className={`w-full border rounded-lg px-2 py-1 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                      />
                    </div>

                    <div>
                      <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                        Fim
                      </span>
                      <input
                        type="time"
                        value={schedule.workEnd}
                        onClick={handleTimePickerClick}
                        onChange={(e) => updateDaySchedule(day.id, { workEnd: e.target.value })}
                        className={`w-full border rounded-lg px-2 py-1 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                      />
                    </div>

                    {dayHasBreak && (
                      <>
                        <div>
                          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                            Almoço Início
                          </span>
                          <input
                            type="time"
                            value={schedule.breakStart || '12:00'}
                            onClick={handleTimePickerClick}
                            onChange={(e) => updateDaySchedule(day.id, { breakStart: e.target.value })}
                            className={`w-full border rounded-lg px-2 py-1 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                          />
                        </div>

                        <div>
                          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                            Almoço Fim
                          </span>
                          <input
                            type="time"
                            value={schedule.breakEnd || '13:00'}
                            onClick={handleTimePickerClick}
                            onChange={(e) => updateDaySchedule(day.id, { breakEnd: e.target.value })}
                            className={`w-full border rounded-lg px-2 py-1 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
