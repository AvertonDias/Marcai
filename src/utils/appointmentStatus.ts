import { AppointmentStatus } from '../types';

/**
 * Regras de transição de status do agendamento (item 4: confirmação e
 * recusa completas do pedido pendente).
 *
 * - Pedido público nasce 'pending'; o dono confirma ('confirmed') ou
 *   recusa ('rejected') uma única vez.
 * - 'rejected' é diferente de 'cancelled': recusa é a resposta a um
 *   pedido que nunca foi confirmado; cancelamento encerra um horário
 *   que já estava marcado.
 * - Status finalizados (concluído, cancelado, recusado, não
 *   compareceu) não mudam mais de status: nem confirmar/recusar de
 *   novo, nem "desfazer" pela agenda.
 * - Editar campos sem mudar o status continua permitido.
 *
 * As mesmas travas existem em firestore.rules
 * (isValidAppointmentTransition), para valer também entre aparelhos.
 */

export const TERMINAL_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'completed',
  'cancelled',
  'rejected',
  'no_show'
];

export function isTerminalAppointmentStatus(status: string): boolean {
  return (TERMINAL_APPOINTMENT_STATUSES as string[]).includes(status);
}

/** Status que NÃO ocupam o horário (liberam a vaga na página pública). */
export function appointmentFreesSlot(status: string): boolean {
  return status === 'cancelled' || status === 'rejected' || status === 'no_show';
}

/** Confirmar: só pedido aguardando ou horário marcado ainda não confirmado. */
export function canConfirmAppointment(status: string): boolean {
  return status === 'pending' || status === 'scheduled';
}

/** Recusar: só pedido público ainda aguardando decisão do dono. */
export function canRejectAppointment(status: string): boolean {
  return status === 'pending';
}

export function canTransitionAppointmentStatus(
  from: string,
  to: string
): boolean {
  if (from === to) return true;
  if (isTerminalAppointmentStatus(from)) return false;
  if (to === 'confirmed') return canConfirmAppointment(from);
  if (to === 'rejected') return canRejectAppointment(from);
  // 'pending' é só o nascimento do pedido; ninguém volta para ele.
  if (to === 'pending') return false;
  return true;
}

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: 'Aguardando confirmação',
  scheduled: 'Agendado',
  confirmed: 'Confirmado',
  in_progress: 'Em Atendimento',
  completed: 'Concluído',
  cancelled: 'Cancelado',
  rejected: 'Recusado',
  no_show: 'Não Compareceu'
};
