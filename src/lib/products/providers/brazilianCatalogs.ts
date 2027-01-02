import { ProductCatalogDocument } from '../types';
import { identifyBarcodeType, normalizeBarcode } from '../barcode';
import { buildEnrichedProductName } from '../nameEnricher';

// Bases brasileiras com token GRATUITO (opcional), só no servidor:
// - SI5 Global: token grátis 30 consultas/dia (global.si5.com.br/login)
// - Bluesoft Cosmos: sem plano grátis p/ conta nova (token só se tiver)
// - PesquisaGTIN: plano Free 100 consultas/mês (pesquisagtin.com.br)
// - EAN-DB: 250 consultas grátis na conta (ean-db.com), JWT Bearer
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

export function parsePesquisaGtinProduct(data: any, barcode: string): ProductCatalogDocument | null {
  // Docs oficiais (pesquisagtin.com.br/docs): GET /v1/gtins/{gtin},
  // X-API-Key ou Bearer; devolve descrição, marca, origem, NCM, CEST e
  // peso bruto — sem foto. Sem imagem da fonte: imageUrl fica vazio,
  // nunca inventar imagem genérica.
  const p = data?.produto || data?.product || data?.data || data;
  const rawName = p?.descricao || p?.description || p?.product_name || p?.nome || p?.name || '';
  if (!rawName || typeof rawName !== 'string') return null;
  const brand = p?.marca?.nome || p?.marca || p?.brand?.name || p?.brand || undefined;
  const peso = p?.peso_bruto ?? p?.gross_weight ?? p?.peso ?? undefined;
  const now = new Date().toISOString();
  return {
    barcode, gtin: barcode, barcodeType: identifyBarcodeType(barcode),
    name: buildEnrichedProductName({ rawName, brand: typeof brand === 'string' ? brand : undefined }),
    brand: typeof brand === 'string' ? brand.trim() : undefined,
    category: 'Geral',
    size: typeof peso === 'number' ? peso : undefined,
    unit: typeof peso === 'number' ? 'g' : undefined,
    imageUrl: undefined,
    source: 'pesquisagtin',
    sourceProductUrl: `https://www.pesquisagtin.com.br/`,
    verified: true, lastExternalSyncAt: now, createdAt: now, updatedAt: now
  };
}

export async function lookupPesquisaGtin(barcode: string): Promise<ProductCatalogDocument | null> {
  const clean = normalizeBarcode(barcode);
  const token = serverEnv('PESQUISAGTIN_API_TOKEN');
  if (!clean || !token) return null;
  try {
    const r = await fetch(`https://api.pesquisagtin.com.br/v1/gtins/${clean}`, {
      headers: { 'X-API-Key': token, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parsePesquisaGtinProduct(await r.json(), clean);
  } catch { return null; }
}

function tituloLocalizado(titles: any): string | undefined {
  if (!titles || typeof titles !== 'object') return undefined;
  const v = titles.pt || titles['pt-BR'] || titles.en || Object.values(titles)[0];
  return typeof v === 'string' && v ? v : undefined;
}

export function parseEanDbProduct(data: any, barcode: string): ProductCatalogDocument | null {
  // Docs oficiais (ean-db.com/docs/productApi): GET /api/v2/product/{barcode}
  // com Authorization: Bearer JWT. Resposta { balance, product: { titles:
  // {en:...}, categories:[{titles}], manufacturer:{titles}, images:[{url,
  // isCatalog}] } }. Imagem só a da fonte; sem imagem, fica vazio.
  const p = data?.product || data;
  const rawName = tituloLocalizado(p?.titles) || '';
  if (!rawName) return null;
  const brand = tituloLocalizado(p?.manufacturer?.titles);
  const category = tituloLocalizado(p?.categories?.[0]?.titles) || 'Geral';
  const imgs = Array.isArray(p?.images) ? p.images.filter((i: any) => typeof i?.url === 'string') : [];
  const img = imgs.find((i: any) => i.isCatalog) || imgs[0];
  const now = new Date().toISOString();
  return {
    barcode, gtin: barcode, barcodeType: identifyBarcodeType(barcode),
    name: buildEnrichedProductName({ rawName, brand }),
    brand: brand?.trim(),
    category,
    imageUrl: img?.url || undefined,
    source: 'ean_db',
    sourceProductUrl: `https://ean-db.com/`,
    verified: true, lastExternalSyncAt: now, createdAt: now, updatedAt: now
  };
}

export async function lookupEanDb(barcode: string): Promise<ProductCatalogDocument | null> {
  const clean = normalizeBarcode(barcode);
  const token = serverEnv('EANDB_API_TOKEN');
  if (!clean || !token) return null;
  try {
    const r = await fetch(`https://ean-db.com/api/v2/product/${clean}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parseEanDbProduct(await r.json(), clean);
  } catch { return null; }
}
