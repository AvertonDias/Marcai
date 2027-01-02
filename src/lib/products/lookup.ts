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
import { lookupSi5Global, lookupCosmos, lookupPesquisaGtin, lookupEanDb } from './providers/brazilianCatalogs';
import { lookupServerWebSearch } from './providers/serverWebSearch';
import { consolidateProductLookups, getDefaultProductImageUrl } from './consolidation';

// Fast In-Memory Local Cache
const localCatalogMemory = new Map<string, ProductCatalogDocument>();

/**
 * Orchestrates product lookup prioritizing Firestore Database first:
 * 
 * 1. Firestore Database (Primary source of truth)
 *    ├── Queries Firestore for existing products / catalog entries
 *    └── If found, returns immediately with guaranteed imageUrl & high confidence
 * 
 * 2. Local Cache & Native Catalog (Fast Fallback)
 *    ├── In-Memory Local Cache
 *    ├── POPULAR_BRAZILIAN_PRODUCTS
 *    └── Structured Open Databases (Open Beauty Facts, Open Food Facts, UPCitemdb)
 * 
 * 3. Google Search Grounding & Gemini AI (Strictly as Last Resort)
 *    ├── ONLY queried if the product does NOT exist in Firestore or local cache
 *    ├── Always returns a valid imageUrl (via search result or high-quality cosmetic asset)
 *    └── Automatically saves the consolidated result into Firestore for future instant hits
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

  // =========================================================================
  // STEP 1: FIRESTORE DATABASE (Search in Firestore FIRST)
  // =========================================================================
  if (firestoreCatalogFetcher) {
    for (const gtin of validGTINs) {
      try {
        const firestoreDoc = await firestoreCatalogFetcher(gtin);
        if (firestoreDoc && firestoreDoc.name) {
          const finalImageUrl = firestoreDoc.imageUrl || getDefaultProductImageUrl(firestoreDoc.category, firestoreDoc.name);
          const fullDoc: ProductCatalogDocument = {
            ...firestoreDoc,
            barcode: gtin,
            gtin: firestoreDoc.gtin || gtin,
            barcodeType: firestoreDoc.barcodeType || identifyBarcodeType(gtin),
            name: firestoreDoc.name,
            imageUrl: finalImageUrl,
            source: firestoreDoc.source || 'catalog',
            verified: true,
            confidence: 'HIGH',
            createdAt: firestoreDoc.createdAt || now,
            updatedAt: now
          };

          // Cache in memory for instant subsequent accesses
          localCatalogMemory.set(barcode, fullDoc);
          localCatalogMemory.set(gtin, fullDoc);

          return {
            found: true,
            source: fullDoc.source,
            barcode,
            product: fullDoc,
            candidates: [fullDoc],
            sources: [
              {
                source: fullDoc.source,
                sourceLabel: 'Banco de Dados Firestore',
                found: true,
                name: fullDoc.name,
                brand: fullDoc.brand,
                category: fullDoc.category,
                imageUrl: finalImageUrl,
                syncAt: now
              }
            ],
            confidence: 'HIGH',
            isConflict: false
          };
        }
      } catch (err) {
        console.warn(`[Lookup] Error checking Firestore database for ${gtin}:`, err);
      }
    }
  }

  // =========================================================================
  // STEP 2: LOCAL CACHE & TRUSTED CATALOG (Fallback if not in Firestore)
  // =========================================================================
  const cacheResults: Array<{ doc: Partial<ProductCatalogDocument>; sourceInfo: ProductSourceInfo }> = [];

  for (const gtin of validGTINs) {
    // 2.1 In-Memory Cache
    if (localCatalogMemory.has(gtin)) {
      const cached = localCatalogMemory.get(gtin)!;
      const finalImageUrl = cached.imageUrl || getDefaultProductImageUrl(cached.category, cached.name);
      cacheResults.push({
        doc: { ...cached, imageUrl: finalImageUrl },
        sourceInfo: {
          source: cached.source || 'catalog',
          sourceLabel: 'Cache Local',
          found: true,
          name: cached.name,
          brand: cached.brand,
          category: cached.category,
          imageUrl: finalImageUrl,
          syncAt: cached.lastExternalSyncAt || now
        }
      });
    }

    // 2.2 Popular Brazilian Products Catalog
    if (POPULAR_BRAZILIAN_PRODUCTS[gtin]) {
      const item = POPULAR_BRAZILIAN_PRODUCTS[gtin];
      const popularImageUrl = item.imageUrl || getDefaultProductImageUrl(item.category, item.name);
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
        imageUrl: popularImageUrl,
        source: 'catalog',
        verified: true,
        confidence: 'HIGH',
        createdAt: now,
        updatedAt: now
      };

      cacheResults.push({
        doc: popularDoc,
        sourceInfo: {
          source: 'catalog',
          sourceLabel: 'Catálogo Nativo Verificado',
          found: true,
          name: popularDoc.name,
          brand: popularDoc.brand,
          category: popularDoc.category,
          imageUrl: popularImageUrl,
          syncAt: now
        }
      });
    }
  }

  // If found in trusted local memory or popular catalog, consolidate & save to Firestore
  if (cacheResults.length > 0) {
    const consolidated = consolidateProductLookups(cacheResults);
    if (consolidated.primaryProduct) {
      const finalProduct = consolidated.primaryProduct as ProductCatalogDocument;
      if (!finalProduct.imageUrl) {
        finalProduct.imageUrl = getDefaultProductImageUrl(finalProduct.category, finalProduct.name);
      }

      localCatalogMemory.set(barcode, finalProduct);
      for (const gtin of validGTINs) {
        localCatalogMemory.set(gtin, finalProduct);
      }

      if (firestoreCatalogSaver) {
        firestoreCatalogSaver(finalProduct).catch((e) =>
          console.warn(`[Lookup] Failed to cache product to Firestore:`, e)
        );
      }

      return {
        found: true,
        source: 'catalog',
        barcode,
        product: finalProduct,
        candidates: consolidated.candidates,
        sources: consolidated.sources,
        confidence: 'HIGH',
        isConflict: false
      };
    }
  }

  // 2.3 Open Structured Databases (Open Beauty, Open Food, UPCitemdb)
  const openApiPromises: Array<Promise<{ source: ProductSourceInfo['source']; sourceLabel: string; doc: ProductCatalogDocument | null }>> = [];

  for (const gtin of validGTINs) {
    openApiPromises.push(
      lookupOpenBeautyFacts(gtin)
        .then((doc) => ({ source: 'open_beauty_facts' as const, sourceLabel: 'Open Beauty Facts', doc }))
        .catch(() => ({ source: 'open_beauty_facts' as const, sourceLabel: 'Open Beauty Facts', doc: null }))
    );

    openApiPromises.push(
      lookupOpenFoodFacts(gtin)
        .then((doc) => ({ source: 'open_food_facts' as const, sourceLabel: 'Open Food Facts', doc }))
        .catch(() => ({ source: 'open_food_facts' as const, sourceLabel: 'Open Food Facts', doc: null }))
    );

    openApiPromises.push(
      lookupOpenProductsFacts(gtin)
        .then((doc) => ({ source: 'open_products_facts' as const, sourceLabel: 'Open Products Facts', doc }))
        .catch(() => ({ source: 'open_products_facts' as const, sourceLabel: 'Open Products Facts', doc: null }))
    );

  }

  const openSettled = await Promise.allSettled(openApiPromises);
  const openResults: Array<{ doc: Partial<ProductCatalogDocument>; sourceInfo: ProductSourceInfo }> = [];

  for (const res of openSettled) {
    if (res.status === 'fulfilled' && res.value && res.value.doc && res.value.doc.name) {
      const { doc, source, sourceLabel } = res.value;
      const imageUrl = doc.imageUrl || getDefaultProductImageUrl(doc.category, doc.name);
      openResults.push({
        doc: { ...doc, imageUrl },
        sourceInfo: {
          source,
          sourceLabel,
          found: true,
          name: doc.name,
          brand: doc.brand,
          category: doc.category,
          imageUrl,
          sourceUrl: doc.sourceProductUrl,
          syncAt: now
        }
      });
    }
  }

  // Bases brasileiras (SI5/Cosmos, token grátis opcional no servidor) e
  // UPCitemdb só entram se as bases abertas não acharam: a cota grátis
  // da UPCitemdb é 100/dia por IP e antes era queimada em toda busca.
  if (openResults.length === 0) {
    let brDoc: ProductCatalogDocument | null = null;
    if (typeof window === 'undefined') {
      brDoc = (await lookupSi5Global(barcode).catch(() => null)) || (await lookupCosmos(barcode).catch(() => null)) || (await lookupPesquisaGtin(barcode).catch(() => null)) || (await lookupEanDb(barcode).catch(() => null));
    } else {
      try {
        const r = await fetch('/api/products/lookup-br', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ barcode })
        });
        const d = r.ok ? await r.json().catch(() => null) : null;
        if (d?.found && d.product?.name) brDoc = d.product;
      } catch { /* sem rota/token: segue a cadeia */ }
    }
    if (brDoc?.name) {
      openResults.push({
        doc: { ...brDoc, imageUrl: brDoc.imageUrl || getDefaultProductImageUrl(brDoc.category, brDoc.name) },
        sourceInfo: {
          source: brDoc.source,
          sourceLabel: ({ si5_global: 'SI5 Global (Brasil)', cosmos: 'Bluesoft Cosmos (Brasil)', pesquisagtin: 'PesquisaGTIN (Brasil)', ean_db: 'EAN-DB' } as Record<string, string>)[brDoc.source] || 'Base de produtos',
          found: true, name: brDoc.name, brand: brDoc.brand, category: brDoc.category,
          imageUrl: brDoc.imageUrl, sourceUrl: brDoc.sourceProductUrl, syncAt: now
        }
      });
    }
  }
  if (openResults.length === 0) {
    const upcDoc = await lookupUPCitemdb(barcode, validGTINs).catch(() => null);
    if (upcDoc?.name) {
      openResults.push({
        doc: { ...upcDoc, imageUrl: upcDoc.imageUrl || getDefaultProductImageUrl(upcDoc.category, upcDoc.name) },
        sourceInfo: {
          source: 'upcitemdb', sourceLabel: 'UPCitemdb Global', found: true,
          name: upcDoc.name, brand: upcDoc.brand, category: upcDoc.category,
          imageUrl: upcDoc.imageUrl, syncAt: now
        }
      });
    }
  }

  if (openResults.length > 0) {
    const consolidatedOpen = consolidateProductLookups(openResults);
    if (consolidatedOpen.primaryProduct) {
      const primary = consolidatedOpen.primaryProduct as ProductCatalogDocument;
      if (!primary.imageUrl) {
        primary.imageUrl = getDefaultProductImageUrl(primary.category, primary.name);
      }

      localCatalogMemory.set(barcode, primary);
      for (const gtin of validGTINs) {
        localCatalogMemory.set(gtin, primary);
      }

      if (firestoreCatalogSaver) {
        firestoreCatalogSaver(primary).catch((e) =>
          console.warn(`[Lookup] Failed to cache open facts product to Firestore:`, e)
        );
      }

      return {
        found: true,
        source: primary.source || 'open_beauty_facts',
        barcode,
        product: primary,
        candidates: consolidatedOpen.candidates,
        sources: consolidatedOpen.sources,
        confidence: consolidatedOpen.confidence,
        isConflict: consolidatedOpen.isConflict
      };
    }
  }

  // =========================================================================
  // STEP 3: GOOGLE / GEMINI AI SEARCH (ONLY if NOT found in Firestore or Cache)
  // =========================================================================
  const aiResults: Array<{ doc: Partial<ProductCatalogDocument>; sourceInfo: ProductSourceInfo }> = [];

  for (const gtin of validGTINs) {
    try {
      const aiDoc = await lookupServerWebSearch(gtin);
      if (aiDoc && aiDoc.name) {
        const imageUrl = aiDoc.imageUrl || getDefaultProductImageUrl(aiDoc.category, aiDoc.name);
        aiResults.push({
          doc: { ...aiDoc, imageUrl },
          sourceInfo: {
            source: 'web_search',
            sourceLabel: 'Google Search & Gemini IA',
            found: true,
            name: aiDoc.name,
            brand: aiDoc.brand,
            category: aiDoc.category,
            imageUrl,
            sourceUrl: aiDoc.sourceProductUrl,
            syncAt: now
          }
        });
      }
    } catch (err) {
      console.warn(`[Lookup] Google/Gemini web search failed for ${gtin}:`, err);
    }
  }

  if (aiResults.length > 0) {
    const consolidatedAI = consolidateProductLookups(aiResults);
    if (consolidatedAI.primaryProduct) {
      const primaryAI = consolidatedAI.primaryProduct as ProductCatalogDocument;
      if (!primaryAI.imageUrl) {
        primaryAI.imageUrl = getDefaultProductImageUrl(primaryAI.category, primaryAI.name);
      }

      localCatalogMemory.set(barcode, primaryAI);
      for (const gtin of validGTINs) {
        localCatalogMemory.set(gtin, primaryAI);
      }

      if (firestoreCatalogSaver) {
        firestoreCatalogSaver(primaryAI).catch((e) =>
          console.warn(`[Lookup] Failed to cache AI product to Firestore:`, e)
        );
      }

      return {
        found: true,
        source: 'gemini_ai',
        barcode,
        product: primaryAI,
        candidates: consolidatedAI.candidates,
        sources: consolidatedAI.sources,
        confidence: consolidatedAI.confidence,
        isConflict: consolidatedAI.isConflict
      };
    }
  }

  // Not found anywhere
  return {
    found: false,
    barcode,
    confidence: 'LOW',
    isConflict: false,
    sources: [],
    message: isValidBarcode(barcode)
      ? 'Código GTIN válido, porém ainda não indexado nas bases de cosméticos. Você pode usar a foto com IA ou preencher os campos abaixo.'
      : 'Código não encontrado. Você pode cadastrar o produto normalmente.'
  };
}

export function saveProductToMemoryCatalog(product: ProductCatalogDocument) {
  if (product && product.barcode) {
    localCatalogMemory.set(product.barcode, product);
  }
}

