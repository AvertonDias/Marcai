import { Appointment, Service } from '../types';
import { appointmentFreesSlot } from './appointmentStatus';

export function parseTimeMin(timeStr: string): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatMinToTime(min: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, min));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface AppointmentDynamicInfo {
  appointmentId: string;
  scheduledStartMin: number;
  scheduledEndMin: number;
  expectedDuration: number;
  marginBefore: number;
  marginAfter: number;
  totalOccupancyMinutes: number;
  actualStartMin?: number;
  actualEndMin?: number;
  estimatedStartMin: number;
  estimatedEndMin: number;
  status: Appointment['status'];
  isDelayed: boolean;
  delayMinutes: number;
  isEarlyFinish: boolean;
  earlyMinutes: number;
  operationalOccupancyEndMin: number; // includes after-margin
}

/**
 * Calculates operational duration including safety margins.
 */
export function getAppointmentOperationalDuration(apt: Appointment, service?: Service): {
  duration: number;
  marginBefore: number;
  marginAfter: number;
  total: number;
} {
  const duration = Number(apt.durationMinutes) || (service ? service.durationMinutes : 30);
  const marginBefore = Number(apt.marginBeforeMinutes) || 0;
  const marginAfter = Number(apt.marginAfterMinutes) || 0;
  return {
    duration,
    marginBefore,
    marginAfter,
    total: duration + marginBefore + marginAfter,
  };
}

/**
 * Recalculates the dynamic schedule and predictions for a professional on a given date.
 */
export function calculateProfessionalDynamicSchedule(
  proId: string,
  dateStr: string,
  appointments: Appointment[],
  services: Service[]
): AppointmentDynamicInfo[] {
  const proApts = appointments
    .filter((apt) => apt.professionalId === proId && apt.date === dateStr && !appointmentFreesSlot(apt.status))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

  let runningExpectedEndMin = -1;
  const results: AppointmentDynamicInfo[] = [];

  for (const apt of proApts) {
    const service = services.find((s) => s.id === apt.serviceId);
    const { duration, marginBefore, marginAfter, total } = getAppointmentOperationalDuration(apt, service);
    const scheduledStartMin = parseTimeMin(apt.time);
    const scheduledEndMin = scheduledStartMin + duration;

    let actualStartMin = apt.actualStart ? parseTimeMin(apt.actualStart) : undefined;
    let actualEndMin = apt.actualEnd ? parseTimeMin(apt.actualEnd) : undefined;

    // Determine estimated start time
    let estimatedStartMin = scheduledStartMin;
    if (runningExpectedEndMin > scheduledStartMin && apt.status !== 'in_progress' && !apt.actualStart) {
      estimatedStartMin = runningExpectedEndMin;
    } else if (actualStartMin !== undefined) {
      estimatedStartMin = actualStartMin;
    }

    if (apt.status === 'in_progress' && actualStartMin === undefined) {
      actualStartMin = scheduledStartMin;
      estimatedStartMin = scheduledStartMin;
    }

    // Determine estimated end time
    let estimatedEndMin = estimatedStartMin + duration;
    if (actualEndMin !== undefined) {
      estimatedEndMin = actualEndMin;
    }

    const operationalOccupancyEndMin = estimatedEndMin + marginAfter;

    const delayMinutes = Math.max(0, estimatedStartMin - scheduledStartMin);
    const isDelayed = delayMinutes > 5;

    const earlyMinutes = actualEndMin !== undefined ? Math.max(0, scheduledEndMin - actualEndMin) : 0;
    const isEarlyFinish = earlyMinutes > 5;

    results.push({
      appointmentId: apt.id,
      scheduledStartMin,
      scheduledEndMin,
      expectedDuration: duration,
      marginBefore,
      marginAfter,
      totalOccupancyMinutes: total,
      actualStartMin,
      actualEndMin,
      estimatedStartMin,
      estimatedEndMin,
      status: apt.status,
      isDelayed,
      delayMinutes,
      isEarlyFinish,
      earlyMinutes,
      operationalOccupancyEndMin,
    });

    runningExpectedEndMin = operationalOccupancyEndMin;
  }

  return results;
}
