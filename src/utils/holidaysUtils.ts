import { TimeOffPeriod, CustomHoliday } from '../types';

export interface NationalHoliday {
  date: string; // YYYY-MM-DD or MM-DD
  name: string;
  reason?: string; // Motivo histórico, cultural ou justificativa do feriado
  fixed: boolean;
  type?: 'national' | 'municipal' | 'state' | 'custom';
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
 * Returns Brazilian national holidays for a given year (fixed + mobile) with detailed reasons
 */
export function getBrazilianHolidays(year: number): NationalHoliday[] {
  const fixedHolidays: NationalHoliday[] = [
    {
      date: `${year}-01-01`,
      name: 'Confraternização Universal (Ano Novo)',
      reason: 'Início do ano civil e celebração internacional da paz, fraternidade e união.',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-04-21`,
      name: 'Tiradentes',
      reason: 'Homenagem a Joaquim José da Silva Xavier (Tiradentes), mártir da Inconfidência Mineira e Patrono Cívico da Nação Brasileira.',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-05-01`,
      name: 'Dia Mundial do Trabalho',
      reason: 'Celebração internacional das conquistas sociais, direitos trabalhistas e dignidade dos trabalhadores.',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-09-07`,
      name: 'Independência do Brasil',
      reason: 'Comemoração do 7 de Setembro de 1822 (Grito do Ipiranga e proclamação da independência brasileira).',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-10-12`,
      name: 'Nossa Senhora Aparecida',
      reason: 'Homenagem solene à Padroeira do Brasil e tradicional comemoração do Dia das Crianças.',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-11-02`,
      name: 'Finados',
      reason: 'Dia de memória, respeito e oração em homenagem aos entes queridos falecidos.',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-11-15`,
      name: 'Proclamação da República',
      reason: 'Comemoração de 15 de Novembro de 1889, data da derrubada da monarquia e instauração da República Federativa no Brasil.',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-11-20`,
      name: 'Dia Nacional de Zumbi e da Consciência Negra',
      reason: 'Homenagem a Zumbi dos Palmares e valorização da luta, cultura e resistência do povo negro (Feriado Nacional - Lei nº 14.759/2023).',
      fixed: true,
      type: 'national'
    },
    {
      date: `${year}-12-25`,
      name: 'Natal',
      reason: 'Celebração cristã do nascimento de Jesus Cristo e confraternização familiar e comunitária.',
      fixed: true,
      type: 'national'
    },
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
    {
      date: formatDateISO(carnaval),
      name: 'Carnaval',
      reason: 'Tradicional manifestação festiva e cultural brasileira (frequentemente adotado como ponto facultativo prolongado).',
      fixed: false,
      type: 'national'
    },
    {
      date: formatDateISO(sextaSanta),
      name: 'Sexta-feira Santa (Paixão de Cristo)',
      reason: 'Tradição cristã que recorda a crucificação e o sacrifício de Jesus Cristo.',
      fixed: false,
      type: 'national'
    },
    {
      date: formatDateISO(corpusChristi),
      name: 'Corpus Christi',
      reason: 'Celebração litúrgica católica do sacramento da Eucaristia.',
      fixed: false,
      type: 'national'
    },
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
 * Returns comprehensive holiday info (national or custom) including name and reason/motif.
 */
export function getHolidayInfo(
  dateStr: string,
  customHolidays?: CustomHoliday[]
): { name: string; reason?: string; isCustom: boolean; fixed: boolean } | null {
  if (!dateStr) return null;

  // 1. Check custom / municipal holidays first
  if (customHolidays && customHolidays.length > 0) {
    const custom = customHolidays.find((c) => c.date === dateStr);
    if (custom) {
      return {
        name: custom.name,
        reason: custom.reason || 'Feriado Municipal ou Comemoração Local cadastrada no estabelecimento.',
        isCustom: true,
        fixed: true
      };
    }
  }

  // 2. Check national holidays
  const national = checkIsNationalHoliday(dateStr);
  if (national) {
    return {
      name: national.name,
      reason: national.reason,
      isCustom: false,
      fixed: national.fixed
    };
  }

  return null;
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
