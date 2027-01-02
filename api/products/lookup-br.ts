import type { Request, Response } from 'express';

// Bases brasileiras com token gratuito opcional (SI5 Global / Cosmos).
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
    imageUrl: typeof p.imagem_url === 'string' ? p.imagem_url : (typeof p.foto === 'string' ? p.foto : undefined),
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
    imageUrl: typeof data?.thumbnail === 'string' ? data.thumbnail : undefined,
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

  const doc = (await lookupSi5(barcode)) || (await lookupCosmos(barcode));
  const result = doc
    ? { found: true, source: doc.source, barcode, product: doc, candidates: [doc],
        sources: [{ source: doc.source, sourceLabel: doc.source === 'si5_global' ? 'SI5 Global (Brasil)' : 'Bluesoft Cosmos (Brasil)', found: true, name: doc.name, brand: doc.brand, category: doc.category, imageUrl: doc.imageUrl, syncAt: new Date().toISOString() }],
        confidence: 'HIGH', isConflict: false }
    : { found: false, barcode };
  if (doc) cache.set(barcode, result);
  return res.status(200).json(result);
}
