import {
  ProductCatalogDocument,
  ProductSourceInfo,
  LookupConfidence
} from './types';
import { buildEnrichedProductName } from './nameEnricher';

/**
 * Normalizes text for similarity comparison:
 * lowercase, removes accents, removes extra spaces, removes punctuation.
 */
function normalizeText(text?: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Calculates simple token-overlap similarity between two strings (0.0 to 1.0).
 */
function calculateSimilarity(str1: string, str2: string): number {
  const norm1 = normalizeText(str1);
  const norm2 = normalizeText(str2);
  if (!norm1 || !norm2) return 0;
  if (norm1 === norm2) return 1;
  if (norm1.includes(norm2) || norm2.includes(norm1)) return 0.85;

  const tokens1 = new Set(norm1.split(' ').filter((t) => t.length > 2));
  const tokens2 = new Set(norm2.split(' ').filter((t) => t.length > 2));
  if (tokens1.size === 0 || tokens2.size === 0) return 0;

  let common = 0;
  tokens1.forEach((t) => {
    if (tokens2.has(t)) common++;
  });

  const unionSize = new Set([...tokens1, ...tokens2]).size;
  return unionSize > 0 ? common / unionSize : 0;
}

/**
 * Determines if two candidate records refer to the same physical product.
 */
function areCompatibleProducts(
  docA: Partial<ProductCatalogDocument>,
  docB: Partial<ProductCatalogDocument>
): boolean {
  if (!docA.name || !docB.name) return false;

  const brandA = normalizeText(docA.brand);
  const brandB = normalizeText(docB.brand);

  // If both have brands and they are completely different (no token overlap)
  if (brandA && brandB) {
    const brandSim = calculateSimilarity(brandA, brandB);
    if (brandSim === 0 && !brandA.includes(brandB) && !brandB.includes(brandA)) {
      return false; // Conflicting brands
    }
  }

  const nameSim = calculateSimilarity(docA.name, docB.name);
  return nameSim >= 0.35 || normalizeText(docA.name).includes(normalizeText(docB.name)) || normalizeText(docB.name).includes(normalizeText(docA.name));
}

export function getDefaultProductImageUrl(category?: string, name?: string): string {
  const cat = (category || '').toLowerCase();
  const n = (name || '').toLowerCase();

  if (
    cat.includes('cabelo') ||
    n.includes('shampoo') ||
    n.includes('condicionador') ||
    n.includes('máscara') ||
    n.includes('oleo') ||
    n.includes('óleo') ||
    n.includes('matizador')
  ) {
    return 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80';
  }
  if (
    cat.includes('barba') ||
    n.includes('barba') ||
    n.includes('pomada') ||
    n.includes('gel') ||
    n.includes('minoxidil') ||
    n.includes('cera')
  ) {
    return 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=500&auto=format&fit=crop&q=80';
  }
  if (
    cat.includes('pele') ||
    cat.includes('rosto') ||
    cat.includes('facial') ||
    n.includes('creme') ||
    n.includes('sérum') ||
    n.includes('serum') ||
    n.includes('hidratante') ||
    n.includes('protetor')
  ) {
    return 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=500&auto=format&fit=crop&q=80';
  }
  if (
    cat.includes('unha') ||
    cat.includes('manicure') ||
    n.includes('esmalte') ||
    n.includes('acetona') ||
    n.includes('gel de unha')
  ) {
    return 'https://images.unsplash.com/photo-1608248597359-9d77f07753e5?w=500&auto=format&fit=crop&q=80';
  }
  if (
    cat.includes('perfum') ||
    n.includes('perfume') ||
    n.includes('colônia') ||
    n.includes('desodorante')
  ) {
    return 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=500&auto=format&fit=crop&q=80';
  }
  return 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=500&auto=format&fit=crop&q=80';
}

/**
 * Merges a group of compatible candidate products into a single enriched document.
 */
function mergeCompatibleGroup(
  group: Array<{ doc: Partial<ProductCatalogDocument>; sourceInfo: ProductSourceInfo }>
): Partial<ProductCatalogDocument> {
  const now = new Date().toISOString();
  const sortedByRichness = [...group].sort((a, b) => {
    // Prefer native catalog or user products first
    if (a.doc.source === 'user_products' || a.doc.source === 'catalog') return -1;
    if (b.doc.source === 'user_products' || b.doc.source === 'catalog') return 1;

    // Prefer docs with image + brand + longer descriptive name
    const scoreA = (a.doc.name?.length || 0) + (a.doc.imageUrl ? 50 : 0) + (a.doc.brand ? 30 : 0) + (a.doc.size ? 20 : 0);
    const scoreB = (b.doc.name?.length || 0) + (b.doc.imageUrl ? 50 : 0) + (b.doc.brand ? 30 : 0) + (b.doc.size ? 20 : 0);
    return scoreB - scoreA;
  });

  const best = sortedByRichness[0].doc;
  const sources: ProductSourceInfo[] = group.map((g) => g.sourceInfo);
  const sourceData: Record<string, any> = {};

  group.forEach((g) => {
    sourceData[g.sourceInfo.source] = {
      name: g.doc.name,
      brand: g.doc.brand,
      category: g.doc.category,
      size: g.doc.size,
      unit: g.doc.unit,
      imageUrl: g.doc.imageUrl,
      raw: g.doc.sourceData
    };
  });

  // Pick best available fields across the group
  const brand = group.find((g) => g.doc.brand?.trim())?.doc.brand;
  const category = group.find((g) => g.doc.category && g.doc.category !== 'Geral')?.doc.category || best.category;
  const description = group.find((g) => g.doc.description && g.doc.description.length > 20)?.doc.description || best.description;
  const sizeObj = group.find((g) => g.doc.size && g.doc.size > 0);
  const size = sizeObj?.doc.size || best.size;
  const unit = sizeObj?.doc.unit || best.unit;

  // Pick the most complete name and enrich with all available group attributes
  const candidateNames = group.map((g) => g.doc.name).filter(Boolean);
  const longestName = candidateNames.sort((a, b) => (b?.length || 0) - (a?.length || 0))[0] || best.name || 'Produto Comercial';

  const enrichedName = buildEnrichedProductName({
    rawName: longestName,
    brand,
    category,
    size,
    unit,
    description
  });

  const foundImageUrl = group.find((g) => g.doc.imageUrl?.trim())?.doc.imageUrl || best.imageUrl;
  const imageUrl = foundImageUrl || getDefaultProductImageUrl(category, enrichedName);

  // Calculate confidence score
  let confidence: LookupConfidence = 'MEDIUM';
  if (group.some((g) => g.doc.source === 'catalog' || g.doc.source === 'user_products')) {
    confidence = 'HIGH';
  } else if (group.length >= 2) {
    confidence = 'HIGH';
  } else if (best.name && best.brand && (best.imageUrl || best.size)) {
    confidence = 'MEDIUM';
  } else {
    confidence = 'LOW';
  }

  return {
    ...best,
    name: enrichedName,
    brand: brand?.trim(),
    category,
    description: description?.trim(),
    size,
    unit,
    imageUrl,
    sources,
    sourceData,
    confidence,
    verified: confidence === 'HIGH',
    lastExternalSyncAt: now,
    updatedAt: now
  };
}

export interface ConsolidationResult {
  primaryProduct?: Partial<ProductCatalogDocument>;
  candidates: Array<Partial<ProductCatalogDocument>>;
  sources: ProductSourceInfo[];
  confidence: LookupConfidence;
  isConflict: boolean;
}

/**
 * Consolidation Engine:
 * Takes responses from all providers, checks GTIN compatibility, desduplicates,
 * merges compatible sources into enriched items, and surfaces conflicts if distinct products share the barcode.
 */
export function consolidateProductLookups(
  rawResults: Array<{ doc: Partial<ProductCatalogDocument>; sourceInfo: ProductSourceInfo }>
): ConsolidationResult {
  if (!rawResults || rawResults.length === 0) {
    return {
      candidates: [],
      sources: [],
      confidence: 'LOW',
      isConflict: false
    };
  }

  const allSources = rawResults.map((r) => r.sourceInfo);

  // Group by compatible products
  const clusters: Array<Array<{ doc: Partial<ProductCatalogDocument>; sourceInfo: ProductSourceInfo }>> = [];

  for (const item of rawResults) {
    if (!item.doc || !item.doc.name) continue;

    let matchedCluster = false;
    for (const cluster of clusters) {
      if (areCompatibleProducts(cluster[0].doc, item.doc)) {
        cluster.push(item);
        matchedCluster = true;
        break;
      }
    }

    if (!matchedCluster) {
      clusters.push([item]);
    }
  }

  if (clusters.length === 0) {
    return {
      candidates: [],
      sources: allSources,
      confidence: 'LOW',
      isConflict: false
    };
  }

  // Merge each cluster into a single consolidated candidate
  const consolidatedCandidates = clusters.map((cluster) => mergeCompatibleGroup(cluster));

  // Priority order for candidate selection:
  // 1. Native Catalog / User Salon Products
  // 2. Real-time Web Search (Brazilian E-Commerce Index)
  // 3. Open Global Crowd-sourced Databases
  const getSourcePriority = (source?: string): number => {
    if (source === 'catalog' || source === 'user_products') return 1;
    if (source === 'web_search') return 2;
    return 3;
  };

  // Sort candidates so trusted native catalog and web search items appear first
  consolidatedCandidates.sort((a, b) => {
    const prioA = getSourcePriority(a.source);
    const prioB = getSourcePriority(b.source);
    if (prioA !== prioB) return prioA - prioB;
    if (a.confidence === 'HIGH' && b.confidence !== 'HIGH') return -1;
    if (b.confidence === 'HIGH' && a.confidence !== 'HIGH') return 1;
    return (b.name?.length || 0) - (a.name?.length || 0);
  });

  // If a trusted catalog, user product, or verified web search product exists, suppress noisy open DB conflicts
  const hasTrustedProduct = consolidatedCandidates.some(
    (c) => getSourcePriority(c.source) <= 2
  );

  // If we have trusted Brazilian web search or catalog results, strictly suppress open global DB candidates (priority 3)
  const filteredCandidates = hasTrustedProduct
    ? consolidatedCandidates.filter((c) => getSourcePriority(c.source) <= 2)
    : consolidatedCandidates;

  const isConflict = !hasTrustedProduct && filteredCandidates.length > 1;
  const overallConfidence: LookupConfidence = hasTrustedProduct
    ? 'HIGH'
    : isConflict
    ? 'CONFLICT'
    : (filteredCandidates[0].confidence || 'MEDIUM');

  return {
    primaryProduct: filteredCandidates[0],
    candidates: filteredCandidates,
    sources: allSources,
    confidence: overallConfidence,
    isConflict
  };
}
