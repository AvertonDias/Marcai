// Regras puras da página pública de agendamento (sem dado real):
// validação dos dados do cliente, horário no passado e elegibilidade
// de cupom. Ficam fora do componente para poder testar com salão
// fictício em tests/security-local.test.ts.
import type { Promotion, Service } from '../types';

/** Data local de hoje em YYYY-MM-DD (recalculada a cada chamada). */
export function todayStr(now: Date = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Soma dias a uma data YYYY-MM-DD sem cair em fuso UTC. */
export function addDaysStr(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(year, (month || 1) - 1, day || 1);
  d.setDate(d.getDate() + days);
  return todayStr(d);
}

/** O horário escolhido já passou (ex.: página aberta há horas)? */
export function isPastSlot(dateStr: string, timeStr: string, now: Date = new Date()): boolean {
  if (!dateStr || !timeStr) return true;
  const today = todayStr(now);
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0) <= now.getHours() * 60 + now.getMinutes();
}

export interface BookingClientErrors {
  name?: string;
  phone?: string;
  email?: string;
}

/**
 * Valida nome/telefone/e-mail do pedido público. Telefone brasileiro
 * com DDD: 10 dígitos (fixo) ou 11 (celular começando com 9).
 */
export function validateBookingClient(
  name: string,
  phone: string,
  email?: string
): BookingClientErrors {
  const errors: BookingClientErrors = {};
  const cleanName = (name || '').trim();
  if (cleanName.length < 2 || !/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(cleanName)) {
    errors.name = 'Informe seu nome para o salão saber quem é.';
  }

  let digits = (phone || '').replace(/\D/g, '');
  if (digits.length >= 12 && digits.startsWith('55')) digits = digits.slice(2);
  if (digits.length !== 10 && digits.length !== 11) {
    errors.phone = 'Informe o telefone com DDD, ex.: (11) 99999-8888.';
  } else if (digits[0] === '0') {
    errors.phone = 'Confira o DDD do telefone, ex.: (11) 99999-8888.';
  } else if (digits.length === 11 && digits[2] !== '9') {
    errors.phone = 'Celular com DDD tem 9 depois do DDD, ex.: (11) 99999-8888.';
  }

  const cleanEmail = (email || '').trim();
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    errors.email = 'Confira o e-mail ou deixe o campo vazio.';
  }
  return errors;
}

/**
 * Por que o cupom não vale para este serviço hoje (null = vale).
 * Usado ao aplicar e de novo ao trocar de serviço/enviar, para o
 * desconto não sobreviver a uma troca que o torna inválido.
 */
export function couponProblem(
  promo: Promotion,
  service: Service | null | undefined,
  today: string = todayStr()
): string | null {
  if (!promo.active) return 'Cupom inválido ou expirado.';
  if (promo.validUntil && promo.validUntil.slice(0, 10) < today) {
    return 'Este cupom já expirou.';
  }
  if (
    promo.maxUsages !== undefined &&
    promo.usageCount !== undefined &&
    promo.usageCount >= promo.maxUsages
  ) {
    return 'Este cupom atingiu o limite de usos.';
  }
  if (!service) return 'Escolha o serviço antes de aplicar o cupom.';
  if (promo.minSpend && service.price < promo.minSpend) {
    return 'Este cupom exige um valor mínimo de agendamento maior que o deste serviço.';
  }
  if (
    promo.applicableServiceIds &&
    promo.applicableServiceIds.length > 0 &&
    !promo.applicableServiceIds.includes(service.id)
  ) {
    return 'Este cupom não é aplicável ao serviço selecionado.';
  }
  return null;
}
