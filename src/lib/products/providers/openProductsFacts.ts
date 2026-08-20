import { ProductCatalogDocument } from '../types';
import { identifyBarcodeType, normalizeBarcode } from '../barcode';
import { buildEnrichedProductName } from '../nameEnricher';

/**
 * Looks up a barcode on Open Products Facts (for general consumer/salon goods).
 * Timeout: 4000ms
 */
export async function lookupOpenProductsFacts(
  barcode: string
): Promise<ProductCatalogDocument | null> {
  const cleanBarcode = normalizeBarcode(barcode);
  if (!cleanBarcode) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  try {
    const url = `https://world.openproductsfacts.org/api/v2/product/${cleanBarcode}.json`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'MarcAi-Salon-Manager - Web - Version 1.0',
        Accept: 'application/json'
      }
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (!data || data.status !== 1 || !data.product) {
      return null;
    }

    const p = data.product;
    const rawName =
      p.product_name_pt ||
      p.product_name ||
      p.generic_name_pt ||
      p.generic_name ||
      '';

    if (!rawName || rawName.trim().length === 0) {
      return null;
    }

    const brand = p.brands || p.brand_owner || undefined;
    const category = p.categories_tags?.[0]?.replace(/^.+:/, '') || p.categories || undefined;
    const imageUrl = p.image_front_url || p.image_url || undefined;
    const description = p.ingredients_text_pt || p.ingredients_text || undefined;

    let size: number | undefined;
    let unit: 'ml' | 'l' | 'g' | 'kg' | 'un' | undefined;

    if (p.quantity) {
      const match = String(p.quantity).match(/(\d+(?:[.,]\d+)?)\s*(ml|l|g|kg|un|oz)?/i);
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
      genericName: p.generic_name_pt || p.generic_name || p.product_name_en,
      brand,
      category: category ? String(category) : undefined,
      size,
      unit,
      quantityStr: p.quantity,
      description,
      labels: p.labels || p.labels_tags?.join(' ')
    });

    const now = new Date().toISOString();
    return {
      barcode: cleanBarcode,
      gtin: cleanBarcode,
      barcodeType: identifyBarcodeType(cleanBarcode),
      name: enrichedName,
      brand: brand?.trim(),
      category: category ? String(category).split(',')[0].trim() : 'Produtos Gerais',
      description: description?.trim(),
      size,
      unit,
      imageUrl,
      source: 'open_products_facts',
      sourceProductUrl: `https://world.openproductsfacts.org/product/${cleanBarcode}`,
      verified: false,
      lastExternalSyncAt: now,
      createdAt: now,
      updatedAt: now
    };
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      console.warn(`[OpenProductsFacts] Timeout looking up barcode ${cleanBarcode}`);
    } else {
      console.warn(`[OpenProductsFacts] Error looking up barcode ${cleanBarcode}:`, error?.message || error);
    }
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
