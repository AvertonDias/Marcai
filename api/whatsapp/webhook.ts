import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
};

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const payload = req.body || {};

    let senderPhone = '';
    let messageText = '';
    let senderName = 'Cliente';
    let fromMe = false;
    let isGroup = false;

    // Check Evolution API structure
    if (payload.data && (payload.event === 'messages.upsert' || payload.data.key)) {
      const data = payload.data;
      fromMe = data.key?.fromMe || false;
      const remoteJid = data.key?.remoteJid || '';
      isGroup = remoteJid.includes('@g.us');
      senderPhone = remoteJid.split('@')[0].split(':')[0] || '';
      senderName = data.pushName || 'Cliente';

      const msgObj = data.message || {};
      messageText = msgObj.conversation || msgObj.extendedTextMessage?.text || msgObj.imageMessage?.caption || msgObj.videoMessage?.caption || '';
    } else {
      isGroup = payload.isGroup || payload.group || false;
      fromMe = payload.fromMe || payload.isMe || false;
      senderPhone = payload.phone || payload.connectedPhone || payload.senderPhone || payload.participant || '';
      messageText = payload.text?.message || payload.text || payload.body || payload.message || '';
      senderName = payload.senderName || payload.pushName || 'Cliente';
    }

    if (isGroup || fromMe) {
      return res.status(200).json({ status: 'ignored', reason: 'group or self message' });
    }

    if (!messageText || !senderPhone) {
      return res.status(200).json({ status: 'ignored', reason: 'missing text or phone' });
    }

    const customApiUrl = (req.query.apiUrl as string) || process.env.WHATSAPP_API_URL || '';
    const customApiToken = (req.query.apiToken as string) || process.env.WHATSAPP_API_TOKEN || '';
    const provider = (req.query.provider as string) || 'evolution';

    const ai = getGeminiClient();
    let replyText = '';

    if (ai) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.6-flash',
          contents: `Mensagem recebida do cliente (${senderName}): "${messageText}"`,
          config: {
            systemInstruction: `Você é a assistente virtual inteligente e acolhedora do "Studio Bella & Estilo - Salão & Barber Club".
Seu objetivo é responder dúvidas de clientes no WhatsApp de forma rápida, simpática, profissional e concisa.

Informações sobre o salão:
- Endereço: Av. Paulista, 1200 - Sala 42, Bela Vista, São Paulo - SP
- Horário de Atendimento: Terça a Sábado das 09:00 às 20:00
- Serviços Principais: Corte Masculino/Feminino, Barba, Coloração/Luzes, Manicure/Pedicure, Sobrancelhas, Hidratação.
- Agendamento Online: Os clientes podem agendar diretamente pelo aplicativo.
- Pagamento: Aceitamos PIX (com QR Code automático), Cartões de Crédito/Débito e Dinheiro.

Regras de resposta:
1. Seja sempre educado e acolhedor (use emojis adequados como ✨, ✂️, 💅, 😊).
2. Responda de forma sucinta e direta para leitura em celular.
3. Se quiser agendar, oriente o cliente a usar o link do aplicativo.`
          }
        });

        replyText = response.text || '';
      } catch (geminiError) {
        console.error('Gemini processing error:', geminiError);
        replyText = `Olá, ${senderName}! ✨ Obrigado por entrar em contato com o salão. Como podemos ajudar você hoje?`;
      }
    } else {
      replyText = `Olá, ${senderName}! ✨ Obrigado pela mensagem. Em breve nossa equipe responderá você. Para agendar online agora, acesse nosso aplicativo!`;
    }

    if (replyText && customApiUrl) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customApiToken) {
        headers['apikey'] = customApiToken;
        headers['Authorization'] = `Bearer ${customApiToken}`;
      }
      const bodyData = {
        number: senderPhone.replace(/\D/g, ''),
        phone: senderPhone.replace(/\D/g, ''),
        text: replyText,
        message: replyText
      };

      await fetch(customApiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyData)
      });
    }

    return res.status(200).json({
      status: 'success',
      replied: true,
      sender: senderPhone,
      replyText
    });
  } catch (error) {
    console.error('Webhook handler error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
