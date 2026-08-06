import React, { useState } from 'react';
import { Clock, Coffee, Calendar, SlidersHorizontal, Check, Palmtree, Flag, Plus, Trash2, CalendarOff, AlertCircle } from 'lucide-react';
import { WEEKDAYS } from '../utils/constants';
import { DailySchedule, TimeOffPeriod } from '../types';
import { getBrazilianHolidays, isProWorkingOnHoliday } from '../utils/holidaysUtils';
import { TODAY_STR } from '../utils/storage';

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
  timeOffPeriods?: TimeOffPeriod[];
  onChangeTimeOffPeriods?: (periods: TimeOffPeriod[]) => void;
  holidayRules?: Record<string, boolean>; // key: YYYY-MM-DD => boolean (true = trabalha, false = folga)
  onChangeHolidayRules?: (rules: Record<string, boolean>) => void;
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
  timeOffPeriods = [],
  onChangeTimeOffPeriods,
  holidayRules = {},
  onChangeHolidayRules,
  dark = false
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'weekly' | 'timeoff' | 'holidays'>('weekly');

  const [isCustomMode, setIsCustomMode] = useState<boolean>(() => {
    return Object.keys(dailySchedules).length > 0;
  });

  // State for adding new time-off period
  const [newTimeOffStart, setNewTimeOffStart] = useState('');
  const [newTimeOffEnd, setNewTimeOffEnd] = useState('');
  const [newTimeOffReason, setNewTimeOffReason] = useState('Férias');
  const [showTimeOffForm, setShowTimeOffForm] = useState(false);

  // State for custom holiday
  const [customHolidayDate, setCustomHolidayDate] = useState('');
  const [customHolidayName, setCustomHolidayName] = useState('');
  const [showCustomHolidayForm, setShowCustomHolidayForm] = useState(false);

  const currentYear = new Date().getFullYear();
  const nationalHolidays = [
    ...getBrazilianHolidays(currentYear),
    ...getBrazilianHolidays(currentYear + 1)
  ].filter(h => h.date >= TODAY_STR);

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
      onChangeDailySchedules({});
    }
  };

  // Time off handlers
  const handleAddTimeOff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTimeOffStart) {
      alert('Informe a data inicial do período.');
      return;
    }
    const endDate = newTimeOffEnd || newTimeOffStart;
    if (newTimeOffStart > endDate) {
      alert('A data inicial não pode ser maior que a data final.');
      return;
    }

    const newPeriod: TimeOffPeriod = {
      id: 'timeoff-' + Date.now(),
      startDate: newTimeOffStart,
      endDate: endDate,
      reason: newTimeOffReason.trim() || 'Folga / Férias',
      type: newTimeOffReason.toLowerCase().includes('férias') ? 'vacation' : 'day_off'
    };

    if (onChangeTimeOffPeriods) {
      onChangeTimeOffPeriods([...timeOffPeriods, newPeriod]);
    }
    setNewTimeOffStart('');
    setNewTimeOffEnd('');
    setNewTimeOffReason('Férias');
    setShowTimeOffForm(false);
  };

  const handleRemoveTimeOff = (id: string) => {
    if (onChangeTimeOffPeriods) {
      onChangeTimeOffPeriods(timeOffPeriods.filter((p) => p.id !== id));
    }
  };

  // Holiday handlers
  const toggleHolidayWorking = (dateKey: string, currentVal: boolean) => {
    if (!onChangeHolidayRules) return;
    const updated = {
      ...holidayRules,
      [dateKey]: !currentVal
    };
    onChangeHolidayRules(updated);
  };

  const handleAddCustomHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customHolidayDate) return;
    if (onChangeHolidayRules) {
      // By default set custom holiday as day off (false)
      onChangeHolidayRules({
        ...holidayRules,
        [customHolidayDate]: false
      });
    }
    setCustomHolidayDate('');
    setCustomHolidayName('');
    setShowCustomHolidayForm(false);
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
      // Ignored
    }
  };

  return (
    <div className={`p-4 rounded-2xl border ${containerBg} space-y-4`}>
      {/* Sub Tab Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/50 dark:bg-slate-900 rounded-xl border border-slate-300/40 dark:border-slate-800 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveSubTab('weekly')}
          className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'weekly'
              ? 'bg-amber-500 text-slate-950 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          Expediente Semanal
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('timeoff')}
          className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'timeoff'
              ? 'bg-amber-500 text-slate-950 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Palmtree className="w-3.5 h-3.5" />
          Folgas & Férias
          {timeOffPeriods.length > 0 && (
            <span className="ml-1 bg-slate-900 dark:bg-slate-950 text-amber-400 text-[10px] px-1.5 py-0.2 rounded-full font-black">
              {timeOffPeriods.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('holidays')}
          className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'holidays'
              ? 'bg-amber-500 text-slate-950 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          Feriados Nacionais
        </button>
      </div>

      {/* SUB-TAB 1: WEEKLY SCHEDULE */}
      {activeSubTab === 'weekly' && (
        <div className="space-y-4">
          {/* Header: Mode Switcher */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/50 dark:border-slate-800">
            <label className={`text-xs font-bold ${labelColor} flex items-center gap-1.5`}>
              <Clock className="w-4 h-4 text-amber-500" />
              Dias da Semana & Horários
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

          {/* Dias da Semana */}
          <div>
            <span className={`block text-[11px] font-semibold ${labelColor} mb-2`}>
              Selecione os dias de atendimento semanal:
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

          {/* UNIFORM SCHEDULE */}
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

          {/* INDIVIDUAL DAILY SCHEDULES */}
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
      )}

      {/* SUB-TAB 2: TIME OFF & VACATION */}
      {activeSubTab === 'timeoff' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/50 dark:border-slate-800">
            <div>
              <h4 className={`text-xs font-bold ${labelColor} flex items-center gap-1.5`}>
                <Palmtree className="w-4 h-4 text-amber-500" />
                Períodos de Ausência (Folgas, Férias & Cursos)
              </h4>
              <p className="text-[10px] text-slate-400">
                O profissional não receberá agendamentos durante estes períodos.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowTimeOffForm(!showTimeOffForm)}
              className="px-2.5 py-1.5 bg-amber-500 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1 hover:bg-amber-400 transition-colors shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Cadastrar Folga / Férias
            </button>
          </div>

          {/* New Time-off Form */}
          {showTimeOffForm && (
            <form onSubmit={handleAddTimeOff} className={`p-3 rounded-2xl border ${cardBg} space-y-3`}>
              <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1">
                <CalendarOff className="w-3.5 h-3.5 text-amber-500" />
                Novo Período de Indisponibilidade
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Data Inicial *
                  </label>
                  <input
                    type="date"
                    value={newTimeOffStart}
                    onChange={(e) => setNewTimeOffStart(e.target.value)}
                    required
                    className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Data Final (opcional)
                  </label>
                  <input
                    type="date"
                    value={newTimeOffEnd}
                    onChange={(e) => setNewTimeOffEnd(e.target.value)}
                    placeholder="Mesmo dia se vazio"
                    className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Motivo / Descrição
                  </label>
                  <input
                    type="text"
                    value={newTimeOffReason}
                    onChange={(e) => setNewTimeOffReason(e.target.value)}
                    placeholder="ex: Férias de Verão, Folga"
                    className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold ${inputBg}`}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowTimeOffForm(false)}
                  className="px-3 py-1 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold text-xs rounded-xl shadow-2xs hover:bg-amber-400"
                >
                  Salvar Período
                </button>
              </div>
            </form>
          )}

          {/* List of Time Off Periods */}
          {timeOffPeriods.length === 0 ? (
            <div className="text-center py-6 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-4">
              <Palmtree className="w-8 h-8 text-slate-400 mx-auto mb-1 opacity-50" />
              <p className="text-xs text-slate-400 font-medium">Nenhum período de férias ou folga cadastrado.</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Clique acima para definir dias que o profissional estará indisponível.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {timeOffPeriods.map((period) => {
                const formatDate = (dStr: string) => {
                  if (!dStr) return '';
                  const [y, m, d] = dStr.split('-');
                  return `${d}/${m}/${y}`;
                };
                const isSingleDay = !period.endDate || period.endDate === period.startDate;

                return (
                  <div
                    key={period.id}
                    className={`p-3 rounded-xl border ${cardBg} flex items-center justify-between gap-3 shadow-2xs`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold shrink-0">
                        <Palmtree className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {period.reason || 'Folga / Férias'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                            {period.type === 'vacation' ? 'Férias' : 'Ausência'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                          {isSingleDay
                            ? `Dia: ${formatDate(period.startDate)}`
                            : `Período: ${formatDate(period.startDate)} até ${formatDate(period.endDate)}`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveTimeOff(period.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-500/10"
                      title="Excluir período"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: HOLIDAYS */}
      {activeSubTab === 'holidays' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/50 dark:border-slate-800">
            <div>
              <h4 className={`text-xs font-bold ${labelColor} flex items-center gap-1.5`}>
                <Flag className="w-4 h-4 text-amber-500" />
                Feriados Nacionais do Brasil & Atendimento
              </h4>
              <p className="text-[10px] text-slate-400">
                Defina se este profissional vai trabalhar ou folgar nos feriados nacionais.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowCustomHolidayForm(!showCustomHolidayForm)}
              className="px-2.5 py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-white font-bold text-xs rounded-xl flex items-center gap-1 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Feriado Local
            </button>
          </div>

          {/* Form to add custom local holiday */}
          {showCustomHolidayForm && (
            <form onSubmit={handleAddCustomHoliday} className={`p-3 rounded-2xl border ${cardBg} space-y-3`}>
              <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1">
                <Flag className="w-3.5 h-3.5 text-amber-500" />
                Novo Feriado Local / Municipal
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Data do Feriado *
                  </label>
                  <input
                    type="date"
                    value={customHolidayDate}
                    onChange={(e) => setCustomHolidayDate(e.target.value)}
                    required
                    className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold ${inputBg}`}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Nome do Feriado (opcional)
                  </label>
                  <input
                    type="text"
                    value={customHolidayName}
                    onChange={(e) => setCustomHolidayName(e.target.value)}
                    placeholder="ex: Aniversário da Cidade"
                    className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold ${inputBg}`}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCustomHolidayForm(false)}
                  className="px-3 py-1 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold text-xs rounded-xl shadow-2xs hover:bg-amber-400"
                >
                  Adicionar Feriado
                </button>
              </div>
            </form>
          )}

          {/* List of National & Custom Holidays */}
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {nationalHolidays.map((h) => {
              const worksOnHoliday = isProWorkingOnHoliday(h.date, holidayRules);

              const [y, m, d] = h.date.split('-');
              const dateFormatted = `${d}/${m}/${y}`;

              return (
                <div
                  key={h.date + h.name}
                  className={`p-3 rounded-xl border ${cardBg} flex items-center justify-between gap-3 shadow-2xs`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono font-bold bg-slate-100 dark:bg-slate-950 px-2 py-1 rounded-lg text-slate-700 dark:text-amber-400 border border-slate-200 dark:border-slate-800">
                      {dateFormatted}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {h.name}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {h.fixed ? 'Feriado Nacional Fixo' : 'Feriado Móvel'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleHolidayWorking(h.date, worksOnHoliday)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 border ${
                      worksOnHoliday
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                    }`}
                  >
                    {worksOnHoliday ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        Trabalha
                      </>
                    ) : (
                      <>
                        <CalendarOff className="w-3.5 h-3.5 text-rose-500" />
                        Folga (Não Trabalha)
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

