import type { Request, Response } from 'express';

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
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
