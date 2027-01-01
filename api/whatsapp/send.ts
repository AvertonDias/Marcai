import type { Request, Response } from 'express';
import { timingSafeEqual } from 'crypto';

// Mesma trava do server.ts: esta rota (Vercel) também exige o token do
// servidor (MARCAI_WHATSAPP_SERVER_TOKEN, variável de ambiente). Sem a
// variável, responde 503 (fechada) em vez de virar proxy aberto para
// qualquer URL. O app já manda o token do dono no cabeçalho
// x-marcai-server-token (serverTokenHeaders, só no aparelho dele);
// sem token válido, o app cai no link wa.me, sem inventar envio.
function hasValidServerToken(req: Request, res: Response): boolean {
  const expected = process.env.MARCAI_WHATSAPP_SERVER_TOKEN || '';
  if (!expected) {
    res.status(503).json({
      error: 'Servidor WhatsApp sem token configurado (MARCAI_WHATSAPP_SERVER_TOKEN). Rotas fechadas por segurança.'
    });
    return false;
  }
  const header = (name: string) =>
    String((req.headers?.[name] as string) || (typeof req.header === 'function' ? req.header(name) : '') || '');
  const provided = header('x-marcai-server-token') || header('authorization').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Token do servidor inválido ou ausente.' });
    return false;
  }
  return true;
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  if (!hasValidServerToken(req, res)) {
    return;
  }

  try {
    const { phone, message, apiUrl, apiToken, provider } = req.body || {};
    if (!phone || !message) {
      return res.status(400).json({ error: 'Telefone e mensagem são obrigatórios' });
    }

    if (!apiUrl) {
      return res.status(400).json({ error: 'URL da API do WhatsApp não configurada' });
    }

    const cleanPhone = String(phone).replace(/\D/g, '');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const isEvolution = provider === 'evolution' || apiUrl.includes('/message/sendText') || apiUrl.toLowerCase().includes('evolution');

    let bodyData: any = {};

    if (apiToken) {
      headers['apikey'] = apiToken;
      headers['Authorization'] = `Bearer ${apiToken}`;
    }
    bodyData = {
      number: cleanPhone,
      phone: cleanPhone,
      text: message,
      message: message
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyData)
    });

    const data = await response.json().catch(() => ({ status: response.status }));
    return res.status(response.status).json(data);
  } catch (error: any) {
    console.error('Send message error:', error);
    return res.status(500).json({ error: error?.message || 'Falha ao enviar mensagem' });
  }
}
