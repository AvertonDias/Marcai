import { ProductCatalogDocument } from '../types';
import { identifyBarcodeType, normalizeBarcode } from '../barcode';
import { buildEnrichedProductName } from '../nameEnricher';

function getWebLookupUrl(): string {
  if (typeof window !== 'undefined') {
    return '/api/products/web-lookup';
  }
  return 'http://127.0.0.1:3000/api/products/web-lookup';
}

/**
 * Calls server-side web lookup API (/api/products/web-lookup)
 * to search for Brazilian barcodes in real-time e-commerce and web indices.
 */
export async function lookupServerWebSearch(barcode: string): Promise<ProductCatalogDocument | null> {
  const cleanBarcode = normalizeBarcode(barcode);
  if (!cleanBarcode) return null;

  try {
    const url = getWebLookupUrl();
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ barcode: cleanBarcode })
    });

    if (!response.ok) return null;

    const data = await response.json();
    if (!data || !data.found || !data.product || !data.product.name) {
      return null;
    }

    const p = data.product;
    const enrichedName = buildEnrichedProductName({
      rawName: p.name,
      brand: p.brand,
      category: p.category,
      size: p.size,
      unit: p.unit,
      description: p.description
    });

    const now = new Date().toISOString();
    return {
      barcode: cleanBarcode,
      gtin: cleanBarcode,
      barcodeType: identifyBarcodeType(cleanBarcode),
      name: enrichedName,
      brand: p.brand ? String(p.brand).trim() : '',
      category: p.category ? String(p.category).trim() : 'Geral',
      description: p.description ? String(p.description).trim() : '',
      size: typeof p.size === 'number' ? p.size : undefined,
      unit: p.unit || 'un',
      imageUrl: p.imageUrl || '',
      source: 'web_search',
      sourceProductUrl: p.sourceUrl || '',
      verified: true,
      createdAt: now,
      updatedAt: now
    };
  } catch (err) {
    console.warn('[lookupServerWebSearch] Error:', err);
    return null;
  }
}
