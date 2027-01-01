// Trava de horário (item 5): impede dois pedidos para o mesmo
// profissional + data com sobreposição de duração.
//
// Desenho: um documento de trava por profissional+data em
// salons/{salonId}/slot_locks/{professionalId}__{date}, com a lista
// `entries` dos intervalos ocupados:
//   { appointmentId, time, durationMinutes,
//     marginBeforeMinutes, marginAfterMinutes }
// Sem nome, telefone ou serviço do cliente — só horário/duração, que
// já são públicos no busySlots da página do salão.
//
// Criar/alterar agendamento é uma TRANSAÇÃO que lê a trava, confere
// sobreposição com as outras entradas e grava agendamento + trava
// juntos. Dois pedidos ao mesmo tempo serializam na trava: o segundo
// relê, vê o horário ocupado e recebe SlotTakenError ("horário
// acabou de ser reservado"). Vale para visitante (pending) e para o
// dono criando manual/reagendando/confirmando.
//
// Por que não um documento por célula de horário: serviço longo
// viraria dezenas de documentos e estouraria o limite de 20 chamadas
// getAfter() por lote nas regras do Firestore. Aqui são 2 documentos
// por reserva, com sobreposição exata (duração + margens).
//
// As regras impedem o visitante de apagar/alterar entrada alheia,
// criar pedido sem entrada na trava ou entrada sem pedido pending
// correspondente (getAfter dos dois lados). Cliente adulterado ainda
// consegue anexar entrada sobreposta à mão — as regras não iteram
// listas — mas aí confirmar qualquer um dos duplicados recusa na
// transação até o dono recusar/cancelar um deles.
//
// Status que ocupam: pending, scheduled, confirmed, in_progress.
// Cancelar, recusar (rejected), concluir (completed) ou no_show
// libera: salvar nesses status remove a entrada na mesma transação.
import type { Appointment, AppointmentStatus } from '../types';

export const OCCUPYING_STATUSES: readonly AppointmentStatus[] = [
  'pending',
  'scheduled',
  'confirmed',
  'in_progress'
];

export function isOccupyingStatus(status: string | undefined): boolean {
  return OCCUPYING_STATUSES.includes(status as AppointmentStatus);
}

/** Erro de corrida: outra pessoa reservou o horário antes. */
export class SlotTakenError extends Error {
  readonly code = 'slot-taken';
  constructor(message = 'Esse horário acabou de ser reservado. Escolha outro horário.') {
    super(message);
    this.name = 'SlotTakenError';
  }
}

export function isSlotTakenError(err: unknown): err is SlotTakenError {
  return (
    err instanceof SlotTakenError ||
    (typeof err === 'object' &&
      err !== null &&
      (err as { code?: unknown }).code === 'slot-taken')
  );
}

export function parseTimeToMinutes(time: string | undefined): number {
  if (!time) return 0;
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

type IntervalInput = Pick<
  Appointment,
  'time' | 'durationMinutes' | 'marginBeforeMinutes' | 'marginAfterMinutes'
>;

/**
 * Intervalo bloqueado, em minutos do dia, incluindo margens de
 * segurança. Duração inválida cai para 30 min (padrão do app).
 */
export function blockInterval(input: IntervalInput): { startMin: number; endMin: number } {
  const start = parseTimeToMinutes(input.time);
  const duration = Math.max(5, Number(input.durationMinutes) || 30);
  const marginBefore = Math.max(0, Number(input.marginBeforeMinutes) || 0);
  const marginAfter = Math.max(0, Number(input.marginAfterMinutes) || 0);
  return {
    startMin: Math.max(0, start - marginBefore),
    endMin: Math.min(24 * 60, start + duration + marginAfter)
  };
}

export interface SlotLockEntry {
  appointmentId: string;
  time: string; // HH:mm
  durationMinutes: number;
  marginBeforeMinutes: number;
  marginAfterMinutes: number;
}

export interface SlotLockDoc {
  professionalId: string;
  date: string; // YYYY-MM-DD
  entries: SlotLockEntry[];
}

export function slotLockDocId(professionalId: string, date: string): string {
  return `${professionalId}__${date}`;
}

/** Entrada de trava do agendamento; null se o status libera o horário. */
export function slotLockEntryFor(
  apt: Pick<Appointment, 'id' | 'status'> & IntervalInput
): SlotLockEntry | null {
  if (!isOccupyingStatus(apt.status)) return null;
  return {
    appointmentId: apt.id,
    time: apt.time,
    durationMinutes: Math.max(5, Number(apt.durationMinutes) || 30),
    marginBeforeMinutes: Math.max(0, Number(apt.marginBeforeMinutes) || 0),
    marginAfterMinutes: Math.max(0, Number(apt.marginAfterMinutes) || 0)
  };
}

export function entriesOverlap(a: IntervalInput, b: IntervalInput): boolean {
  const ia = blockInterval(a);
  const ib = blockInterval(b);
  return ia.startMin < ib.endMin && ib.startMin < ia.endMin;
}

/** Primeira entrada de OUTRO agendamento que sobrepõe o candidato. */
export function findSlotConflict(
  entries: SlotLockEntry[],
  candidate: SlotLockEntry
): SlotLockEntry | undefined {
  return entries.find(
    (entry) =>
      entry.appointmentId !== candidate.appointmentId && entriesOverlap(entry, candidate)
  );
}

export function withoutAppointmentEntry(
  entries: SlotLockEntry[],
  appointmentId: string
): SlotLockEntry[] {
  return entries.filter((entry) => entry.appointmentId !== appointmentId);
}

/** Sobreposição local entre dois agendamentos (mesmo profissional/data). */
export function appointmentsOverlap(
  a: Pick<Appointment, 'professionalId' | 'date' | 'status'> & IntervalInput,
  b: Pick<Appointment, 'professionalId' | 'date' | 'status'> & IntervalInput
): boolean {
  if (!isOccupyingStatus(a.status) || !isOccupyingStatus(b.status)) return false;
  if (a.professionalId !== b.professionalId || a.date !== b.date) return false;
  return entriesOverlap(a, b);
}
