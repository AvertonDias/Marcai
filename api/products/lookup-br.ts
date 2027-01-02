import type { Request, Response } from 'express';

// Bases com token gratuito opcional, nesta ordem: SI5, Cosmos,
// PesquisaGTIN (Free 100/mês) e EAN-DB (250 grátis).
// Token só em variável de ambiente do servidor. Sem token configurado,
// responde found:false e o app segue o fluxo normal. Cache em memória
// e limite simples por IP para não queimar a cota gratuita (30/dia SI5).
//
// ATENÇÃO: esta rota é propositalmente autossuficiente, sem importar de
// src/. O projeto é ESM ("type": "module") e a função da Vercel quebra
// com FUNCTION_INVOCATION_FAILED ao importar arquivos sem extensão .js.
// A normalização aqui espelha src/lib/products/providers/brazilianCatalogs.ts
// (usado pelo server.ts); ao mudar um, confira o outro.
const cache = new Map<string, any>();
const hits = new Map<string, { count: number; resetAt: number }>();

function normalizeBarcode(value: string): string {
  return (value || '').replace(/\D/g, '').trim();
}

function isValidBarcode(barcode: string): boolean {
  if (!barcode || barcode.length < 8 || barcode.length > 14) return false;
  const digits = barcode.split('').map(Number);
  const check = digits.pop()!;
  let sum = 0;
  digits.reverse().forEach((d, i) => { sum += d * (i % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10 === check;
}

function barcodeType(barcode: string): string {
  return ({ 8: 'EAN8', 12: 'UPC', 13: 'EAN13', 14: 'GTIN14' } as Record<number, string>)[barcode.length] || 'UNKNOWN';
}

function baseDoc(barcode: string, source: string) {
  const now = new Date().toISOString();
  return {
    barcode, gtin: barcode, barcodeType: barcodeType(barcode), source,
    verified: true, lastExternalSyncAt: now, createdAt: now, updatedAt: now
  };
}

// Foto genérica do Unsplash nunca é foto do produto.
function cleanImageUrl(url: any): string | undefined {
  const clean = typeof url === 'string' ? url.trim() : '';
  if (!clean || clean.toLowerCase().includes('images.unsplash.com')) return undefined;
  return clean;
}

// Formato real da SI5 (OpenAPI global.si5.com.br/openapi.json):
// { codbar, produto: "Nome", marca: "MARCA", categoria, imagem_url, ... }
function parseSi5(data: any, barcode: string): any | null {
  const p = data && typeof data === 'object' ? data : null;
  if (!p) return null;
  const name = (typeof p.produto === 'string' && p.produto) || p.nome || p.name || '';
  if (!name || typeof name !== 'string') return null;
  return {
    ...baseDoc(barcode, 'si5_global'),
    name: name.trim(),
    brand: typeof p.marca === 'string' ? p.marca.trim() : undefined,
    category: typeof p.categoria === 'string' && p.categoria ? p.categoria.trim() : 'Geral',
    imageUrl: cleanImageUrl(p.imagem_url) || cleanImageUrl(p.foto),
    sourceProductUrl: `https://global.si5.com.br/produtos/${barcode}`
  };
}

function parseCosmos(data: any, barcode: string): any | null {
  const name = data?.description || data?.name || '';
  if (!name || typeof name !== 'string') return null;
  return {
    ...baseDoc(barcode, 'cosmos'),
    name: name.trim(),
    brand: typeof data?.brand?.name === 'string' ? data.brand.name.trim() : undefined,
    category: data?.gpc?.description || data?.category || 'Geral',
    size: typeof data?.net_weight === 'number' ? data.net_weight : undefined,
    unit: typeof data?.net_weight === 'number' ? 'g' : undefined,
    imageUrl: cleanImageUrl(data?.thumbnail),
    sourceProductUrl: `https://cosmos.bluesoft.com.br/produtos/${barcode}`
  };
}

async function lookupSi5(barcode: string): Promise<any | null> {
  const token = process.env.SI5_GLOBAL_API_TOKEN || '';
  if (!token) return null;
  try {
    const r = await fetch(`https://global.si5.com.br/api/produtos/${barcode}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parseSi5(await r.json(), barcode);
  } catch { return null; }
}

async function lookupCosmos(barcode: string): Promise<any | null> {
  const token = process.env.COSMOS_API_TOKEN || '';
  if (!token) return null;
  try {
    const r = await fetch(`https://api.cosmos.bluesoft.com.br/gtins/${barcode}.json`, {
      headers: { 'X-Cosmos-Token': token, 'User-Agent': 'Cosmos-API-Request', Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parseCosmos(await r.json(), barcode);
  } catch { return null; }
}

// PesquisaGTIN (docs pesquisagtin.com.br/docs): GET /v1/gtins/{gtin},
// X-API-Key; devolve descrição/marca/origem/NCM/CEST/peso, sem foto.
// Sem imagem da fonte, imageUrl fica vazio (nunca inventar genérica).
function parsePesquisaGtin(data: any, barcode: string): any | null {
  const p = data?.produto || data?.product || data?.data || data;
  const name = p?.descricao || p?.description || p?.product_name || p?.nome || p?.name || '';
  if (!name || typeof name !== 'string') return null;
  const brand = p?.marca?.nome || p?.marca || p?.brand?.name || p?.brand || undefined;
  const peso = p?.peso_bruto ?? p?.gross_weight ?? p?.peso ?? undefined;
  return {
    ...baseDoc(barcode, 'pesquisagtin'),
    name: name.trim(),
    brand: typeof brand === 'string' ? brand.trim() : undefined,
    category: 'Geral',
    size: typeof peso === 'number' ? peso : undefined,
    unit: typeof peso === 'number' ? 'g' : undefined,
    imageUrl: undefined,
    sourceProductUrl: 'https://www.pesquisagtin.com.br/'
  };
}

function tituloLocalizado(titles: any): string | undefined {
  if (!titles || typeof titles !== 'object') return undefined;
  const v = titles.pt || titles['pt-BR'] || titles.en || Object.values(titles)[0];
  return typeof v === 'string' && v ? v : undefined;
}

// EAN-DB (docs ean-db.com/docs/productApi): GET /api/v2/product/{barcode},
// Authorization: Bearer JWT; { balance, product: { titles, categories,
// manufacturer, images:[{url,isCatalog}] } }.
function parseEanDb(data: any, barcode: string): any | null {
  const p = data?.product || data;
  const name = tituloLocalizado(p?.titles) || '';
  if (!name) return null;
  const imgs = Array.isArray(p?.images) ? p.images.filter((i: any) => typeof i?.url === 'string') : [];
  const img = imgs.find((i: any) => i.isCatalog) || imgs[0];
  return {
    ...baseDoc(barcode, 'ean_db'),
    name: name.trim(),
    brand: tituloLocalizado(p?.manufacturer?.titles)?.trim(),
    category: tituloLocalizado(p?.categories?.[0]?.titles) || 'Geral',
    imageUrl: cleanImageUrl(img?.url),
    sourceProductUrl: 'https://ean-db.com/'
  };
}

async function lookupPesquisaGtin(barcode: string): Promise<any | null> {
  const token = process.env.PESQUISAGTIN_API_TOKEN || '';
  if (!token) return null;
  try {
    const r = await fetch(`https://api.pesquisagtin.com.br/v1/gtins/${barcode}`, {
      headers: { 'X-API-Key': token, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parsePesquisaGtin(await r.json(), barcode);
  } catch { return null; }
}

async function lookupEanDb(barcode: string): Promise<any | null> {
  const token = process.env.EANDB_API_TOKEN || '';
  if (!token) return null;
  try {
    const r = await fetch(`https://ean-db.com/api/v2/product/${barcode}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    return parseEanDb(await r.json(), barcode);
  } catch { return null; }
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') return res.status(405).json({ found: false });
  const barcode = normalizeBarcode(String(req.body?.barcode || ''));
  if (!barcode || !isValidBarcode(barcode)) return res.status(400).json({ found: false });
  if (cache.has(barcode)) return res.status(200).json(cache.get(barcode));

  const ip = String(req.headers?.['x-forwarded-for'] || 'local').split(',')[0].trim();
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt < now) hits.set(ip, { count: 1, resetAt: now + 60_000 });
  else if (++entry.count > 20) return res.status(429).json({ found: false, message: 'Muitas consultas, tente em instantes.' });

  const doc = (await lookupSi5(barcode)) || (await lookupCosmos(barcode)) || (await lookupPesquisaGtin(barcode)) || (await lookupEanDb(barcode));
  const result = doc
    ? { found: true, source: doc.source, barcode, product: doc, candidates: [doc],
        sources: [{ source: doc.source, sourceLabel: ({ si5_global: 'SI5 Global (Brasil)', cosmos: 'Bluesoft Cosmos (Brasil)', pesquisagtin: 'PesquisaGTIN (Brasil)', ean_db: 'EAN-DB' } as Record<string, string>)[doc.source] || 'Base de produtos', found: true, name: doc.name, brand: doc.brand, category: doc.category, imageUrl: cleanImageUrl(doc.imageUrl), syncAt: new Date().toISOString() }],
        confidence: 'HIGH', isConflict: false }
    : { found: false, barcode };
  if (doc) cache.set(barcode, result);
  return res.status(200).json(result);
}
