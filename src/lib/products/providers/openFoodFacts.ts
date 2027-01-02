import { ProductCatalogDocument } from '../types';
import { identifyBarcodeType, normalizeBarcode } from '../barcode';
import { buildEnrichedProductName } from '../nameEnricher';

/**
 * Looks up a barcode on Open Food Facts (World & Brazil Food Database).
 * Timeout: 4000ms
 */
export async function lookupOpenFoodFacts(
  barcode: string
): Promise<ProductCatalogDocument | null> {
  const cleanBarcode = normalizeBarcode(barcode);
  if (!cleanBarcode) return null;

  // Uma chamada só: v2 world já inclui os produtos do Brasil.
  // Antes eram 3 endpoints da MESMA base em sequência, gastando o
  // limite de 15 leituras/min e demorando à toa quando não achava.
  const endpoints = [
    `https://world.openfoodfacts.org/api/v2/product/${cleanBarcode}.json?fields=product_name,product_name_pt,generic_name,generic_name_pt,brands,brand_owner,categories,categories_tags,image_front_url,image_front_small_url,image_url,image_small_url,ingredients_text,ingredients_text_pt,quantity,labels,labels_tags,abbreviated_product_name`
  ];

  for (const url of endpoints) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'MarcAi-Barber-Salon-App/2.0 (verton3@gmail.com)',
          Accept: 'application/json'
        }
      });

      if (!response.ok) {
        clearTimeout(timeoutId);
        continue;
      }

      const data = await response.json();
      if (!data || data.status !== 1 || !data.product) {
        clearTimeout(timeoutId);
        continue;
      }

      const p = data.product;
      const rawName =
        p.product_name_pt ||
        p.product_name ||
        p.generic_name_pt ||
        p.generic_name ||
        p.abbreviated_product_name ||
        '';

      if (!rawName || rawName.trim().length === 0) {
        clearTimeout(timeoutId);
        continue;
      }

      const brand = p.brands || p.brand_owner || undefined;
      const category =
        p.categories_tags?.[0]?.replace(/^.+:/, '') ||
        p.categories ||
        'Alimentos & Bebidas';
      const imageUrl =
        p.image_front_url ||
        p.image_front_small_url ||
        p.image_url ||
        p.image_small_url ||
        undefined;
      const description =
        p.ingredients_text_pt ||
        p.ingredients_text ||
        p.generic_name_pt ||
        undefined;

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
      clearTimeout(timeoutId);
      return {
        barcode: cleanBarcode,
        gtin: cleanBarcode,
        barcodeType: identifyBarcodeType(cleanBarcode),
        name: enrichedName,
        brand: brand?.trim(),
        category: category ? String(category).split(',')[0].trim() : 'Alimentos & Bebidas',
        description: description?.trim(),
        size,
        unit,
        imageUrl,
        source: 'open_food_facts',
        sourceProductUrl: `https://world.openfoodfacts.org/product/${cleanBarcode}`,
        verified: true,
        lastExternalSyncAt: now,
        createdAt: now,
        updatedAt: now
      };
    } catch (error: any) {
      clearTimeout(timeoutId);
      // Try next endpoint
    }
  }

  return null;
}
