import { ProductCatalogDocument } from '../types';
import { identifyBarcodeType, normalizeBarcode } from '../barcode';
import { buildEnrichedProductName } from '../nameEnricher';

/**
 * Looks up a barcode on UPCitemdb.
 * Timeout: 4000ms
 */
export async function lookupUPCitemdb(
  barcode: string,
  extraBarcodes: string[] = []
): Promise<ProductCatalogDocument | null> {
  const cleanBarcode = normalizeBarcode(barcode);
  if (!cleanBarcode) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  try {
    // Uma chamada só com até 2 representações (limite grátis: 100/dia por IP).
    const codes = [cleanBarcode, ...extraBarcodes.map(normalizeBarcode).filter(c => c && c !== cleanBarcode)].slice(0, 2);
    const url = `https://api.upcitemdb.com/prod/trial/lookup?upc=${codes.join(',')}`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'MarcAi-Salon-Manager - Web - Version 1.0'
    };

    if (process.env.UPCITEMDB_API_KEY) {
      headers['user_key'] = process.env.UPCITEMDB_API_KEY;
    }

    const response = await fetch(url, {
      signal: controller.signal,
      headers
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (!data || data.code !== 'OK' || !data.items || data.items.length === 0) {
      return null;
    }

    const item = data.items[0];
    const rawName = item.title || item.name || '';
    if (!rawName || rawName.trim().length === 0) {
      return null;
    }

    const brand = item.brand || undefined;
    const category = item.category || undefined;
    const imageUrl = (item.images && item.images.length > 0) ? item.images[0] : undefined;
    const description = item.description || undefined;

    let size: number | undefined;
    let unit: 'ml' | 'l' | 'g' | 'kg' | 'un' | undefined;

    if (item.size) {
      const match = String(item.size).match(/(\d+(?:[.,]\d+)?)\s*(ml|l|g|kg|un|oz)?/i);
      if (match) {
        size = parseFloat(match[1].replace(',', '.'));
        const rawUnit = match[2]?.toLowerCase();
        if (rawUnit === 'ml') unit = 'ml';
        else if (rawUnit === 'l') unit = 'l';
        else if (rawUnit === 'g') unit = 'g';
        else if (rawUnit === 'kg') unit = 'kg';
        else if (rawUnit === 'un') unit = 'un';
      }
    }

    const enrichedName = buildEnrichedProductName({
      rawName,
      brand,
      category: category ? String(category) : undefined,
      size,
      unit,
      description
    });

    const now = new Date().toISOString();
    return {
      barcode: cleanBarcode,
      gtin: cleanBarcode,
      barcodeType: identifyBarcodeType(cleanBarcode),
      name: enrichedName,
      brand: brand?.trim(),
      category: category ? String(category).split('>')[0].trim() : 'Geral',
      description: description?.trim(),
      size,
      unit,
      imageUrl,
      source: 'upcitemdb',
      sourceProductUrl: undefined,
      verified: false,
      lastExternalSyncAt: now,
      createdAt: now,
      updatedAt: now
    };
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      console.warn(`[UPCitemdb] Timeout looking up barcode ${cleanBarcode}`);
    } else {
      console.warn(`[UPCitemdb] Error looking up barcode ${cleanBarcode}:`, error?.message || error);
    }
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
