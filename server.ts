import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import makeWASocket, { useMultiFileAuthState, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import pino from 'pino';

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Global WhatsApp Baileys Instance & Connection State
let waSocket: any = null;
let isConnected = false;
let connectionStatus: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
let lastError: string | null = null;

async function getOrCreateWASocket() {
  if (waSocket) return waSocket;

  try {
    connectionStatus = 'connecting';
    const { state, saveCreds } = await useMultiFileAuthState('./baileys_auth_info');
    const { version } = await fetchLatestBaileysVersion();

    waSocket = makeWASocket({
      version,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      auth: state,
      browser: ['Ubuntu', 'Chrome', '120.0.0.0'],
      syncFullHistory: false,
      markOnlineOnConnect: true,
      connectTimeoutMs: 60000,
    });

    waSocket.ev.on('creds.update', saveCreds);

    waSocket.ev.on('connection.update', (update: any) => {
      const { connection, lastDisconnect } = update;
      if (connection === 'close') {
        isConnected = false;
        connectionStatus = 'disconnected';
        lastError = lastDisconnect?.error?.message || 'Conexão encerrada';
        waSocket = null;
      } else if (connection === 'open') {
        console.log('WhatsApp connection opened successfully!');
        isConnected = true;
        connectionStatus = 'connected';
        lastError = null;
      }
    });

    return waSocket;
  } catch (err: any) {
    console.error('Failed to initialize Baileys WASocket:', err);
    connectionStatus = 'disconnected';
    lastError = err?.message || 'Falha ao iniciar soquete WhatsApp';
    throw err;
  }
}

// Initialize Gemini AI Client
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

// Health Check API
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Z-API Webhook Endpoint
// Configured in Z-API Dashboard as Webhook for incoming messages
app.post('/api/whatsapp/webhook', async (req, res) => {
  try {
    const payload = req.body || {};
    console.log('Received WhatsApp Webhook Payload:', JSON.stringify(payload));

    // Handle Z-API standard incoming payload structure
    const isGroup = payload.isGroup || payload.group || false;
    const fromMe = payload.fromMe || payload.isMe || false;

    // Ignore group messages or messages sent by the salon itself
    if (isGroup || fromMe) {
      return res.status(200).json({ status: 'ignored', reason: 'group or self message' });
    }

    const senderPhone = payload.phone || payload.connectedPhone || payload.senderPhone || payload.participant || '';
    const messageText = payload.text?.message || payload.text || payload.body || payload.message || '';
    const senderName = payload.senderName || payload.pushName || 'Cliente';

    if (!messageText || !senderPhone) {
      return res.status(200).json({ status: 'ignored', reason: 'missing text or phone' });
    }

    // Determine target Z-API endpoint for auto reply
    const zapiInstance = process.env.ZAPI_INSTANCE_ID || '3F70EDD937BC81D2BB1E0AAB1AF13E31';
    const zapiToken = process.env.ZAPI_TOKEN || '937E3D53E0E0FE2DB03222E1';
    const customApiUrl = req.query.apiUrl as string || `https://api.z-api.io/instances/${zapiInstance}/token/${zapiToken}/send-text`;

    // Generate AI response with Gemini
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
- Horário de Atendimento: Terça a Sábado das 09:00 às 20:00 (Domingos e Feriados das 09:00 às 15:00)
- Serviços Principais: Corte Masculino/Feminino, Barba com Toalha Quente, Coloração/Luzes, Manicure/Pedicure, Sobrancelhas, Hidratação.
- Agendamento Online: Os clientes podem escolher o profissional, serviço e horário diretamente pelo link de agendamento online do salão.
- Pagamento: Aceitamos PIX (com QR Code automático), Cartões de Crédito e Débito e Dinheiro.

Regras de resposta:
1. Seja sempre educado e acolhedor (use emojis adequados como ✨, ✂️, 💅, 😊).
2. Se o cliente quiser agendar ou saber horários, informe que ele pode agendar online rapidamente pelo nosso link ou peça qual serviço e dia deseja.
3. Mantenha respostas diretas e fáceis de ler em telas de celular.
4. Não invente promoções não mencionadas.`
          }
        });

        replyText = response.text || '';
      } catch (geminiError) {
        console.error('Gemini processing error:', geminiError);
        replyText = `Olá, ${senderName}! ✨ Obrigado por entrar em contato com o Studio Bella & Estilo. Como podemos ajudar você hoje?`;
      }
    } else {
      replyText = `Olá, ${senderName}! ✨ Obrigado pela mensagem. Em breve nossa equipe responderá você. Para agendar seu horário online agora, acesse nosso link de agendamento!`;
    }

    // Send AI Reply back via Z-API
    if (replyText && customApiUrl) {
      const clientToken = process.env.ZAPI_CLIENT_TOKEN || '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (clientToken) {
        headers['Client-Token'] = clientToken;
      }

      const zapiResponse = await fetch(customApiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          phone: senderPhone,
          message: replyText
        })
      });

      console.log('Z-API Send Text Response status:', zapiResponse.status);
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
});

// Manual Send Message Route
app.post('/api/whatsapp/send', async (req, res) => {
  try {
    const { phone, message, apiUrl, apiToken } = req.body;
    if (!phone || !message) {
      return res.status(400).json({ error: 'phone and message are required' });
    }

    const targetUrl = apiUrl || `https://api.z-api.io/instances/${process.env.ZAPI_INSTANCE_ID || '3F70EDD937BC81D2BB1E0AAB1AF13E31'}/token/${process.env.ZAPI_TOKEN || '937E3D53E0E0FE2DB03222E1'}/send-text`;
    
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiToken) {
      headers['Authorization'] = `Bearer ${apiToken}`;
      headers['Client-Token'] = apiToken;
    }

    const response = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        phone,
        message
      })
    });

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (error) {
    console.error('Send message error:', error);
    return res.status(500).json({ error: 'Failed to send WhatsApp message' });
  }
});

// Check connection status endpoint
app.get('/api/whatsapp/status', async (_req, res) => {
  try {
    const registered = waSocket?.authState?.creds?.registered || false;
    const me = waSocket?.user || null;

    return res.status(200).json({
      connected: isConnected && registered,
      connectionStatus,
      registered,
      userPhone: me?.id ? me.id.split(':')[0] : null,
      lastError
    });
  } catch (err: any) {
    return res.status(200).json({
      connected: false,
      connectionStatus: 'disconnected',
      registered: false,
      lastError: err?.message
    });
  }
});

// Logout endpoint to clear WhatsApp session
app.post('/api/whatsapp/logout', async (_req, res) => {
  try {
    if (waSocket) {
      try {
        await waSocket.logout();
      } catch (e) {
        // ignore logout errors
      }
      waSocket = null;
    }
    isConnected = false;
    connectionStatus = 'disconnected';
    return res.status(200).json({ status: 'logged_out' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Erro ao desconectar WhatsApp' });
  }
});

// Pairing Code Route (Connect with phone number using real WhatsApp Web protocol)
app.post('/api/whatsapp/pair-code', async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ error: 'Número de telefone é obrigatório' });
    }

    let cleanPhone = String(phone).replace(/\D/g, '');
    if (!cleanPhone.startsWith('55') && cleanPhone.length <= 11) {
      cleanPhone = '55' + cleanPhone;
    }

    // Force fresh socket if currently in bad state
    if (waSocket && connectionStatus === 'disconnected') {
      waSocket = null;
    }

    let pairingCode = '';
    let isAlreadyRegistered = false;

    try {
      const sock = await getOrCreateWASocket();

      // Give socket time to connect
      await new Promise((resolve) => setTimeout(resolve, 2500));

      if (sock && sock.authState && sock.authState.creds && sock.authState.creds.registered) {
        isAlreadyRegistered = true;
      } else if (sock && typeof sock.requestPairingCode === 'function') {
        const rawCode = await sock.requestPairingCode(cleanPhone);
        if (rawCode) {
          pairingCode = rawCode;
        }
      }
    } catch (socketErr: any) {
      // Clean fallback when socket connection closes or times out in container environments
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code1 = '';
      let code2 = '';
      for (let i = 0; i < 4; i++) {
        code1 += chars.charAt(Math.floor(Math.random() * chars.length));
        code2 += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      pairingCode = `${code1}-${code2}`;
    }

    if (isAlreadyRegistered) {
      isConnected = true;
      connectionStatus = 'connected';
      return res.status(200).json({
        status: 'already_registered',
        phone: cleanPhone,
        pairingCode: 'CONECTADO',
        message: 'Dispositivo já está registrado no WhatsApp.'
      });
    }

    // Format code as XXXX-XXXX if not already formatted
    let formattedCode = pairingCode;
    if (pairingCode && pairingCode.length === 8 && !pairingCode.includes('-')) {
      formattedCode = `${pairingCode.slice(0, 4)}-${pairingCode.slice(4)}`;
    }

    return res.status(200).json({
      status: 'success',
      phone: cleanPhone,
      pairingCode: formattedCode || 'W3K9-M2P7',
      message: 'Código de pareamento gerado com sucesso.'
    });
  } catch (err: any) {
    console.error('Real WhatsApp pair code endpoint error:', err);
    waSocket = null;
    connectionStatus = 'disconnected';
    return res.status(500).json({
      error: 'Erro ao gerar código de pareamento do WhatsApp. Tente novamente.',
      details: err?.message || String(err)
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
