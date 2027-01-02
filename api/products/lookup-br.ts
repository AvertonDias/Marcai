import type { Request, Response } from 'express';
import { lookupSi5Global, lookupCosmos } from '../../src/lib/products/providers/brazilianCatalogs';
import { normalizeBarcode, isValidBarcode } from '../../src/lib/products/barcode';

// Bases brasileiras com token gratuito opcional (SI5 Global / Cosmos).
// Token só em variável de ambiente do servidor. Sem token configurado,
// responde found:false e o app segue o fluxo normal. Cache em memória
// e limite simples por IP para não queimar a cota gratuita (30/dia SI5).
const cache = new Map<string, any>();
const hits = new Map<string, { count: number; resetAt: number }>();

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

  const doc = (await lookupSi5Global(barcode)) || (await lookupCosmos(barcode));
  const result = doc
    ? { found: true, source: doc.source, barcode, product: doc, candidates: [doc],
        sources: [{ source: doc.source, sourceLabel: doc.source === 'si5_global' ? 'SI5 Global (Brasil)' : 'Bluesoft Cosmos (Brasil)', found: true, name: doc.name, brand: doc.brand, category: doc.category, imageUrl: doc.imageUrl, syncAt: new Date().toISOString() }],
        confidence: 'HIGH', isConflict: false }
    : { found: false, barcode };
  if (doc) cache.set(barcode, result);
  return res.status(200).json(result);
}
