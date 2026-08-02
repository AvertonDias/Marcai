/**
 * Formats a raw input string into a standard Brazilian phone number mask:
 * - (XX) XXXXX-XXXX for 11 digits (mobile)
 * - (XX) XXXX-XXXX for 10 digits (landline)
 * Automatically ignores leading country code (+55 or 55 when digits > 11).
 */
export function formatPhone(value: string): string {
  if (!value) return '';

  let str = value.trim();

  // If starts with +55 or + 55, strip the country code portion
  if (/^\+?\s*55/i.test(str) && str.replace(/\D/g, '').length > 11) {
    str = str.replace(/^\+?\s*55\s*/i, '');
  } else if (str.startsWith('+55')) {
    str = str.replace(/^\+55\s*/, '');
  } else if (str.startsWith('+')) {
    str = str.replace(/^\+\d{1,3}\s*/, '');
  }

  let digits = str.replace(/\D/g, '');

  // If autocomplete pasted 55 + 10 or 11 digits (length 12 or 13), strip the country code '55'
  if (digits.length >= 12 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }

  // Cap at 11 digits (Brazilian mobile max length)
  digits = digits.slice(0, 11);

  if (digits.length === 0) return '';
  if (digits.length <= 2) {
    return `(${digits}`;
  }
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function formatWhatsAppNumber(phone: string): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}
