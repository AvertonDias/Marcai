import { normalizeBarcode, validateBarcodeChecksum } from './barcode';

// Leitura estável do código de barras (pedido do dono, 02/01/2027):
// a câmera lia rápido demais e aceitava código incompleto. Agora:
// 1) espera ~800ms de foco após abrir/trocar de lente, sem aceitar leitura;
// 2) só aceita o mesmo código válido em leituras consecutivas;
// 3) EAN/UPC/GTIN precisa passar no dígito verificador (checksum);
// 4) leitura parcial/divergente é ignorada e reinicia a confirmação.

export const SCAN_FOCUS_MS = 800;
export const SCAN_REQUIRED_READS = 3;
export const SCAN_WINDOW_MS = 1500;
export const SCAN_MIN_SPAN_MS = 250;

export type ScanFeedStatus = 'focusing' | 'confirming' | 'accepted' | 'ignored';

export interface ScanFeedResult {
  status: ScanFeedStatus;
  code: string;
  reads: number;
  required: number;
}

/** Código aceitável: EAN/UPC/GTIN com checksum, ou outro formato com tamanho mínimo. */
export function isAcceptableScanCode(raw: string): string | null {
  const text = (raw || '').trim();
  if (!text) return null;
  const digits = normalizeBarcode(text);
  // Só dígitos (ou quase): trata como EAN/UPC/GTIN e exige checksum.
  if (digits.length >= 7 && digits.length === text.replace(/[\s-]/g, '').length) {
    if (![8, 12, 13, 14].includes(digits.length)) return null; // parcial/incompleto
    return validateBarcodeChecksum(digits) ? digits : null;
  }
  // Code-128/QR etc.: exige tamanho mínimo para não aceitar fragmento.
  return text.length >= 5 ? text : null;
}

export class ScanConfirmer {
  private focusUntil = 0;
  private candidate: string | null = null;
  private reads = 0;
  private firstSeenAt = 0;
  private lastSeenAt = 0;

  constructor(
    private focusMs = SCAN_FOCUS_MS,
    private requiredReads = SCAN_REQUIRED_READS,
    private windowMs = SCAN_WINDOW_MS,
    private minSpanMs = SCAN_MIN_SPAN_MS
  ) {}

  /** Reinicia ao abrir a câmera ou trocar de lente: novo período de foco. */
  reset(now: number) {
    this.focusUntil = now + this.focusMs;
    this.candidate = null;
    this.reads = 0;
    this.firstSeenAt = 0;
    this.lastSeenAt = 0;
  }

  isFocusing(now: number): boolean {
    return now < this.focusUntil;
  }

  feed(raw: string, now: number): ScanFeedResult {
    if (this.isFocusing(now)) {
      return { status: 'focusing', code: '', reads: 0, required: this.requiredReads };
    }
    const code = isAcceptableScanCode(raw);
    if (!code) {
      // Parcial ou checksum errado: ignora sem perder o candidato válido recente.
      return { status: 'ignored', code: '', reads: this.reads, required: this.requiredReads };
    }
    if (code !== this.candidate || now - this.lastSeenAt > this.windowMs) {
      this.candidate = code;
      this.reads = 1;
      this.firstSeenAt = now;
    } else {
      this.reads += 1;
    }
    this.lastSeenAt = now;
    if (this.reads >= this.requiredReads && now - this.firstSeenAt >= this.minSpanMs) {
      return { status: 'accepted', code, reads: this.reads, required: this.requiredReads };
    }
    return { status: 'confirming', code, reads: this.reads, required: this.requiredReads };
  }
}
