import {
  ProductCatalogDocument,
  ProductLookupResult,
  ProductSourceInfo
} from './types';
import {
  normalizeBarcode,
  identifyBarcodeType,
  isValidBarcode,
  getValidGTINRepresentations
} from './barcode';
import { POPULAR_BRAZILIAN_PRODUCTS } from './popularCatalog';
import { lookupOpenFoodFacts } from './providers/openFoodFacts';
import { lookupOpenBeautyFacts } from './providers/openBeautyFacts';
import { lookupOpenProductsFacts } from './providers/openProductsFacts';
import { lookupUPCitemdb } from './providers/upcitemdb';
import { lookupServerWebSearch } from './providers/serverWebSearch';
import { consolidateProductLookups } from './consolidation';

// Fast In-Memory Local Cache
const localCatalogMemory = new Map<string, ProductCatalogDocument>();

/**
 * Orchestrates product lookup according to the optimized 3-layer architecture:
 * 
 * 1. Cache & Native Catalog (0ms latency, high confidence)
 *    ├── POPULAR_BRAZILIAN_PRODUCTS (Trusted catalog)
 *    ├── Local Memory Cache
 *    └── Firestore Cache / User Products
 * 
 * 2. Parallel External API Queries (if not found in trusted local cache)
 *    ├── Open Beauty Facts
 *    ├── Open Food Facts
 *    ├── Open Products Facts
 *    └── UPCitemdb
 * 
 * 3. Consolidation & Validation Engine
 *    ├── Groups compatible records (same GTIN, fuzzy name & brand match)
 *    ├── Enriches metadata (longest description, highest res image, parsed volume)
 *    ├── Computes Confidence Score: HIGH / MEDIUM / LOW / CONFLICT
 *    └── Caches consolidated result to Firestore Cache & Memory
 */
export async function lookupProductByBarcode(
  rawBarcode: string,
  firestoreCatalogFetcher?: (barcode: string) => Promise<ProductCatalogDocument | null>,
  firestoreCatalogSaver?: (doc: ProductCatalogDocument) => Promise<void>
): Promise<ProductLookupResult> {
  const barcode = normalizeBarcode(rawBarcode);
  if (!barcode) {
    return {
      found: false,
      barcode: '',
      confidence: 'LOW',
      message: 'Código de barras inválido ou vazio.'
    };
  }

  // Validate format and obtain all mathematically valid GTIN representations
  const validGTINs = getValidGTINRepresentations(barcode);
  const now = new Date().toISOString();
  const rawResults: Array<{ doc: Partial<ProductCatalogDocument>; sourceInfo: ProductSourceInfo }> = [];

  // =========================================================================
  // STEP 1: Fast Cache & Trusted Native Catalog Check (Instant)
  // =========================================================================
  for (const gtin of validGTINs) {
    if (POPULAR_BRAZILIAN_PRODUCTS[gtin]) {
      const item = POPULAR_BRAZILIAN_PRODUCTS[gtin];
      const popularDoc: ProductCatalogDocument = {
        barcode: gtin,
        gtin,
        barcodeType: identifyBarcodeType(gtin),
        name: item.name || 'Produto Comercial',
        brand: item.brand,
        category: item.category || 'Geral',
        description: item.description,
        size: item.size,
        unit: item.unit || 'un',
        imageUrl: item.imageUrl,
        source: 'catalog',
        verified: true,
        confidence: 'HIGH',
        createdAt: now,
        updatedAt: now
      };

      rawResults.push({
        doc: popularDoc,
        sourceInfo: {
          source: 'catalog',
          sourceLabel: 'Catálogo Nativo Verificado',
          found: true,
          name: popularDoc.name,
          brand: popularDoc.brand,
          category: popularDoc.category,
          imageUrl: popularDoc.imageUrl,
          syncAt: now
        }
      });
    }

    if (localCatalogMemory.has(gtin)) {
      const cached = localCatalogMemory.get(gtin)!;
      rawResults.push({
        doc: cached,
        sourceInfo: {
          source: cached.source || 'catalog',
          sourceLabel: 'Cache Local',
          found: true,
          name: cached.name,
          brand: cached.brand,
          category: cached.category,
          imageUrl: cached.imageUrl,
          syncAt: cached.lastExternalSyncAt || now
        }
      });
    }
  }

  // Check Firestore Catalog / User Products if fetcher provided
  if (firestoreCatalogFetcher) {
    for (const gtin of validGTINs) {
      try {
        const firestoreDoc = await firestoreCatalogFetcher(gtin);
        if (firestoreDoc && firestoreDoc.name) {
          rawResults.push({
            doc: firestoreDoc,
            sourceInfo: {
              source: firestoreDoc.source || 'catalog',
              sourceLabel: 'Base Firestore (Catálogo / Histórico)',
              found: true,
              name: firestoreDoc.name,
              brand: firestoreDoc.brand,
              category: firestoreDoc.category,
              imageUrl: firestoreDoc.imageUrl,
              syncAt: firestoreDoc.lastExternalSyncAt || now
            }
          });
        }
      } catch (err) {
        console.warn(`[Lookup] Error checking Firestore for ${gtin}:`, err);
      }
    }
  }

  // If already found with High Confidence in Native Catalog, consolidate & return instantly
  if (rawResults.some((r) => r.sourceInfo.source === 'catalog' || r.doc.verified)) {
    const consolidated = consolidateProductLookups(rawResults);
    if (consolidated.primaryProduct) {
      localCatalogMemory.set(barcode, consolidated.primaryProduct as ProductCatalogDocument);
      return {
        found: true,
        source: 'catalog',
        barcode,
        product: consolidated.primaryProduct,
        candidates: consolidated.candidates,
        sources: consolidated.sources,
        confidence: 'HIGH',
        isConflict: false
      };
    }
  }

  // =========================================================================
  // STEP 2: External Open APIs in TRUE PARALLEL (Promise.allSettled)
  // =========================================================================
  const apiPromises: Array<Promise<{ source: ProductSourceInfo['source']; sourceLabel: string; doc: ProductCatalogDocument | null }>> = [];

  for (const gtin of validGTINs) {
    // 1. Open Beauty Facts
    apiPromises.push(
      lookupOpenBeautyFacts(gtin)
        .then((doc) => ({ source: 'open_beauty_facts' as const, sourceLabel: 'Open Beauty Facts', doc }))
        .catch(() => ({ source: 'open_beauty_facts' as const, sourceLabel: 'Open Beauty Facts', doc: null }))
    );

    // 2. Open Food Facts
    apiPromises.push(
      lookupOpenFoodFacts(gtin)
        .then((doc) => ({ source: 'open_food_facts' as const, sourceLabel: 'Open Food Facts', doc }))
        .catch(() => ({ source: 'open_food_facts' as const, sourceLabel: 'Open Food Facts', doc: null }))
    );

    // 3. Open Products Facts
    apiPromises.push(
      lookupOpenProductsFacts(gtin)
        .then((doc) => ({ source: 'open_products_facts' as const, sourceLabel: 'Open Products Facts', doc }))
        .catch(() => ({ source: 'open_products_facts' as const, sourceLabel: 'Open Products Facts', doc: null }))
    );

    // 4. UPCitemdb
    apiPromises.push(
      lookupUPCitemdb(gtin)
        .then((doc) => ({ source: 'upcitemdb' as const, sourceLabel: 'UPCitemdb Global', doc }))
        .catch(() => ({ source: 'upcitemdb' as const, sourceLabel: 'UPCitemdb Global', doc: null }))
    );

    // 5. Server Web Search (E-Commerce Brasil & IA Indexer)
    apiPromises.push(
      lookupServerWebSearch(gtin)
        .then((doc) => ({ source: 'web_search' as const, sourceLabel: 'Busca Web E-Commerce BR', doc }))
        .catch(() => ({ source: 'web_search' as const, sourceLabel: 'Busca Web E-Commerce BR', doc: null }))
    );
  }

  // Wait for all parallel queries to resolve
  const settled = await Promise.allSettled(apiPromises);

  for (const res of settled) {
    if (res.status === 'fulfilled' && res.value && res.value.doc && res.value.doc.name) {
      const { doc, source, sourceLabel } = res.value;
      rawResults.push({
        doc,
        sourceInfo: {
          source,
          sourceLabel,
          found: true,
          name: doc.name,
          brand: doc.brand,
          category: doc.category,
          imageUrl: doc.imageUrl,
          sourceUrl: doc.sourceProductUrl,
          syncAt: now
        }
      });
    }
  }

  // =========================================================================
  // STEP 3: Consolidation & Validation Engine
  // =========================================================================
  const consolidated = consolidateProductLookups(rawResults);

  if (consolidated.candidates.length > 0 && consolidated.primaryProduct) {
    const primary = consolidated.primaryProduct as ProductCatalogDocument;

    // Cache the consolidated record
    localCatalogMemory.set(barcode, primary);
    for (const gtin of validGTINs) {
      localCatalogMemory.set(gtin, primary);
    }

    if (firestoreCatalogSaver) {
      firestoreCatalogSaver(primary).catch((e) =>
        console.warn(`[Lookup] Failed to cache consolidated product to Firestore:`, e)
      );
    }

    return {
      found: true,
      source: primary.source || 'catalog',
      barcode,
      product: primary,
      candidates: consolidated.candidates,
      sources: consolidated.sources,
      confidence: consolidated.confidence,
      isConflict: consolidated.isConflict
    };
  }

  // Not found in any database
  return {
    found: false,
    barcode,
    confidence: 'LOW',
    isConflict: false,
    sources: [],
    message: isValidBarcode(barcode)
      ? 'Código GTIN válido, porém ainda não indexado nas bases públicas. Você pode usar a foto com IA ou preencher os campos abaixo.'
      : 'Código não encontrado. Você pode cadastrar o produto normalmente.'
  };
}

export function saveProductToMemoryCatalog(product: ProductCatalogDocument) {
  if (product && product.barcode) {
    localCatalogMemory.set(product.barcode, product);
  }
}
