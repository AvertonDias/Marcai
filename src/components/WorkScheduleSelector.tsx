import React, { useState } from 'react';
import {
  Clock,
  Coffee,
  Calendar,
  SlidersHorizontal,
  Check,
  Palmtree,
  Flag,
  Plus,
  Trash2,
  CalendarOff,
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Info,
  X,
  Repeat
} from 'lucide-react';
import { WEEKDAYS } from '../utils/constants';
import { DailySchedule, TimeOffPeriod, DateScheduleOverride, CustomHoliday } from '../types';
import { getBrazilianHolidays, isProWorkingOnHoliday, getHolidayInfo, NationalHoliday } from '../utils/holidaysUtils';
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
  dateOverrides?: Record<string, DateScheduleOverride>;
  onChangeDateOverrides?: (overrides: Record<string, DateScheduleOverride>) => void;
  timeOffPeriods?: TimeOffPeriod[];
  onChangeTimeOffPeriods?: (periods: TimeOffPeriod[]) => void;
  holidayRules?: Record<string, boolean>; // key: YYYY-MM-DD => boolean (true = trabalha, false = folga)
  onChangeHolidayRules?: (rules: Record<string, boolean>) => void;
  customHolidays?: CustomHoliday[];
  onChangeCustomHolidays?: (holidays: CustomHoliday[]) => void;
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
  dateOverrides = {},
  onChangeDateOverrides,
  timeOffPeriods = [],
  onChangeTimeOffPeriods,
  holidayRules = {},
  onChangeHolidayRules,
  customHolidays,
  onChangeCustomHolidays,
  dark = false
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'weekly' | 'monthly' | 'timeoff' | 'holidays'>('weekly');
  const [localCustomHolidays, setLocalCustomHolidays] = useState<CustomHoliday[]>([]);
  const effectiveCustomHolidays = customHolidays !== undefined ? customHolidays : localCustomHolidays;

  const updateCustomHolidaysList = (newList: CustomHoliday[]) => {
    if (onChangeCustomHolidays) {
      onChangeCustomHolidays(newList);
    }
    setLocalCustomHolidays(newList);
  };

  const [isCustomMode, setIsCustomMode] = useState<boolean>(() => {
    return Object.keys(dailySchedules).length > 0;
  });

  // Monthly Calendar Navigation & Editor State
  const todayDateObj = new Date();
  const [viewYear, setViewYear] = useState<number>(todayDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(todayDateObj.getMonth()); // 0-11

  // Day override modal state
  const [selectedDateForOverride, setSelectedDateForOverride] = useState<string | null>(null);
  const [editOverrideType, setEditOverrideType] = useState<'normal' | 'work' | 'off'>('off');
  const [editWorkStart, setEditWorkStart] = useState<string>('09:00');
  const [editWorkEnd, setEditWorkEnd] = useState<string>('18:00');
  const [editHasBreak, setEditHasBreak] = useState<boolean>(true);
  const [editBreakStart, setEditBreakStart] = useState<string>('12:00');
  const [editBreakEnd, setEditBreakEnd] = useState<string>('13:00');
  const [editNote, setEditNote] = useState<string>('');

  // State for adding new time-off period
  const [newTimeOffStart, setNewTimeOffStart] = useState('');
  const [newTimeOffEnd, setNewTimeOffEnd] = useState('');
  const [newTimeOffReason, setNewTimeOffReason] = useState('Férias');
  const [showTimeOffForm, setShowTimeOffForm] = useState(false);

  // State for custom holiday (now with reason / motivo)
  const [customHolidayDate, setCustomHolidayDate] = useState('');
  const [customHolidayName, setCustomHolidayName] = useState('');
  const [customHolidayReason, setCustomHolidayReason] = useState('');
  const [showCustomHolidayForm, setShowCustomHolidayForm] = useState(false);

  const currentYear = new Date().getFullYear();
  const nationalHolidays: NationalHoliday[] = [
    ...getBrazilianHolidays(currentYear),
    ...getBrazilianHolidays(currentYear + 1)
  ].filter(h => h.date >= TODAY_STR);

  // Month navigation helpers
  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const handleTodayMonth = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  // Day click handler to open override modal
  const handleOpenDayModal = (dateStr: string) => {
    const override = dateOverrides[dateStr];
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();
    const customWeekday = dailySchedules[dayOfWeek];
    const baseStart = customWeekday?.workStart || workStart || '09:00';
    const baseEnd = customWeekday?.workEnd || workEnd || '18:00';
    const baseHasBreak = customWeekday ? (customWeekday.hasBreak ?? true) : hasBreak;
    const baseBreakStart = customWeekday?.breakStart || breakStart || '12:00';
    const baseBreakEnd = customWeekday?.breakEnd || breakEnd || '13:00';

    setSelectedDateForOverride(dateStr);

    if (override) {
      setEditOverrideType(override.isWorkingDay ? 'work' : 'off');
      setEditWorkStart(override.workStart || baseStart);
      setEditWorkEnd(override.workEnd || baseEnd);
      setEditHasBreak(override.hasBreak !== undefined ? override.hasBreak : baseHasBreak);
      setEditBreakStart(override.breakStart || baseBreakStart);
      setEditBreakEnd(override.breakEnd || baseBreakEnd);
      setEditNote(override.note || '');
    } else {
      const worksNormally = workingDays.includes(dayOfWeek);
      const holidayInfo = getHolidayInfo(dateStr, effectiveCustomHolidays);
      if (holidayInfo) {
        setEditOverrideType('off');
        setEditNote(`Feriado: ${holidayInfo.name}`);
      } else {
        // If normally works, default modal suggestion is Folga/Fechado; if normally off, default is Trabalhar
        setEditOverrideType(worksNormally ? 'off' : 'work');
        setEditNote('');
      }
      setEditWorkStart(baseStart);
      setEditWorkEnd(baseEnd);
      setEditHasBreak(baseHasBreak);
      setEditBreakStart(baseBreakStart);
      setEditBreakEnd(baseBreakEnd);
    }
  };

  const handleSaveDayOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDateForOverride || !onChangeDateOverrides) return;

    const updated = { ...dateOverrides };

    if (editOverrideType === 'normal') {
      delete updated[selectedDateForOverride];
    } else if (editOverrideType === 'off') {
      updated[selectedDateForOverride] = {
        date: selectedDateForOverride,
        isWorkingDay: false,
        note: editNote.trim() || 'Folga pontual'
      };
    } else if (editOverrideType === 'work') {
      updated[selectedDateForOverride] = {
        date: selectedDateForOverride,
        isWorkingDay: true,
        workStart: editWorkStart,
        workEnd: editWorkEnd,
        hasBreak: editHasBreak,
        breakStart: editHasBreak ? editBreakStart : undefined,
        breakEnd: editHasBreak ? editBreakEnd : undefined,
        note: editNote.trim()
      };
    }

    onChangeDateOverrides(updated);
    setSelectedDateForOverride(null);
  };

  const handleRemoveOverride = (dateStr: string) => {
    if (!onChangeDateOverrides) return;
    const updated = { ...dateOverrides };
    delete updated[dateStr];
    onChangeDateOverrides(updated);
  };

  // Shortcut: Apply bi-weekly alternation (e.g. Wednesday on / Wednesday off)
  const handleApplyBiweeklyAlternate = () => {
    if (!selectedDateForOverride || !onChangeDateOverrides) return;

    const [y, m, d] = selectedDateForOverride.split('-').map(Number);
    const targetDate = new Date(y, m - 1, d);
    const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const updated = { ...dateOverrides };
    // Find all matching weekdays in the month
    for (let day = 1; day <= daysInCurrentMonth; day++) {
      const checkDate = new Date(viewYear, viewMonth, day);
      if (checkDate.getDay() === targetDate.getDay()) {
        const checkDateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const diffWeeks = Math.round(Math.abs(day - d) / 7);

        if (diffWeeks % 2 === 0) {
          // Same shift as selected
          if (editOverrideType === 'off') {
            updated[checkDateStr] = {
              date: checkDateStr,
              isWorkingDay: false,
              note: editNote.trim() || 'Folga alternada (quinzenal)'
            };
          } else if (editOverrideType === 'work') {
            updated[checkDateStr] = {
              date: checkDateStr,
              isWorkingDay: true,
              workStart: editWorkStart,
              workEnd: editWorkEnd,
              hasBreak: editHasBreak,
              breakStart: editHasBreak ? editBreakStart : undefined,
              breakEnd: editHasBreak ? editBreakEnd : undefined,
              note: editNote.trim() || 'Plantão alternado (quinzenal)'
            };
          }
        }
      }
    }

    onChangeDateOverrides(updated);
    setSelectedDateForOverride(null);
  };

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
    if (!customHolidayDate || !customHolidayName.trim()) return;

    const newHol: CustomHoliday = {
      id: 'custom-hol-' + Date.now(),
      date: customHolidayDate,
      name: customHolidayName.trim(),
      reason: customHolidayReason.trim() || 'Feriado Municipal / Comemoração Local'
    };

    updateCustomHolidaysList([...effectiveCustomHolidays, newHol]);

    if (onChangeHolidayRules) {
      // By default set custom holiday as day off (false)
      onChangeHolidayRules({
        ...holidayRules,
        [customHolidayDate]: false
      });
    }
    setCustomHolidayDate('');
    setCustomHolidayName('');
    setCustomHolidayReason('');
    setShowCustomHolidayForm(false);
  };

  const handleRemoveCustomHoliday = (id: string, date: string) => {
    updateCustomHolidaysList(effectiveCustomHolidays.filter((h) => h.id !== id));
    if (onChangeHolidayRules) {
      const updated = { ...holidayRules };
      delete updated[date];
      onChangeHolidayRules(updated);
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
          onClick={() => setActiveSubTab('monthly')}
          className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'monthly'
              ? 'bg-amber-500 text-slate-950 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5" />
          Escala no Mês
          {Object.keys(dateOverrides).length > 0 && (
            <span className="ml-1 bg-slate-900 dark:bg-slate-950 text-amber-400 text-[10px] px-1.5 py-0.2 rounded-full font-black">
              {Object.keys(dateOverrides).length}
            </span>
          )}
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

      {/* SUB-TAB: ESCALA MENSAL & EXCEÇÕES FLEXÍVEIS */}
      {activeSubTab === 'monthly' && (
        <div className="space-y-4">
          {/* Month Header Navigation & Info */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/50 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-amber-500" />
                <h4 className={`text-xs font-bold ${labelColor}`}>
                  Calendário Mensal de Escalas & Exceções
                </h4>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Clique em qualquer data para definir folga pontual ou horário de atendimento diferenciado.
              </p>
            </div>

            {/* Month Navigator Controls */}
            <div className="flex items-center gap-1.5 self-end sm:self-auto">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                title="Mês Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 px-2 min-w-[130px] text-center">
                {monthNames[viewMonth]} {viewYear}
              </span>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                title="Próximo Mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleTodayMonth}
                className="text-[10px] font-bold px-2 py-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors ml-1"
              >
                Hoje
              </button>
            </div>
          </div>

          {/* Quick Context Banner */}
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-200">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Como funciona a escala flexível:</span> Se a sua barbearia abre em semanas alternadas (ex.: funciona na primeira quarta-feira do mês e folga na seguinte), basta clicar no dia desejado para marcar como <strong>Folga</strong> ou configurar um <strong>Horário Especial</strong>. Nos demais dias, a escala semanal base continua valendo automaticamente.
            </div>
          </div>

          {/* Monthly Calendar Grid */}
          <div className={`p-3 rounded-2xl border ${cardBg} space-y-2`}>
            {/* Weekdays Header */}
            <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-slate-400 uppercase tracking-wider pb-1 border-b border-slate-100 dark:border-slate-800">
              {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((dayName, idx) => (
                <div key={dayName} className={idx === 0 || idx === 6 ? 'text-slate-400/80' : ''}>
                  {dayName}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {(() => {
                const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay();
                const totalDaysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
                const cells = [];

                // Blank prefix tiles
                for (let i = 0; i < firstDayWeekday; i++) {
                  cells.push(
                    <div
                      key={`empty-${i}`}
                      className="min-h-[72px] rounded-xl bg-slate-100/30 dark:bg-slate-950/20 border border-dashed border-slate-200/40 dark:border-slate-800/40 opacity-40 pointer-events-none"
                    />
                  );
                }

                // Days of current month
                for (let dayNum = 1; dayNum <= totalDaysInMonth; dayNum++) {
                  const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const dayOfWeek = new Date(viewYear, viewMonth, dayNum).getDay();
                  const isToday = dateStr === TODAY_STR;
                  const override = dateOverrides[dateStr];
                  const worksNormally = workingDays.includes(dayOfWeek);
                  const customWeekday = dailySchedules[dayOfWeek];
                  const baseStart = customWeekday?.workStart || workStart || '09:00';
                  const baseEnd = customWeekday?.workEnd || workEnd || '18:00';

                  const holidayInfo = getHolidayInfo(dateStr, effectiveCustomHolidays);
                  const worksOnHoliday = holidayInfo ? isProWorkingOnHoliday(dateStr, holidayRules) : false;

                  let cellBg = 'bg-slate-50/70 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800';
                  let statusBadge = null;

                  if (override) {
                    if (override.isWorkingDay) {
                      cellBg = 'bg-amber-500/10 border-amber-500/40 dark:border-amber-500/50 hover:border-amber-500';
                      statusBadge = (
                        <div className="mt-1">
                          <span className="block text-[9px] font-black text-amber-700 dark:text-amber-300 leading-tight">
                            ⚡ {override.workStart || '09:00'}-{override.workEnd || '18:00'}
                          </span>
                          {override.note ? (
                            <span className="block text-[8px] text-amber-600/90 dark:text-amber-400 truncate max-w-[70px]">
                              {override.note}
                            </span>
                          ) : holidayInfo ? (
                            <span className="block text-[8px] text-amber-600/90 dark:text-amber-400 truncate max-w-[70px]">
                              🎉 {holidayInfo.name}
                            </span>
                          ) : null}
                        </div>
                      );
                    } else {
                      cellBg = 'bg-rose-500/10 border-rose-500/30 dark:border-rose-500/40 hover:border-rose-500';
                      statusBadge = (
                        <div className="mt-1">
                          <span className="inline-block text-[9px] font-bold text-rose-700 dark:text-rose-400 bg-rose-500/15 px-1 rounded-sm">
                            🚫 Folga
                          </span>
                          {override.note ? (
                            <span className="block text-[8px] text-rose-500 truncate max-w-[70px]">
                              {override.note}
                            </span>
                          ) : holidayInfo ? (
                            <span className="block text-[8px] text-rose-500 truncate max-w-[70px]">
                              🎉 {holidayInfo.name}
                            </span>
                          ) : null}
                        </div>
                      );
                    }
                  } else if (holidayInfo && !worksOnHoliday) {
                    cellBg = 'bg-amber-500/10 border-amber-500/30 dark:border-amber-500/40 hover:border-amber-500';
                    statusBadge = (
                      <div className="mt-1">
                        <span className="inline-block text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/20 px-1 py-0.5 rounded-sm">
                          🎉 Feriado
                        </span>
                        <span
                          className="block text-[8px] text-amber-700 dark:text-amber-300 font-semibold truncate max-w-[70px]"
                          title={`${holidayInfo.name}${holidayInfo.reason ? ` - ${holidayInfo.reason}` : ''}`}
                        >
                          {holidayInfo.name}
                        </span>
                      </div>
                    );
                  } else if (worksNormally) {
                    statusBadge = (
                      <div className="mt-1">
                        <span className="block text-[8px] text-slate-500 dark:text-slate-400">
                          {baseStart}-{baseEnd}
                        </span>
                        {holidayInfo && (
                          <span className="block text-[8px] text-emerald-600 dark:text-emerald-400 font-semibold truncate max-w-[70px]">
                            🎉 Feriado (Abre)
                          </span>
                        )}
                      </div>
                    );
                  } else {
                    cellBg = 'bg-slate-100/40 dark:bg-slate-950/40 border-slate-200/40 dark:border-slate-900 opacity-75';
                    statusBadge = (
                      <div className="mt-1">
                        <span className="block text-[8px] text-slate-400 italic">
                          Folga semanal
                        </span>
                        {holidayInfo && (
                          <span className="block text-[8px] text-amber-600 dark:text-amber-400 truncate max-w-[70px]">
                            🎉 {holidayInfo.name}
                          </span>
                        )}
                      </div>
                    );
                  }

                  cells.push(
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => handleOpenDayModal(dateStr)}
                      className={`min-h-[72px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all hover:scale-[1.02] hover:shadow-xs relative ${cellBg} ${
                        isToday ? 'ring-2 ring-amber-500/80 ring-offset-1 dark:ring-offset-slate-900' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-[11px] font-black ${isToday ? 'text-amber-500' : 'text-slate-800 dark:text-slate-200'}`}>
                          {dayNum}
                        </span>
                        {override && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              override.isWorkingDay ? 'bg-amber-500' : 'bg-rose-500'
                            }`}
                            title={override.isWorkingDay ? 'Horário especial' : 'Folga pontual'}
                          />
                        )}
                      </div>

                      <div className="w-full text-center">
                        {statusBadge}
                      </div>

                      <div className="w-full text-right">
                        <span className="text-[8px] text-slate-400 hover:text-amber-500 transition-colors">
                          Ajustar
                        </span>
                      </div>
                    </button>
                  );
                }

                return cells;
              })()}
            </div>
          </div>

          {/* Active Month Overrides Summary Table / List */}
          {(() => {
            const currentMonthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
            const allOverrides = Object.values(dateOverrides) as DateScheduleOverride[];
            const monthOverrides = allOverrides.filter(
              (o) => o.date.startsWith(currentMonthPrefix)
            ).sort((a, b) => a.date.localeCompare(b.date));

            return (
              <div className={`p-3 rounded-2xl border ${cardBg} space-y-2`}>
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    Exceções Cadastradas em {monthNames[viewMonth]} ({monthOverrides.length})
                  </h5>
                  {monthOverrides.length > 0 && (
                    <span className="text-[10px] text-slate-400">
                      Substitui a regra padrão da semana
                    </span>
                  )}
                </div>

                {monthOverrides.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic py-2 text-center">
                    Nenhuma exceção cadastrada para {monthNames[viewMonth]}. A barbearia segue a escala padrão semanal em todos os dias.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {monthOverrides.map((ov) => {
                      const [y, m, d] = ov.date.split('-');
                      const dayOfWeek = new Date(Number(y), Number(m) - 1, Number(d)).getDay();
                      const weekdayName = WEEKDAYS.find((w) => w.id === dayOfWeek)?.name || '';

                      return (
                        <div
                          key={ov.date}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 shadow-2xs ${
                            ov.isWorkingDay
                              ? 'bg-amber-500/5 border-amber-500/30 text-amber-900 dark:text-amber-200'
                              : 'bg-rose-500/5 border-rose-500/30 text-rose-900 dark:text-rose-200'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black font-mono">
                                {d}/{m} ({weekdayName})
                              </span>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.2 rounded-sm ${
                                  ov.isWorkingDay
                                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                    : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {ov.isWorkingDay ? 'Horário Especial' : 'Folga Pontual'}
                              </span>
                            </div>
                            <p className="text-[10px] mt-0.5 text-slate-600 dark:text-slate-300">
                              {ov.isWorkingDay
                                ? `Atendimento: ${ov.workStart || '09:00'} às ${ov.workEnd || '18:00'}${ov.hasBreak ? ` (Almoço: ${ov.breakStart}-${ov.breakEnd})` : ''}`
                                : 'Fechado para clientes nesta data'}
                            </p>
                            {ov.note && (
                              <p className="text-[9px] text-slate-400 italic mt-0.5">
                                Obs: {ov.note}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenDayModal(ov.date)}
                              className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                              title="Editar"
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveOverride(ov.date)}
                              className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-500 transition-colors"
                              title="Remover exceção"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* DAY OVERRIDE MODAL DIALOG */}
          {selectedDateForOverride && (() => {
            const [y, m, d] = selectedDateForOverride.split('-');
            const dayOfWeek = new Date(Number(y), Number(m) - 1, Number(d)).getDay();
            const weekdayName = WEEKDAYS.find((w) => w.id === dayOfWeek)?.name || '';

            return (
              <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
                <div className={`w-full max-w-md rounded-3xl border ${cardBg} p-5 space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto`}>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <CalendarDays className="w-4 h-4 text-amber-500" />
                        Ajustar {weekdayName}, {d}/{m}/{y}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Defina a regra de disponibilidade específica para este dia.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedDateForOverride(null)}
                      className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {(() => {
                    const holidayInfo = getHolidayInfo(selectedDateForOverride, effectiveCustomHolidays);
                    if (!holidayInfo) return null;
                    return (
                      <div className="p-3 rounded-2xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-1">
                        <div className="flex items-center gap-2">
                          <Flag className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="font-bold text-xs">
                            {holidayInfo.isCustom ? 'Feriado Municipal / Local' : 'Feriado Nacional'}: {holidayInfo.name}
                          </span>
                        </div>
                        {holidayInfo.reason && (
                          <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-snug">
                            <strong>Motivo do Feriado:</strong> {holidayInfo.reason}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <form onSubmit={handleSaveDayOverride} className="space-y-4">
                    {/* Mode Choice */}
                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Como o profissional atuará nesta data?
                      </label>

                      <div className="grid grid-cols-1 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditOverrideType('normal')}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                            editOverrideType === 'normal'
                              ? 'border-amber-500 bg-amber-500/10 text-slate-900 dark:text-white shadow-2xs'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div>
                            <span className="text-xs font-bold block">⚙️ Manter Padrão da Semana</span>
                            <span className="text-[10px] text-slate-400">
                              Remove qualquer exceção e segue a escala semanal regular.
                            </span>
                          </div>
                          {editOverrideType === 'normal' && <Check className="w-4 h-4 text-amber-500" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditOverrideType('off')}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                            editOverrideType === 'off'
                              ? 'border-rose-500 bg-rose-500/10 text-slate-900 dark:text-white shadow-2xs'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div>
                            <span className="text-xs font-bold block text-rose-600 dark:text-rose-400">
                              🚫 Folga / Não Funciona Nesta Data
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Bloqueia agendamentos especificamente neste dia (mesmo que normalmente abra).
                            </span>
                          </div>
                          {editOverrideType === 'off' && <Check className="w-4 h-4 text-rose-500" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditOverrideType('work')}
                          className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                            editOverrideType === 'work'
                              ? 'border-amber-500 bg-amber-500/10 text-slate-900 dark:text-white shadow-2xs'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100/50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div>
                            <span className="text-xs font-bold block text-amber-600 dark:text-amber-400">
                              ⚡ Horário Especial / Diferenciado
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Define horários de atendimento exclusivos para este dia.
                            </span>
                          </div>
                          {editOverrideType === 'work' && <Check className="w-4 h-4 text-amber-500" />}
                        </button>
                      </div>
                    </div>

                    {/* Hours configuration if 'work' */}
                    {editOverrideType === 'work' && (
                      <div className="space-y-3 p-3 rounded-2xl bg-slate-100/60 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                              Início do Atendimento
                            </label>
                            <input
                              type="time"
                              value={editWorkStart}
                              onClick={handleTimePickerClick}
                              onChange={(e) => setEditWorkStart(e.target.value)}
                              className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                              Término do Atendimento
                            </label>
                            <input
                              type="time"
                              value={editWorkEnd}
                              onClick={handleTimePickerClick}
                              onChange={(e) => setEditWorkEnd(e.target.value)}
                              className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                            />
                          </div>
                        </div>

                        {/* Break toggle */}
                        <div className="pt-1">
                          <label className="flex items-center gap-2 cursor-pointer mb-2">
                            <input
                              type="checkbox"
                              checked={editHasBreak}
                              onChange={(e) => setEditHasBreak(e.target.checked)}
                              className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                            />
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                              <Coffee className="w-3.5 h-3.5 text-amber-500" />
                              Intervalo de Almoço / Pausa
                            </span>
                          </label>

                          {editHasBreak && (
                            <div className="grid grid-cols-2 gap-2 pl-5">
                              <div>
                                <span className="block text-[10px] text-slate-400 mb-0.5">Almoço Início</span>
                                <input
                                  type="time"
                                  value={editBreakStart}
                                  onClick={handleTimePickerClick}
                                  onChange={(e) => setEditBreakStart(e.target.value)}
                                  className={`w-full border rounded-lg px-2 py-1 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                                />
                              </div>

                              <div>
                                <span className="block text-[10px] text-slate-400 mb-0.5">Almoço Término</span>
                                <input
                                  type="time"
                                  value={editBreakEnd}
                                  onClick={handleTimePickerClick}
                                  onChange={(e) => setEditBreakEnd(e.target.value)}
                                  className={`w-full border rounded-lg px-2 py-1 text-xs font-bold focus:outline-none cursor-pointer ${inputBg}`}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Note Field */}
                    {editOverrideType !== 'normal' && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                          Motivo / Anotação (opcional)
                        </label>
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Ex: Plantão 1ª semana, Quarta alternada, Curso presencial..."
                          className={`w-full border rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none ${inputBg}`}
                        />
                      </div>
                    )}

                    {/* Alternating Weeks Shortcut */}
                    {editOverrideType !== 'normal' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={handleApplyBiweeklyAlternate}
                          className="w-full py-1.5 px-3 bg-slate-200/60 dark:bg-slate-800 hover:bg-amber-500/20 text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-300 font-bold text-[11px] rounded-xl flex items-center justify-center gap-1.5 transition-colors border border-slate-300/40 dark:border-slate-700"
                        >
                          <Repeat className="w-3.5 h-3.5 text-amber-500" />
                          Repetir quinzenalmente (semana sim / semana não neste mês)
                        </button>
                      </div>
                    )}

                    {/* Dialog Buttons */}
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setSelectedDateForOverride(null)}
                        className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white"
                      >
                        Cancelar
                      </button>

                      <button
                        type="submit"
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Salvar Regra da Data
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            );
          })()}
        </div>
      )}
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
                    Nome do Feriado *
                  </label>
                  <input
                    type="text"
                    value={customHolidayName}
                    onChange={(e) => setCustomHolidayName(e.target.value)}
                    required
                    placeholder="ex: Aniversário da Cidade, Padroeira"
                    className={`w-full border rounded-xl px-2.5 py-1.5 text-xs font-bold ${inputBg}`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Motivo / Justificativa do Feriado (opcional)
                  </label>
                  <input
                    type="text"
                    value={customHolidayReason}
                    onChange={(e) => setCustomHolidayReason(e.target.value)}
                    placeholder="ex: Decreto municipal nº 456, padroeira do município"
                    className={`w-full border rounded-xl px-2.5 py-1.5 text-xs ${inputBg}`}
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
          {(() => {
            // Build full list of holidays: custom holidays + national holidays
            const customHolidaysFormatted: NationalHoliday[] = effectiveCustomHolidays.map((c) => ({
              date: c.date,
              name: c.name,
              reason: c.reason,
              fixed: false,
              type: 'custom'
            }));

            // Merge and sort
            const mergedHolidays = [...customHolidaysFormatted, ...nationalHolidays].sort((a, b) =>
              a.date.localeCompare(b.date)
            );

            return (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {mergedHolidays.map((h) => {
                  const worksOnHoliday = isProWorkingOnHoliday(h.date, holidayRules);

                  const [y, m, d] = h.date.split('-');
                  const dateFormatted = `${d}/${m}/${y}`;
                  const isCustom = h.type === 'custom';
                  const customObj = isCustom ? effectiveCustomHolidays.find((c) => c.date === h.date && c.name === h.name) : null;

                  return (
                    <div
                      key={h.date + h.name}
                      className={`p-3 rounded-xl border ${cardBg} flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="text-xs font-mono font-bold bg-slate-100 dark:bg-slate-950 px-2 py-1 rounded-lg text-slate-700 dark:text-amber-400 border border-slate-200 dark:border-slate-800 shrink-0 mt-0.5">
                          {dateFormatted}
                        </span>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                              {isCustom ? '📍 Feriado Local:' : '🇧🇷 Feriado Nacional:'}
                            </p>
                            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                              {h.name}
                            </span>
                          </div>

                          {/* Motivo do Feriado */}
                          {h.reason ? (
                            <div className="flex items-start gap-1.5 text-[11px] text-amber-900 dark:text-amber-200 bg-amber-500/10 dark:bg-amber-500/15 px-2 py-1.5 rounded-lg border border-amber-500/20 max-w-lg">
                              <Info className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <span className="leading-snug">
                                <strong>Motivo:</strong> {h.reason}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400">
                              {isCustom ? 'Feriado local da cidade' : 'Feriado oficial do calendário brasileiro'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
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

                        {customObj && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomHoliday(customObj.id, h.date)}
                            className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors rounded-lg hover:bg-rose-500/10"
                            title="Remover feriado local"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};

