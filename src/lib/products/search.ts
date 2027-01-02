import { ProductCatalogDocument } from './types';
import { sanitizeProductImageUrl } from './productImage';
import { POPULAR_BRAZILIAN_PRODUCTS } from './popularCatalog';
import { identifyBarcodeType } from './barcode';

export interface SearchProductResult {
  barcode: string;
  name: string;
  brand?: string;
  category?: string;
  imageUrl?: string;
  size?: number;
  unit?: string;
  source: string;
}

/**
 * Searches products by keyword/text across Open Food Facts, Open Beauty Facts and local Brazilian catalog.
 */
export async function searchProductsByKeyword(query: string): Promise<SearchProductResult[]> {
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery || cleanQuery.length < 2) return [];

  const results: SearchProductResult[] = [];
  const seenBarcodes = new Set<string>();

  // 1. Search in local popular catalog
  for (const [code, item] of Object.entries(POPULAR_BRAZILIAN_PRODUCTS)) {
    const nameMatch = item.name?.toLowerCase().includes(cleanQuery);
    const brandMatch = item.brand?.toLowerCase().includes(cleanQuery);
    const catMatch = item.category?.toLowerCase().includes(cleanQuery);
    const codeMatch = code.includes(cleanQuery);

    if (nameMatch || brandMatch || catMatch || codeMatch) {
      seenBarcodes.add(code);
      results.push({
        barcode: code,
        name: item.name || '',
        brand: item.brand,
        category: item.category,
        imageUrl: sanitizeProductImageUrl(item.imageUrl),
        size: item.size,
        unit: item.unit,
        source: 'popular_catalog'
      });
    }
  }

  // 2. Query Open Beauty Facts Search API (Priority for Salons & Barbershops)
  try {
    const obfController = new AbortController();
    const obfTimeoutId = setTimeout(() => obfController.abort(), 4000);

    const obfUrl = `https://world.openbeautyfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      query
    )}&search_simple=1&action=process&json=1&page_size=15`;

    const obfResponse = await fetch(obfUrl, {
      signal: obfController.signal,
      headers: {
        'User-Agent': 'MarcAi-Beauty-Salon-App/2.0',
        Accept: 'application/json'
      }
    });

    clearTimeout(obfTimeoutId);

    if (obfResponse.ok) {
      const data = await obfResponse.json();
      if (data && Array.isArray(data.products)) {
        for (const p of data.products) {
          const barcode = p.code || p.id;
          if (!barcode || seenBarcodes.has(barcode)) continue;

          const name =
            p.product_name_pt ||
            p.product_name ||
            p.generic_name_pt ||
            p.generic_name ||
            '';

          if (!name) continue;

          seenBarcodes.add(barcode);
          results.push({
            barcode,
            name: name.trim(),
            brand: p.brands || p.brand_owner || undefined,
            category: p.categories_tags?.[0]?.replace(/^.+:/, '') || p.categories || 'Cosméticos & Cuidados',
            imageUrl: sanitizeProductImageUrl(p.image_front_url || p.image_url || p.image_front_small_url || undefined),
            source: 'open_beauty_facts'
          });

          if (results.length >= 15) break;
        }
      }
    }
  } catch {
    // Ignore network error
  }

  // 3. Open Products Facts (produtos gerais) como reserva da busca por nome
  if (results.length < 10) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const offUrl = `https://world.openproductsfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
        query
      )}&search_simple=1&action=process&json=1&page_size=10`;

      const response = await fetch(offUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'MarcAi-Beauty-Salon-App/2.0',
          Accept: 'application/json'
        }
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (data && Array.isArray(data.products)) {
          for (const p of data.products) {
            const barcode = p.code || p.id;
            if (!barcode || seenBarcodes.has(barcode)) continue;

            const name =
              p.product_name_pt ||
              p.product_name ||
              p.generic_name_pt ||
              p.generic_name ||
              '';

            if (!name) continue;

            seenBarcodes.add(barcode);
            results.push({
              barcode,
              name: name.trim(),
              brand: p.brands || p.brand_owner || undefined,
              category: p.categories_tags?.[0]?.replace(/^.+:/, '') || p.categories || 'Cosméticos & Cuidados',
              imageUrl: sanitizeProductImageUrl(p.image_front_url || p.image_url || p.image_front_small_url || undefined),
              source: 'open_products_facts'
            });

            if (results.length >= 20) break;
          }
        }
      }
    } catch {
      // Search network ignore
    }
  }

  return results;
}
