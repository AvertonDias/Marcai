import QRCode from 'qrcode';
import { checkIsTimeOff, checkIsNationalHoliday, isProWorkingOnHoliday, getHolidayInfo } from './holidaysUtils';
import {
  SalonConfig,
  Professional,
  Service,
  Product,
  Appointment,
  FinancialRecord,
  Client,
  StockTransaction,
  Promotion,
  NotificationItem,
  NotificationSettings
} from '../types';
import { DEFAULT_NOTIFICATION_SETTINGS } from './notificationService';
import { isOccupyingStatus } from './slotLock';
import {
  INITIAL_SALON_CONFIG,
  INITIAL_PROFESSIONALS,
  INITIAL_SERVICES,
  INITIAL_PRODUCTS,
  INITIAL_APPOINTMENTS,
  INITIAL_FINANCIAL_RECORDS,
  INITIAL_CLIENTS,
  INITIAL_STOCK_TRANSACTIONS,
  INITIAL_PROMOTIONS,
  TODAY_STR
} from '../data/mockData';

export { TODAY_STR };

const KEYS = {
  SALON_CONFIG: 'beauty_salon_config_v1',
  PROFESSIONALS: 'beauty_salon_professionals_v1',
  SERVICES: 'beauty_salon_services_v1',
  PRODUCTS: 'beauty_salon_products_v1',
  APPOINTMENTS: 'beauty_salon_appointments_v1',
  FINANCIAL: 'beauty_salon_financial_v1',
  CLIENTS: 'beauty_salon_clients_v1',
  STOCK_TX: 'beauty_salon_stock_tx_v1',
  PROMOTIONS: 'beauty_salon_promotions_v1',
  NOTIFICATIONS: 'beauty_salon_notifications_v1',
  NOTIFICATION_SETTINGS: 'beauty_salon_notif_settings_v1'
};

export const EMPTY_SALON_CONFIG: SalonConfig = {
  name: '',
  slogan: '',
  phone: '',
  whatsapp: '',
  address: '',
  pixKey: '',
  logoUrl: '',
  primaryColor: '#f59e0b',
  primaryColorHover: '#d97706',
  secondaryColor: '#1f2937',
  allowMultiPro: true,
  allowProInvites: true
};

export function getSalonIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  let sId = searchParams.get('salon') || searchParams.get('salonId');
  if (!sId && window.location.hash.includes('?')) {
    const hashQuery = window.location.hash.split('?')[1];
    const hashParams = new URLSearchParams(hashQuery);
    sId = hashParams.get('salon') || hashParams.get('salonId');
  }
  return sId;
}

export function loadStorageData(salonId: string = 'default') {
  const isDemo = !salonId || salonId === 'default' || salonId === 'demo';

  const get = <T>(baseKey: string, fallback: T): T => {
    try {
      const fullKey = `${baseKey}_${salonId}`;
      const item = localStorage.getItem(fullKey);
      if (item) {
        const parsed = JSON.parse(item);
        if (parsed !== null && parsed !== undefined) {
          if (baseKey === KEYS.SALON_CONFIG) {
            if (typeof parsed === 'object' && Object.keys(parsed).length > 0 && parsed.name) {
              return parsed;
            }
          } else {
            return parsed;
          }
        }
      }

      // Fallback check legacy key ONLY for demo/default
      if (isDemo) {
        const legacy = localStorage.getItem(baseKey);
        if (legacy) {
          const parsedLegacy = JSON.parse(legacy);
          if (parsedLegacy !== null && parsedLegacy !== undefined) {
            return parsedLegacy;
          }
        }
      }
      return fallback;
    } catch {
      return fallback;
    }
  };

  return {
    config: get<SalonConfig>(KEYS.SALON_CONFIG, isDemo ? INITIAL_SALON_CONFIG : EMPTY_SALON_CONFIG),
    professionals: get<Professional[]>(KEYS.PROFESSIONALS, isDemo ? INITIAL_PROFESSIONALS : []),
    services: get<Service[]>(KEYS.SERVICES, isDemo ? INITIAL_SERVICES : []),
    products: get<Product[]>(KEYS.PRODUCTS, isDemo ? INITIAL_PRODUCTS : []),
    appointments: get<Appointment[]>(KEYS.APPOINTMENTS, isDemo ? INITIAL_APPOINTMENTS : []),
    financial: get<FinancialRecord[]>(KEYS.FINANCIAL, isDemo ? INITIAL_FINANCIAL_RECORDS : []),
    clients: get<Client[]>(KEYS.CLIENTS, isDemo ? INITIAL_CLIENTS : []),
    stockTransactions: get<StockTransaction[]>(KEYS.STOCK_TX, isDemo ? INITIAL_STOCK_TRANSACTIONS : []),
    promotions: get<Promotion[]>(KEYS.PROMOTIONS, isDemo ? INITIAL_PROMOTIONS : []),
    notifications: get<NotificationItem[]>(KEYS.NOTIFICATIONS, []),
    notificationSettings: get<NotificationSettings>(KEYS.NOTIFICATION_SETTINGS, DEFAULT_NOTIFICATION_SETTINGS)
  };
}

export function saveStorageData(baseKey: string, value: any, salonId: string = 'default') {
  try {
    const fullKey = `${baseKey}_${salonId}`;
    localStorage.setItem(fullKey, JSON.stringify(value));
    
    // Dispatch custom API request event to be captured by ApiStatusIndicator
    if (typeof window !== 'undefined') {
      const cleanKey = baseKey.replace('beauty_salon_', '').replace('_v1', '');
      window.dispatchEvent(new CustomEvent('marcat-api-request', {
        detail: { action: `SAVE /${cleanKey}`, status: 200 }
      }));
    }
  } catch (e) {
    console.error('Error saving to localStorage:', e);
  }
}

export function resetToDemoData() {
  localStorage.clear();
  window.location.reload();
}

/**
 * Generates available time slots for a professional on a given date and service duration.
 */
/**
 * Determines whether a professional works on a specific date, factoring in:
 * 1. Specific date overrides (highest priority: specific day off or specific working day)
 * 2. Time-off / vacation periods
 * 3. Holiday rules
 * 4. Regular weekday schedule (workingDays & dailySchedules)
 */
export function getProDateStatus(
  dateStr: string,
  professional: Professional
): {
  isWorking: boolean;
  type: 'override_work' | 'override_off' | 'timeoff' | 'holiday_off' | 'holiday_work' | 'regular_work' | 'regular_off';
  label: string;
  workStart?: string;
  workEnd?: string;
  hasBreak?: boolean;
  breakStart?: string;
  breakEnd?: string;
  note?: string;
} {
  if (!dateStr || !professional || !professional.active) {
    return { isWorking: false, type: 'regular_off', label: 'Inativo / Indisponível' };
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) {
    return { isWorking: false, type: 'regular_off', label: 'Data inválida' };
  }

  const dateObj = new Date(year, month - 1, day);
  const dayOfWeek = dateObj.getDay();

  // 1. Highest Priority: Specific Date Override (Monthly Calendar Flexible Schedule)
  const dateOverride = professional.dateOverrides?.[dateStr];
  if (dateOverride) {
    if (!dateOverride.isWorkingDay) {
      return {
        isWorking: false,
        type: 'override_off',
        label: dateOverride.note || 'Folga pontual / Fechado',
        note: dateOverride.note
      };
    }

    const customSchedule = professional.dailySchedules?.[dayOfWeek];
    const workStart = dateOverride.workStart || customSchedule?.workStart || professional.workStart || '08:00';
    const workEnd = dateOverride.workEnd || customSchedule?.workEnd || professional.workEnd || '18:00';
    const hasBreak = dateOverride.hasBreak !== undefined ? dateOverride.hasBreak : (customSchedule ? (customSchedule.hasBreak ?? true) : Boolean(professional.breakStart));
    const breakStart = hasBreak ? (dateOverride.breakStart || customSchedule?.breakStart || professional.breakStart || '') : '';
    const breakEnd = hasBreak ? (dateOverride.breakEnd || customSchedule?.breakEnd || professional.breakEnd || '') : '';

    return {
      isWorking: true,
      type: 'override_work',
      label: dateOverride.note ? `Horário Especial: ${workStart} - ${workEnd} (${dateOverride.note})` : `Horário Especial: ${workStart} - ${workEnd}`,
      workStart,
      workEnd,
      hasBreak,
      breakStart,
      breakEnd,
      note: dateOverride.note
    };
  }

  // 2. Time-off / Vacation check
  const timeOffStatus = checkIsTimeOff(dateStr, professional.timeOffPeriods);
  if (timeOffStatus.isTimeOff) {
    return {
      isWorking: false,
      type: 'timeoff',
      label: timeOffStatus.period?.reason || 'Férias / Folga prolongada',
      note: timeOffStatus.period?.reason
    };
  }

  // 3. Holiday rules check (national or custom holidays)
  const holiday = getHolidayInfo(dateStr, professional.customHolidays);
  if (holiday) {
    const worksOnHoliday = isProWorkingOnHoliday(dateStr, professional.holidayRules);
    if (!worksOnHoliday) {
      return {
        isWorking: false,
        type: 'holiday_off',
        label: `Feriado: ${holiday.name}${holiday.reason ? ` - ${holiday.reason}` : ' (Fechado)'}`,
        note: holiday.name
      };
    }
  }

  // 4. Regular weekday schedule check
  const worksOnWeekday = (professional.workingDays || []).includes(dayOfWeek);
  if (!worksOnWeekday) {
    return {
      isWorking: false,
      type: 'regular_off',
      label: 'Folga semanal regular'
    };
  }

  const customSchedule = professional.dailySchedules?.[dayOfWeek];
  const workStart = customSchedule?.workStart || professional.workStart || '08:00';
  const workEnd = customSchedule?.workEnd || professional.workEnd || '18:00';
  const hasBreak = customSchedule ? (customSchedule.hasBreak ?? true) : Boolean(professional.breakStart);
  const breakStart = hasBreak ? (customSchedule?.breakStart || professional.breakStart || '') : '';
  const breakEnd = hasBreak ? (customSchedule?.breakEnd || professional.breakEnd || '') : '';

  return {
    isWorking: true,
    type: holiday ? 'holiday_work' : 'regular_work',
    label: holiday ? `Feriado ${holiday.name} (Atendimento: ${workStart} - ${workEnd})` : `Atendimento normal: ${workStart} - ${workEnd}`,
    workStart,
    workEnd,
    hasBreak,
    breakStart,
    breakEnd
  };
}

export function generateAvailableTimeSlots(
  dateStr: string, // YYYY-MM-DD
  professional: Professional,
  serviceDurationMin: number,
  existingAppointments: Appointment[]
): string[] {
  if (!dateStr || !professional || !professional.active) return [];

  // Determine working status for this exact date
  const status = getProDateStatus(dateStr, professional);
  if (!status.isWorking || !status.workStart || !status.workEnd) {
    return [];
  }

  // Real-time current date calculations
  const now = new Date();
  const realYear = now.getFullYear();
  const realMonth = now.getMonth() + 1;
  const realDay = now.getDate();
  const realTodayStr = `${realYear}-${String(realMonth).padStart(2, '0')}-${String(realDay).padStart(2, '0')}`;

  // If selected date is in the past (before today), return no available slots
  if (dateStr < realTodayStr) {
    return [];
  }

  const isToday = dateStr === realTodayStr;
  const currentTotalMins = isToday ? now.getHours() * 60 + now.getMinutes() : -1;

  const parseTimeMin = (timeStr: string) => {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const formatMinToTime = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const workStartMin = parseTimeMin(status.workStart);
  const workEndMin = parseTimeMin(status.workEnd);
  const breakStartMin = status.hasBreak && status.breakStart ? parseTimeMin(status.breakStart) : null;
  const breakEndMin = status.hasBreak && status.breakEnd ? parseTimeMin(status.breakEnd) : null;

  // Duration must be at least 15 min
  const effectiveServiceDuration = Math.max(15, serviceDurationMin || 30);

  // Filter existing active appointments for this pro on this date
  // Só status que ocupam bloqueiam horário: cancelled/rejected/
  // completed/no_show liberam (mesma regra da trava no Firestore).
  const proAppointments = existingAppointments.filter(
    (apt) =>
      apt.professionalId === professional.id &&
      apt.date === dateStr &&
      isOccupyingStatus(apt.status)
  );

  const availableSlots: string[] = [];
  const slotInterval = 30; // 30 min intervals

  for (let current = workStartMin; current + effectiveServiceDuration <= workEndMin; current += slotInterval) {
    const slotEnd = current + effectiveServiceDuration;

    // If dateStr is today, check if slot start time has already passed
    if (isToday && current <= currentTotalMins) {
      continue;
    }

    // Check lunch / break overlap
    if (breakStartMin !== null && breakEndMin !== null && breakEndMin > breakStartMin) {
      if (current < breakEndMin && slotEnd > breakStartMin) {
        continue;
      }
    }

    // Check overlap with existing appointments including safety margins
    let hasConflict = false;
    for (const apt of proAppointments) {
      const aptStart = parseTimeMin(apt.time);
      const aptDuration = Math.max(15, Number(apt.durationMinutes) || 30);
      const marginBefore = Number(apt.marginBeforeMinutes) || 0;
      const marginAfter = Number(apt.marginAfterMinutes) || 0;
      const blockStart = aptStart - marginBefore;
      const blockEnd = aptStart + aptDuration + marginAfter;

      // Overlap condition: slot starts before blockEnd AND slot ends after blockStart
      if (current < blockEnd && slotEnd > blockStart) {
        hasConflict = true;
        break;
      }
    }

    if (!hasConflict) {
      availableSlots.push(formatMinToTime(current));
    }
  }

  return availableSlots;
}

/**
 * Generates a QR Code as Data URL
 */
export async function generateQrCodeDataUrl(url: string): Promise<string> {
  try {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: {
        dark: '#1e293b',
        light: '#ffffff'
      }
    });
    return dataUrl;
  } catch (err) {
    console.error('Failed to generate QR Code:', err);
    return '';
  }
}

/**
 * Format Currency in Brazilian Reais (BRL - R$)
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(Number.isFinite(amount) ? amount : 0);
}

/**
 * Format Date to Brazilian Format (DD/MM/YYYY)
 */
export function formatDateBR(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Format Date to Brazilian Long Format with Weekday (e.g., "Segunda-feira, 15 de Ago")
 */
export function formatDateLongBR(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  } catch {
    return formatDateBR(dateStr);
  }
}

/**
 * Format phone number for WhatsApp with country code 55
 */
export function formatWhatsAppNumber(phone: string): string {
  if (!phone) return '';
  const clean = phone.replace(/\D/g, '');
  if (!clean) return '';
  if (clean.startsWith('55') && clean.length >= 12) {
    return clean;
  }
  return '55' + clean;
}

/**
 * Convert time string "HH:MM" to total minutes from midnight for accurate chronological sorting
 */
export function timeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
}


