/**
 * Intelligent Product Name Formatter & Enricher.
 * 
 * Standardizes names to professional retail format:
 * [Product Type / Action] [Specific Subtype / Line] [Brand] [Variant / Fragrance / Flavor] [Size/Unit]
 * 
 * Examples:
 * - "Clear Shampoo" + "Ice Cool Menthol" + "400ml" -> "Shampoo Anticaspa Clear Men Ice Cool Menthol 400ml"
 * - "coca cola" + "lata" + "350ml" -> "Refrigerante Coca-Cola Original 350ml"
 * - "Principia Oleo" + "150ml" -> "Óleo de Limpeza Demaquilante Principia Skincare 150ml"
 */

function capitalizeWord(word: string, index: number, total: number): string {
  const lower = word.toLowerCase();
  const smallWords = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'com', 'sem', 'para', 'por', 'a', 'o', 'as', 'os']);
  
  if (index > 0 && index < total - 1 && smallWords.has(lower)) {
    return lower;
  }

  // Preserve uppercase for units or acronyms (e.g. "EAN", "GS1", "UV", "SPF", "FPS", "ML", "KG", "IPA")
  if (/^(fps|spf|uv|ipa|zero|pro|max|xl|xxl|hd|3d|ph|rgb)$/i.test(word)) {
    return word.toUpperCase();
  }

  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function toTitleCasePt(text: string): string {
  if (!text) return '';
  const words = text.trim().split(/\s+/);
  return words.map((w, i) => capitalizeWord(w, i, words.length)).join(' ');
}

interface NameEnrichmentParams {
  rawName?: string;
  brand?: string;
  genericName?: string;
  category?: string;
  size?: number;
  unit?: string;
  quantityStr?: string;
  description?: string;
  labels?: string;
}

/**
 * Builds a complete, rich, professional product title.
 */
export function buildEnrichedProductName(params: NameEnrichmentParams): string {
  let name = (params.rawName || '').trim();
  const generic = (params.genericName || '').trim();
  const brand = (params.brand || '').trim();
  const category = (params.category || '').trim();
  const description = (params.description || '').trim();

  // If completely empty, try fallback
  if (!name && generic) name = generic;
  if (!name && brand) name = `Produto ${brand}`;
  if (!name) return 'Produto Comercial';

  // Normalize lower for containment checks
  const nameLower = name.toLowerCase();

  // 1. Identify and enrich specific product keywords from genericName or description
  const keyModifiers: string[] = [];

  const candidatesToInspect = `${generic} ${description} ${params.labels || ''} ${category}`.toLowerCase();

  // Common high-value product attributes in beauty / personal care / supermarket
  const attributesMap: Array<{ regex: RegExp; label: string }> = [
    { regex: /\b(anticaspa|anti-dandruff)\b/i, label: 'Anticaspa' },
    { regex: /\b(ice cool menthol|menthol|menta)\b/i, label: 'Ice Cool Menthol' },
    { regex: /\b(controle de oleosidade|anti-oleosidade|oil control)\b/i, label: 'Controle de Oleosidade' },
    { regex: /\b(queda control|anti-queda|queda)\b/i, label: 'Queda Control' },
    { regex: /\b(limpeza profunda|deep clean)\b/i, label: 'Limpeza Profunda' },
    { regex: /\b(hidratant[ea]|hidratacao profunda)\b/i, label: 'Hidratante' },
    { regex: /\b(reparador de pontas|reparacao total)\b/i, label: 'Reparador de Pontas' },
    { regex: /\b(cleansing oil|oleo de limpeza|demaquilante)\b/i, label: 'Cleansing Oil Demaquilante' },
    { regex: /\b(efeito matte|matte|fosco)\b/i, label: 'Efeito Matte' },
    { regex: /\b(sem acucar|sem acucar|zero acucar|zero)\b/i, label: 'Zero Açúcar' },
    { regex: /\b(integral)\b/i, label: 'Integral' },
    { regex: /\b(desnatado)\b/i, label: 'Desnatado' },
    { regex: /\b(semidesnatado)\b/i, label: 'Semidesnatado' },
    { regex: /\b(puro malte)\b/i, label: 'Puro Malte' },
    { regex: /\b(long neck)\b/i, label: 'Long Neck' },
    { regex: /\b(lata|latao)\b/i, label: 'Lata' }
  ];

  for (const item of attributesMap) {
    if (item.regex.test(candidatesToInspect) && !nameLower.includes(item.label.toLowerCase())) {
      keyModifiers.push(item.label);
    }
  }

  // 2. Identify Brand inclusion
  let brandPrefix = '';
  if (brand && !nameLower.includes(brand.toLowerCase().split(' ')[0])) {
    // If brand is "Clear Men" and name has "Clear Shampoo", replace "Clear" with "Clear Men"
    const firstBrandWord = brand.split(' ')[0].toLowerCase();
    if (nameLower.includes(firstBrandWord)) {
      name = name.replace(new RegExp(firstBrandWord, 'i'), brand);
    } else {
      brandPrefix = brand;
    }
  }

  // 3. Reorder standard product naming: [Category Type] [Brand] [Modifiers]
  let combined = name;
  if (brandPrefix && !combined.toLowerCase().includes(brandPrefix.toLowerCase())) {
    combined = `${brandPrefix} ${combined}`;
  }

  if (keyModifiers.length > 0) {
    for (const mod of keyModifiers) {
      if (!combined.toLowerCase().includes(mod.toLowerCase())) {
        combined = `${combined} ${mod}`;
      }
    }
  }

  // 4. Attach volume/size (e.g. 400ml) if not already in the name
  let sizeStr = '';
  if (params.size && params.unit) {
    sizeStr = `${params.size}${params.unit}`;
  } else if (params.quantityStr) {
    const match = params.quantityStr.match(/(\d+(?:[.,]\d+)?)\s*(ml|l|g|kg|un)/i);
    if (match) {
      sizeStr = `${match[1]}${match[2].toLowerCase()}`;
    }
  }

  if (sizeStr) {
    const sizeWithoutUnit = sizeStr.replace(/[a-z]/gi, '');
    const hasSizeInName = new RegExp(`\\b${sizeWithoutUnit}\\s*(ml|l|g|kg|un)?\\b`, 'i').test(combined);
    if (!hasSizeInName) {
      combined = `${combined} ${sizeStr}`;
    }
  }

  // 5. Clean up redundant consecutive words
  const words = combined.split(/\s+/);
  const deduplicatedWords: string[] = [];
  const seenConsecutive = new Set<string>();

  for (const w of words) {
    const cleanWord = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanWord.length > 2 && seenConsecutive.has(cleanWord)) {
      continue;
    }
    seenConsecutive.add(cleanWord);
    deduplicatedWords.push(w);
  }

  const finalName = toTitleCasePt(deduplicatedWords.join(' '));
  return finalName.replace(/\s+/g, ' ').trim();
}
