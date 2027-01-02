import { ProductCatalogDocument } from '../types';
import { identifyBarcodeType, normalizeBarcode } from '../barcode';
import { buildEnrichedProductName } from '../nameEnricher';

// Bases brasileiras com token GRATUITO (opcional), só no servidor:
// - SI5 Global: token grátis 30 consultas/dia (global.si5.com.br/login)
// - Bluesoft Cosmos: plano Basic grátis com poucas consultas/mês
// O token fica SÓ em variável de ambiente do servidor (Vercel/server.ts),
// nunca no navegador. Sem token, a função retorna null e a cadeia segue.
function serverEnv(name: string): string {
  if (typeof window !== 'undefined') return '';
  return (globalThis as any).process?.env?.[name] || '';
}

export function parseSi5Product(data: any, barcode: string): ProductCatalogDocument | null {
  // Formato real da SI5 (OpenAPI global.si5.com.br/openapi.json):
  // { codbar, produto: "Nome", marca: "MARCA", categoria, imagem_url, ... }
  // "produto" é o NOME (string), não um objeto.
  const p = (data?.produto && typeof data.produto === 'object' && data.produto)
    || (data?.product && typeof data.product === 'object' && data.product)
    || data;
  const rawName = (typeof data?.produto === 'string' && data.produto)
    || p?.nome || p?.name || p?.descricao || p?.description || '';
  if (!rawName || typeof rawName !== 'string') return null;
  const brand = p?.marca?.nome || p?.marca || p?.brand?.name || p?.brand || undefined;
  const category = p?.categoria?.nome || p?.categoria || p?.category?.name || p?.category || undefined;
  const imageUrl = p?.imagem_url || p?.foto || p?.imagem || p?.image || p?.imageUrl || p?.thumbnail || undefined;
  const now = new Date().toISOString();
  return {
    barcode, gtin: barcode, barcodeType: identifyBarcodeType(barcode),
    name: buildEnrichedProductName({ rawName, brand: typeof brand === 'string' ? brand : undefined }),
    brand: typeof brand === 'string' ? brand.trim() : undefined,
    category: typeof category === 'string' ? category.trim() : 'Geral',
    description: p?.descricao_completa || undefined,
    imageUrl: typeof imageUrl === 'string' ? imageUrl : undefined,
    source: 'si5_global',
    sourceProductUrl: p?.url || p?.link || `https://global.si5.com.br/produtos/${barcode}`,
    verified: true, lastExternalSyncAt: now, createdAt: now, updatedAt: now
  };
}

export async function lookupSi5Global(barcode: string): Promise<ProductCatalogDocument | null> {
  const clean = normalizeBarcode(barcode);
  const token = serverEnv('SI5_GLOBAL_API_TOKEN');
  if (!clean || !token) return null;
  try {
    const r = await fetch(`https://global.si5.com.br/api/produtos/${clean}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parseSi5Product(await r.json(), clean);
  } catch { return null; }
}

export function parseCosmosProduct(data: any, barcode: string): ProductCatalogDocument | null {
  const rawName = data?.description || data?.name || '';
  if (!rawName || typeof rawName !== 'string') return null;
  const brand = data?.brand?.name || undefined;
  const now = new Date().toISOString();
  return {
    barcode, gtin: barcode, barcodeType: identifyBarcodeType(barcode),
    name: buildEnrichedProductName({ rawName, brand }),
    brand: brand?.trim(),
    category: data?.gpc?.description || data?.category || 'Geral',
    description: undefined,
    size: typeof data?.net_weight === 'number' ? data.net_weight : undefined,
    unit: typeof data?.net_weight === 'number' ? 'g' : undefined,
    imageUrl: data?.thumbnail || undefined,
    source: 'cosmos',
    sourceProductUrl: `https://cosmos.bluesoft.com.br/produtos/${barcode}`,
    verified: true, lastExternalSyncAt: now, createdAt: now, updatedAt: now
  };
}

export async function lookupCosmos(barcode: string): Promise<ProductCatalogDocument | null> {
  const clean = normalizeBarcode(barcode);
  const token = serverEnv('COSMOS_API_TOKEN');
  if (!clean || !token) return null;
  try {
    const r = await fetch(`https://api.cosmos.bluesoft.com.br/gtins/${clean}.json`, {
      headers: { 'X-Cosmos-Token': token, 'User-Agent': 'Cosmos-API-Request', Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parseCosmosProduct(await r.json(), clean);
  } catch { return null; }
}
