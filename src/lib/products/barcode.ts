import { BarcodeType } from './types';

/**
 * Remove any non-numeric characters and whitespace from the barcode string.
 */
export function normalizeBarcode(value: string): string {
  if (!value) return '';
  return value.replace(/\D/g, '').trim();
}

/**
 * Identifies the barcode standard based on digit length and structure.
 */
export function identifyBarcodeType(barcode: string): BarcodeType {
  const clean = normalizeBarcode(barcode);
  switch (clean.length) {
    case 8:
      return 'EAN8';
    case 12:
      return 'UPC';
    case 13:
      return 'EAN13';
    case 14:
      return 'GTIN14';
    default:
      return 'UNKNOWN';
  }
}

/**
 * Calculates standard GS1 Modulo 10 Check Digit for a string of digits (without the check digit).
 * E.g., for 12 digits of an EAN-13, calculates the 13th digit.
 */
export function calculateGS1CheckDigit(digitsWithoutChecksum: string): number | null {
  const clean = normalizeBarcode(digitsWithoutChecksum);
  if (!clean || clean.length < 7 || clean.length > 13) return null;

  const digits = clean.split('').map(Number);
  // GS1 Modulo 10: Starting from the rightmost digit, alternate weights of 3 and 1
  const sum = digits
    .reverse()
    .reduce((acc, digit, idx) => acc + digit * (idx % 2 === 0 ? 3 : 1), 0);

  return (10 - (sum % 10)) % 10;
}

/**
 * Validates the GS1 Modulo 10 Checksum for EAN/UPC/GTIN barcodes.
 */
export function validateBarcodeChecksum(barcode: string): boolean {
  const clean = normalizeBarcode(barcode);
  if (![8, 12, 13, 14].includes(clean.length)) {
    return false;
  }

  const digits = clean.split('').map(Number);
  const checkDigit = digits.pop();
  if (checkDigit === undefined) return false;

  // Modulo 10 algorithm: reverse digits and alternate multiplying by 3 and 1
  const sum = digits
    .reverse()
    .reduce((acc, digit, idx) => acc + digit * (idx % 2 === 0 ? 3 : 1), 0);

  const calculatedCheck = (10 - (sum % 10)) % 10;
  return calculatedCheck === checkDigit;
}

/**
 * Full barcode validator: length check + GS1 checksum validation.
 */
export function isValidBarcode(barcode: string): boolean {
  const clean = normalizeBarcode(barcode);
  if (!clean || clean.length < 8 || clean.length > 14) {
    return false;
  }
  return validateBarcodeChecksum(clean);
}

/**
 * Generates mathematically valid equivalent GTIN representations:
 * - UPC-A (12 digits) -> EAN-13 (13 digits with leading '0' if checksum holds)
 * - EAN-13 starting with '0' -> UPC-A (12 digits if valid)
 * - GTIN-13 -> GTIN-14 (14 digits with leading '0')
 * Strictly validates every representation using GS1 Modulo 10 before adding.
 */
export function getValidGTINRepresentations(rawBarcode: string): string[] {
  const clean = normalizeBarcode(rawBarcode);
  if (!clean) return [];

  const results = new Set<string>();
  results.add(clean);

  // If already a valid UPC-A (12 digits), the standard EAN-13 equivalent is '0' + clean
  if (clean.length === 12 && validateBarcodeChecksum(clean)) {
    const ean13 = '0' + clean;
    if (validateBarcodeChecksum(ean13)) {
      results.add(ean13);
    }
  }

  // If 13 digits starting with '0' (EAN-13 wrapping a UPC-A), extract the 12-digit UPC-A
  if (clean.length === 13 && clean.startsWith('0')) {
    const upcA = clean.slice(1);
    if (validateBarcodeChecksum(upcA)) {
      results.add(upcA);
    }
  }

  // If 13 digits (valid EAN-13), GTIN-14 package equivalent is '0' + clean
  if (clean.length === 13 && validateBarcodeChecksum(clean)) {
    const gtin14 = '0' + clean;
    if (validateBarcodeChecksum(gtin14)) {
      results.add(gtin14);
    }
  }

  // If 14 digits starting with '0' (GTIN-14), base EAN-13 is clean.slice(1)
  if (clean.length === 14 && clean.startsWith('0')) {
    const ean13 = clean.slice(1);
    if (validateBarcodeChecksum(ean13)) {
      results.add(ean13);
    }
  }

  return Array.from(results);
}

