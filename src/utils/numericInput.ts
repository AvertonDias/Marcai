// Máscara de banco: só dígitos, centavos entrando pela direita.
// "123" -> 1,23 | "12345" -> 123,45 | "" -> vazio
export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
}

export function centsToMoneyText(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  const reais = Math.floor(safe / 100);
  const centavos = String(safe % 100).padStart(2, '0');
  return `${reais.toLocaleString('pt-BR')},${centavos}`;
}

export function moneyTextFromDigits(text: string): string {
  const digits = digitsOnly(text);
  if (!digits) return '';
  return centsToMoneyText(parseInt(digits, 10));
}

export function moneyValueFromDigits(text: string): number | '' {
  const digits = digitsOnly(text);
  if (!digits) return '';
  return parseInt(digits, 10) / 100;
}

export function moneyTextFromValue(value: number | ''): string {
  if (value === '' || !Number.isFinite(value)) return '';
  return centsToMoneyText(Math.round(value * 100));
}

export function integerTextFromDigits(text: string): string {
  return digitsOnly(text);
}

export function integerValueFromDigits(text: string): number | '' {
  const digits = digitsOnly(text);
  if (!digits) return '';
  return parseInt(digits, 10);
}
