import { TimeOffPeriod } from '../types';

export interface NationalHoliday {
  date: string; // YYYY-MM-DD or MM-DD
  name: string;
  fixed: boolean;
}

/**
 * Calculates Easter Sunday for a given year using Meeus/Jones/Butcher algorithm
 */
export function getEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns Brazilian national holidays for a given year (fixed + mobile)
 */
export function getBrazilianHolidays(year: number): NationalHoliday[] {
  const fixedHolidays: NationalHoliday[] = [
    { date: `${year}-01-01`, name: 'Confraternização Universal (Ano Novo)', fixed: true },
    { date: `${year}-04-21`, name: 'Tiradentes', fixed: true },
    { date: `${year}-05-01`, name: 'Dia Mundial do Trabalho', fixed: true },
    { date: `${year}-09-07`, name: 'Independência do Brasil', fixed: true },
    { date: `${year}-10-12`, name: 'Nossa Senhora Aparecida', fixed: true },
    { date: `${year}-11-02`, name: 'Finados', fixed: true },
    { date: `${year}-11-15`, name: 'Proclamação da República', fixed: true },
    { date: `${year}-11-20`, name: 'Dia Nacional de Zumbi e da Consciência Negra', fixed: true },
    { date: `${year}-12-25`, name: 'Natal', fixed: true },
  ];

  // Mobile holidays derived from Easter
  const easter = getEasterDate(year);

  const carnaval = new Date(easter);
  carnaval.setDate(easter.getDate() - 47);

  const sextaSanta = new Date(easter);
  sextaSanta.setDate(easter.getDate() - 2);

  const corpusChristi = new Date(easter);
  corpusChristi.setDate(easter.getDate() + 60);

  const mobileHolidays: NationalHoliday[] = [
    { date: formatDateISO(carnaval), name: 'Carnaval', fixed: false },
    { date: formatDateISO(sextaSanta), name: 'Sexta-feira Santa (Paixão de Cristo)', fixed: false },
    { date: formatDateISO(corpusChristi), name: 'Corpus Christi', fixed: false },
  ];

  const all = [...fixedHolidays, ...mobileHolidays];
  all.sort((a, b) => a.date.localeCompare(b.date));
  return all;
}

/**
 * Checks if a given date string (YYYY-MM-DD) is a national holiday in Brazil
 */
export function checkIsNationalHoliday(dateStr: string): NationalHoliday | null {
  if (!dateStr || dateStr.length < 10) return null;
  const [yearStr] = dateStr.split('-');
  const year = parseInt(yearStr, 10);
  if (!year) return null;

  const holidays = getBrazilianHolidays(year);
  return holidays.find((h) => h.date === dateStr) || null;
}

/**
 * Checks if a date falls inside any professional time-off date range (vacation/folga)
 */
export function checkIsTimeOff(
  dateStr: string,
  timeOffPeriods?: TimeOffPeriod[]
): { isTimeOff: boolean; period?: TimeOffPeriod } {
  if (!dateStr || !timeOffPeriods || timeOffPeriods.length === 0) {
    return { isTimeOff: false };
  }

  const period = timeOffPeriods.find((p) => {
    if (!p.startDate) return false;
    const end = p.endDate || p.startDate;
    return dateStr >= p.startDate && dateStr <= end;
  });

  return {
    isTimeOff: Boolean(period),
    period
  };
}

/**
 * Determines if professional works on a specific holiday date.
 * If holidayRules[dateStr] is defined, it uses that boolean.
 * Otherwise, default is false (does NOT work on national holidays).
 */
export function isProWorkingOnHoliday(
  dateStr: string,
  holidayRules?: Record<string, boolean>
): boolean {
  if (!holidayRules) return false;
  
  // Check exact date YYYY-MM-DD
  if (typeof holidayRules[dateStr] === 'boolean') {
    return holidayRules[dateStr];
  }

  // Check MM-DD format
  const mmdd = dateStr.slice(5);
  if (typeof holidayRules[mmdd] === 'boolean') {
    return holidayRules[mmdd];
  }

  // Default: not working on national holiday unless explicitly enabled
  return false;
}
