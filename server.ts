import express, { type Request, type Response, type NextFunction } from 'express';
import { timingSafeEqual } from 'crypto';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  Browsers,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import { initializeApp as initializeAdminApp, cert, applicationDefault, getApps as getAdminApps } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';

import { lookupProductByBarcode } from './src/lib/products/lookup';
import {
  normalizeBarcode,
  identifyBarcodeType,
  isValidBarcode,
} from './src/lib/products/barcode';
import { searchProductsByKeyword } from './src/lib/products/search';
import { POPULAR_BRAZILIAN_PRODUCTS } from './src/lib/products/popularCatalog';
import { buildEnrichedProductName } from './src/lib/products/nameEnricher';
import { getDefaultProductImageUrl } from './src/lib/products/consolidation';
import { ProductType, StockMovementType } from './src/lib/products/types';

const app = express();

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

app.disable('x-powered-by');
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Rotas do WhatsApp exigem token do servidor (variável de ambiente
// MARCAI_WHATSAPP_SERVER_TOKEN, nunca no código). Sem token configurado
// no servidor, as rotas ficam fechadas (503) em vez de abertas.
function requireWhatsAppServerToken(req: Request, res: Response, next: NextFunction) {
  const expected = process.env.MARCAI_WHATSAPP_SERVER_TOKEN || '';
  if (!expected) {
    return res.status(503).json({
      error: 'Servidor WhatsApp sem token configurado (MARCAI_WHATSAPP_SERVER_TOKEN). Rotas fechadas por segurança.'
    });
  }
  const provided = String(
    req.header('x-marcai-server-token') ||
    (req.header('authorization') || '').replace(/^Bearer\s+/i, '') ||
    ''
  );
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Token do servidor inválido ou ausente.' });
  }
  return next();
}
app.use(
  ['/api/whatsapp/send', '/api/whatsapp/status', '/api/whatsapp/qr', '/api/whatsapp/pair-code', '/api/whatsapp/logout', '/api/push/send'],
  requireWhatsAppServerToken
);

// ============================================================
// CONFIGURAÇÕES
// ============================================================

const WHATSAPP_AUTH_DIR =
  process.env.WHATSAPP_AUTH_DIR ||
  path.join(process.cwd(), 'baileys_auth_info');

const GEMINI_MODEL =
  process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const GEMINI_VISION_MODEL =
  process.env.GEMINI_VISION_MODEL || GEMINI_MODEL;

const MAX_RECONNECT_ATTEMPTS = 10;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanPhoneNumber(value: unknown): string {
  let phone = String(value || '').replace(/\D/g, '');

  // Brasil: adiciona DDI quando o número vier sem 55.
  if (phone && !phone.startsWith('55') && phone.length <= 11) {
    phone = `55${phone}`;
  }

  return phone;
}

function extractJson(text: string): string {
  let value = String(text || '').trim();

  if (value.includes('```')) {
    const match = value.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (match) value = match[1].trim();
  }

  const objectMatch = value.match(/\{[\s\S]*\}/);
  return objectMatch ? objectMatch[0] : value;
}

// ============================================================
// WHATSAPP / BAILEYS
// ============================================================

type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'qr_ready'
  | 'connected';

let waSocket: any = null;
let isConnected = false;
let connectionStatus: ConnectionStatus = 'disconnected';
let lastError: string | null = null;
let qrCode: string | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let reconnectAttempts = 0;
let socketGeneration = 0;
let socketStarting = false;

function resetWhatsAppState() {
  isConnected = false;
  connectionStatus = 'disconnected';
  qrCode = null;
}

function getWhatsAppStatus() {
  const user = waSocket?.user || null;

  return {
    connected: isConnected && connectionStatus === 'connected',
    connectionStatus,
    registered: Boolean(user),
    userPhone: user?.id
      ? String(user.id).split(':')[0].split('@')[0]
      : null,
    hasQr: Boolean(qrCode),
    lastError,
  };
}

function scheduleWhatsAppReconnect() {
  if (reconnectTimer || connectionStatus === 'connected') return;

  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    lastError =
      'Número máximo de tentativas automáticas de reconexão atingido.';
    return;
  }

  reconnectAttempts += 1;

  const delay = Math.min(5000 * reconnectAttempts, 30000);

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;

    try {
      await getOrCreateWASocket();
    } catch (error: any) {
      lastError =
        error?.message || 'Falha ao reconectar o WhatsApp.';
      scheduleWhatsAppReconnect();
    }
  }, delay);
}

async function getOrCreateWASocket() {
  if (waSocket && (connectionStatus === 'connecting' ||
      connectionStatus === 'qr_ready' ||
      connectionStatus === 'connected')) {
    return waSocket;
  }

  if (socketStarting) {
    // Evita criar dois sockets simultaneamente.
    for (let i = 0; i < 50; i++) {
      await sleep(100);
      if (waSocket) return waSocket;
    }
  }

  socketStarting = true;
  const currentGeneration = ++socketGeneration;

  try {
    connectionStatus = 'connecting';
    lastError = null;

    fs.mkdirSync(WHATSAPP_AUTH_DIR, { recursive: true });

    const { state, saveCreds } =
      await useMultiFileAuthState(WHATSAPP_AUTH_DIR);

    const sock = makeWASocket({
      logger: pino({ level: 'silent' }),
      auth: state,
      browser: Browsers.ubuntu('Chrome'),
      printQRInTerminal: false,
      markOnlineOnConnect: true,
      syncFullHistory: false,
      connectTimeoutMs: 60_000,
      defaultQueryTimeoutMs: 60_000,
    });

    waSocket = sock;

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update: any) => {
      // Ignora eventos de uma geração antiga do socket.
      if (currentGeneration !== socketGeneration) return;

      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        qrCode = qr;
        connectionStatus = 'qr_ready';
        isConnected = false;
        lastError = null;
      }

      if (connection === 'open') {
        console.log('[WhatsApp] Conexão aberta.');
        isConnected = true;
        connectionStatus = 'connected';
        qrCode = null;
        lastError = null;
        reconnectAttempts = 0;
      }

      if (connection === 'close') {
        const statusCode =
          lastDisconnect?.error?.output?.statusCode ??
          lastDisconnect?.error?.statusCode;

        const loggedOut =
          statusCode === DisconnectReason.loggedOut;

        const shouldReconnect = !loggedOut;

        console.warn(
          `[WhatsApp] Conexão encerrada. status=${statusCode ?? 'unknown'} reconnect=${shouldReconnect}`
        );

        isConnected = false;
        connectionStatus = 'disconnected';
        qrCode = null;

        if (waSocket === sock) {
          waSocket = null;
        }

        if (loggedOut) {
          lastError =
            'WhatsApp desconectado. É necessário parear novamente.';
        } else {
          lastError =
            lastDisconnect?.error?.message ||
            'Conexão do WhatsApp encerrada.';
          if (shouldReconnect) scheduleWhatsAppReconnect();
        }
      }
    });

    return sock;
  } catch (error: any) {
    resetWhatsAppState();
    lastError =
      error?.message || 'Falha ao iniciar o WhatsApp.';
    throw error;
  } finally {
    socketStarting = false;
  }
}

async function sendWhatsAppMessage(
  phone: string,
  message: string
) {
  const cleanPhone = cleanPhoneNumber(phone);

  if (!cleanPhone) {
    throw new Error('Número de telefone inválido.');
  }

  if (!message?.trim()) {
    throw new Error('Mensagem vazia.');
  }

  const sock = waSocket || await getOrCreateWASocket();

  if (!sock || !isConnected || connectionStatus !== 'connected') {
    throw new Error('WhatsApp não está conectado.');
  }

  const jid = `${cleanPhone}@s.whatsapp.net`;

  await sock.sendMessage(jid, {
    text: message.trim(),
  });

  return {
    success: true,
    phone: cleanPhone,
  };
}

// ============================================================
// GEMINI
// ============================================================

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) return null;

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'marcai-app',
      },
    },
  });
}

const SALON_SYSTEM_INSTRUCTION = `
Você é a assistente virtual inteligente e acolhedora de um salão de beleza e barbearia.

Seu objetivo é responder clientes no WhatsApp de forma rápida, simpática,
profissional e concisa.

Regras:
1. Responda em português do Brasil.
2. Use emojis com moderação, como ✨, ✂️, 💅 e 😊.
3. Nunca invente preços, promoções, horários, serviços ou informações.
4. Se o cliente quiser agendar, explique que pode usar o sistema de agendamento
   online ou peça serviço, profissional e dia desejados.
5. Se não tiver uma informação, diga claramente que a equipe pode confirmar.
6. Mantenha respostas curtas e fáceis de ler no celular.
`;

async function generateWhatsAppReply(
  senderName: string,
  messageText: string
): Promise<string> {
  const ai = getGeminiClient();

  if (!ai) {
    return `Olá, ${senderName}! ✨ Obrigado por entrar em contato. Como podemos ajudar você hoje?`;
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents:
        `Mensagem recebida do cliente (${senderName}): "${messageText}"`,
      config: {
        systemInstruction:
          process.env.SALON_AI_INSTRUCTION ||
          SALON_SYSTEM_INSTRUCTION,
      },
    });

    return (
      response.text?.trim() ||
      `Olá, ${senderName}! ✨ Como podemos ajudar você hoje?`
    );
  } catch (error: any) {
    console.error('[Gemini] Erro:', error);

    return `Olá, ${senderName}! ✨ Obrigado por entrar em contato. Como podemos ajudar você hoje?`;
  }
}

// ============================================================
// HEALTH
// ============================================================

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    whatsapp: getWhatsAppStatus(),
  });
});

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    whatsapp: getWhatsAppStatus(),
  });
});

// ============================================================
// WHATSAPP WEBHOOK
// ============================================================

app.post('/api/whatsapp/webhook', async (req, res) => {
  try {
    const payload = req.body || {};

    console.log(
      '[WhatsApp Webhook]',
      JSON.stringify(payload).slice(0, 10000)
    );

    let senderPhone = '';
    let messageText = '';
    let senderName = 'Cliente';
    let fromMe = false;
    let isGroup = false;

    // Evolution API / mensagens.upsert
    if (
      payload.data &&
      (payload.event === 'messages.upsert' ||
        payload.data.key)
    ) {
      const data = payload.data;

      fromMe = Boolean(data.key?.fromMe);

      const remoteJid =
        data.key?.remoteJid || '';

      isGroup = remoteJid.includes('@g.us');

      senderPhone =
        remoteJid
          .split('@')[0]
          .split(':')[0] || '';

      senderName =
        data.pushName ||
        data.key?.pushName ||
        'Cliente';

      const msgObj = data.message || {};

      messageText =
        msgObj.conversation ||
        msgObj.extendedTextMessage?.text ||
        msgObj.imageMessage?.caption ||
        msgObj.videoMessage?.caption ||
        '';
    } else {
      isGroup = Boolean(
        payload.isGroup ||
        payload.group
      );

      fromMe = Boolean(
        payload.fromMe ||
        payload.isMe
      );

      senderPhone =
        payload.phone ||
        payload.connectedPhone ||
        payload.senderPhone ||
        payload.participant ||
        '';

      messageText =
        payload.text?.message ||
        payload.text ||
        payload.body ||
        payload.message ||
        '';

      senderName =
        payload.senderName ||
        payload.pushName ||
        'Cliente';
    }

    if (isGroup || fromMe) {
      return res.status(200).json({
        status: 'ignored',
        reason: 'group_or_self_message',
      });
    }

    senderPhone = cleanPhoneNumber(senderPhone);
    messageText = String(messageText || '').trim();

    if (!messageText || !senderPhone) {
      return res.status(200).json({
        status: 'ignored',
        reason: 'missing_text_or_phone',
      });
    }

    const replyText = await generateWhatsAppReply(
      senderName,
      messageText
    );

    // Se apiUrl for informado, mantém compatibilidade com Evolution API.
    // Caso contrário, usa o Baileys conectado diretamente.
    const customApiUrl =
      String(req.query.apiUrl || '') ||
      process.env.WHATSAPP_API_URL ||
      '';

    const customApiToken =
      String(req.query.apiToken || '') ||
      process.env.WHATSAPP_API_TOKEN ||
      '';

    let sent = false;
    let sendProvider = 'baileys';

    if (replyText) {
      if (customApiUrl) {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (customApiToken) {
          headers.apikey = customApiToken;
          headers.Authorization =
            `Bearer ${customApiToken}`;
        }

        const response = await fetch(customApiUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            number: senderPhone,
            phone: senderPhone,
            text: replyText,
            message: replyText,
          }),
        });

        if (!response.ok) {
          const errorBody =
            await response.text().catch(() => '');

          throw new Error(
            `API WhatsApp retornou ${response.status}: ${errorBody}`
          );
        }

        sent = true;
        sendProvider = 'external_api';
      } else if (isConnected) {
        await sendWhatsAppMessage(
          senderPhone,
          replyText
        );

        sent = true;
      }
    }

    return res.status(200).json({
      status: 'success',
      replied: Boolean(replyText),
      sent,
      sendProvider,
      sender: senderPhone,
      replyText,
    });
  } catch (error: any) {
    console.error(
      '[API /api/whatsapp/webhook] Error:',
      error
    );

    return res.status(500).json({
      error:
        error?.message ||
        'Erro interno no webhook do WhatsApp.',
    });
  }
});

// ============================================================
// WEB PUSH (app fechado) — VAPID só por ambiente
// ============================================================
app.post('/api/push/send', async (req, res) => {
  const publicKey = process.env.VITE_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY || '';
  const subject = process.env.VAPID_SUBJECT || '';
  if (!publicKey || !privateKey || !subject) {
    return res.status(503).json({ error: 'Push não configurado no servidor (VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY/VAPID_SUBJECT).' });
  }
  const { subscriptions, title, body, url } = req.body || {};
  if (!Array.isArray(subscriptions) || subscriptions.length === 0 || !title) {
    return res.status(400).json({ error: 'subscriptions e title são obrigatórios.' });
  }
  try {
    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails(subject, publicKey, privateKey);
    const payload = JSON.stringify({ title, body: body || '', data: { url: url || '/' } });
    const results = await Promise.allSettled(
      subscriptions.slice(0, 50).map((sub: any) => webpush.sendNotification(sub, payload))
    );
    const sent = results.filter((r) => r.status === 'fulfilled').length;
    return res.json({ ok: true, sent, failed: results.length - sent });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Erro ao enviar push.' });
  }
});

// ============================================================
// WHATSAPP SEND
// ============================================================

app.post('/api/whatsapp/send', async (req, res) => {
  try {
    const {
      phone,
      message,
      apiUrl,
      apiToken,
    } = req.body || {};

    if (!phone || !message) {
      return res.status(400).json({
        error:
          'Telefone e mensagem são obrigatórios.',
      });
    }

    const externalUrl =
      apiUrl ||
      process.env.WHATSAPP_API_URL ||
      '';

    const externalToken =
      apiToken ||
      process.env.WHATSAPP_API_TOKEN ||
      '';

    // Compatibilidade com Evolution API ou outro provedor.
    if (externalUrl) {
      const cleanPhone = cleanPhoneNumber(phone);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (externalToken) {
        headers.apikey = externalToken;
        headers.Authorization =
          `Bearer ${externalToken}`;
      }

      const response = await fetch(externalUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          number: cleanPhone,
          phone: cleanPhone,
          text: String(message),
          message: String(message),
        }),
      });

      const data =
        await response.json().catch(() => ({
          status: response.status,
        }));

      return res.status(response.status).json(data);
    }

    const result = await sendWhatsAppMessage(
      String(phone),
      String(message)
    );

    return res.status(200).json(result);
  } catch (error: any) {
    console.error(
      '[API /api/whatsapp/send] Error:',
      error
    );

    return res.status(500).json({
      error:
        error?.message ||
        'Falha ao enviar mensagem.',
    });
  }
});

// ============================================================
// WHATSAPP STATUS
// ============================================================

app.get('/api/whatsapp/status', (_req, res) => {
  return res.status(200).json(
    getWhatsAppStatus()
  );
});

// ============================================================
// WHATSAPP QR CODE
// ============================================================

app.get('/api/whatsapp/qr', (_req, res) => {
  if (connectionStatus === 'connected') {
    return res.status(200).json({
      connected: true,
      connectionStatus: 'connected',
      qr: null,
    });
  }

  return res.status(200).json({
    connected: false,
    connectionStatus,
    qr: qrCode,
    lastError,
  });
});

// ============================================================
// WHATSAPP PAIRING CODE
// ============================================================

app.post('/api/whatsapp/pair-code', async (req, res) => {
  try {
    const rawPhone = req.body?.phone;

    if (!rawPhone) {
      return res.status(400).json({
        error:
          'Número de telefone é obrigatório.',
      });
    }

    const cleanPhone =
      cleanPhoneNumber(rawPhone);

    if (
      !cleanPhone ||
      cleanPhone.length < 12 ||
      cleanPhone.length > 15
    ) {
      return res.status(400).json({
        error:
          'Número de telefone inválido. Informe DDD e número.',
      });
    }

    const sock =
      waSocket || await getOrCreateWASocket();

    // Se já está conectado, não gera código novamente.
    if (
      isConnected &&
      connectionStatus === 'connected'
    ) {
      return res.status(200).json({
        status: 'already_registered',
        phone: cleanPhone,
        pairingCode: null,
        connected: true,
        message:
          'WhatsApp já está conectado.',
      });
    }

    if (
      !sock ||
      typeof sock.requestPairingCode !== 'function'
    ) {
      return res.status(503).json({
        error:
          'O socket do WhatsApp não oferece suporte ao código de pareamento.',
      });
    }

    // O socket precisa estar inicializado antes do pedido.
    await sleep(1500);

    let code: string;

    try {
      code =
        await sock.requestPairingCode(
          cleanPhone
        );
    } catch (error: any) {
      console.error(
        '[WhatsApp] Pairing code error:',
        error
      );

      return res.status(503).json({
        error:
          'Não foi possível gerar o código de pareamento.',
        details:
          error?.message ||
          String(error),
      });
    }

    if (!code) {
      return res.status(503).json({
        error:
          'O WhatsApp não retornou um código de pareamento.',
      });
    }

    const normalizedCode =
      String(code).replace(/\s/g, '');

    const formattedCode =
      normalizedCode.length === 8
        ? `${normalizedCode.slice(0, 4)}-${normalizedCode.slice(4)}`
        : normalizedCode;

    return res.status(200).json({
      status: 'success',
      phone: cleanPhone,
      pairingCode: formattedCode,
      connected: false,
      message:
        'Código de pareamento gerado com sucesso.',
    });
  } catch (error: any) {
    console.error(
      '[API /api/whatsapp/pair-code] Error:',
      error
    );

    return res.status(503).json({
      error:
        'Não foi possível gerar o código de pareamento.',
      details:
        error?.message ||
        String(error),
    });
  }
});

// ============================================================
// WHATSAPP LOGOUT
// ============================================================

app.post('/api/whatsapp/logout', async (_req, res) => {
  try {
    if (waSocket) {
      try {
        await waSocket.logout();
      } catch {
        // O socket pode já estar desconectado.
      }
    }

    socketGeneration++;
    waSocket = null;
    resetWhatsAppState();
    reconnectAttempts = 0;

    return res.status(200).json({
      success: true,
      status: 'logged_out',
    });
  } catch (error: any) {
    return res.status(500).json({
      error:
        error?.message ||
        'Erro ao desconectar WhatsApp.',
    });
  }
});

// ============================================================
// FIRESTORE PERSISTENCE & PRODUCT CACHE
// ============================================================

let firestoreDb: any = null;

// Acesso ao Firestore SOMENTE via Admin SDK com conta de serviço.
// Credencial vem de variável de ambiente do servidor, nunca do código:
// - FIREBASE_SERVICE_ACCOUNT_JSON: JSON da conta de serviço (conteúdo), ou
// - GOOGLE_APPLICATION_CREDENTIALS: caminho do arquivo JSON no servidor.
// Sem credencial, a persistência fica DESLIGADA (fail-closed): o servidor
// e as rotas do WhatsApp continuam de pé, mas nada é gravado/lido no
// Firestore. Não há retorno ao SDK de cliente sem login.
try {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '';
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || '';
  if (serviceAccountJson || credentialsPath) {
    const credential = serviceAccountJson
      ? cert(JSON.parse(serviceAccountJson))
      : applicationDefault();
    const adminApp = getAdminApps().length > 0
      ? getAdminApps()[0]
      : initializeAdminApp({ credential }, 'marcai-server');
    // Banco nomeado opcional (mesmo id usado pelo app, se configurado).
    const databaseId = process.env.FIRESTORE_DATABASE_ID || '';
    firestoreDb = databaseId
      ? getAdminFirestore(adminApp, databaseId)
      : getAdminFirestore(adminApp);
    console.log('[Firestore Server] Admin SDK conectado (conta de serviço).');
  } else {
    console.warn(
      '[Firestore Server] Sem credencial de conta de serviço ' +
      '(FIREBASE_SERVICE_ACCOUNT_JSON ou GOOGLE_APPLICATION_CREDENTIALS): ' +
      'persistência de produtos/estoque/catálogo DESLIGADA. ' +
      'Servidor e WhatsApp seguem funcionando.'
    );
  }
} catch (error: any) {
  firestoreDb = null;
  console.warn('[Firestore Server] Falha ao inicializar Admin SDK; persistência desligada:', error?.message);
}

function getFirestoreCollection(establishmentId: string, colName: string) {
  if (!firestoreDb) return null;
  const isDemo = !establishmentId || establishmentId === 'demo' || establishmentId === 'default';
  if (isDemo) {
    return firestoreDb.collection('demo_data').doc('demo').collection(colName);
  }
  return firestoreDb.collection('salons').doc(establishmentId).collection(colName);
}

function getFirestoreDoc(establishmentId: string, colName: string, docId: string) {
  if (!firestoreDb) return null;
  const isDemo = !establishmentId || establishmentId === 'demo' || establishmentId === 'default';
  if (isDemo) {
    return firestoreDb.collection('demo_data').doc('demo').collection(colName).doc(docId);
  }
  return firestoreDb.collection('salons').doc(establishmentId).collection(colName).doc(docId);
}

async function persistProductToFirestore(establishmentId: string, product: any) {
  if (!firestoreDb) return;
  try {
    const docRef = getFirestoreDoc(establishmentId, 'products', product.barcode || product.id);
    if (docRef) {
      await docRef.set(JSON.parse(JSON.stringify(product)), { merge: true });
    }
  } catch (error: any) {
    console.error(`[Firestore Server] Erro ao persistir produto ${product.barcode}:`, error?.message);
  }
}

async function persistStockMovementToFirestore(establishmentId: string, movement: any) {
  if (!firestoreDb) return;
  try {
    const docRef = getFirestoreDoc(establishmentId, 'stockTransactions', movement.id);
    if (docRef) {
      await docRef.set(JSON.parse(JSON.stringify(movement)), { merge: true });
    }
  } catch (error: any) {
    console.error(`[Firestore Server] Erro ao persistir movimentação ${movement.id}:`, error?.message);
  }
}

async function loadProductsFromFirestore(establishmentId: string): Promise<any[]> {
  if (!firestoreDb) return [];
  try {
    const colRef = getFirestoreCollection(establishmentId, 'products');
    if (!colRef) return [];
    const snap = await colRef.get();
    const products: any[] = [];
    snap.forEach((d) => {
      products.push(d.data());
    });
    return products;
  } catch (error: any) {
    console.error(`[Firestore Server] Erro ao carregar produtos de ${establishmentId}:`, error?.message);
    return [];
  }
}

async function loadStockMovementsFromFirestore(establishmentId: string): Promise<any[]> {
  if (!firestoreDb) return [];
  try {
    const colRef = getFirestoreCollection(establishmentId, 'stockTransactions');
    if (!colRef) return [];
    const snap = await colRef.get();
    const movements: any[] = [];
    snap.forEach((d) => {
      movements.push(d.data());
    });
    movements.sort((a, b) => {
      const timeA = new Date(a.createdAt || a.date || 0).getTime();
      const timeB = new Date(b.createdAt || b.date || 0).getTime();
      return timeB - timeA;
    });
    return movements;
  } catch (error: any) {
    console.error(`[Firestore Server] Erro ao carregar movimentações de ${establishmentId}:`, error?.message);
    return [];
  }
}

async function serverFirestoreCatalogFetcher(barcode: string): Promise<any | null> {
  if (!firestoreDb) return null;
  try {
    const clean = String(barcode || '').trim();
    if (!clean) return null;

    // 1. Direct document check in catalog
    const catalogDocRef = firestoreDb.collection('catalog').doc(clean);
    const snap = await catalogDocRef.get();
    if (snap.exists) {
      return snap.data();
    }

    // 2. Direct document check in demo/default products
    const prodDocRef = getFirestoreDoc('default', 'products', clean);
    if (prodDocRef) {
      const prodSnap = await prodDocRef.get();
      if (prodSnap.exists) {
        const p = prodSnap.data() as any;
        return {
          barcode: clean,
          gtin: clean,
          barcodeType: 'EAN13',
          name: p.name,
          brand: p.brand,
          category: p.category,
          description: p.description,
          imageUrl: p.imageUrl || getDefaultProductImageUrl(p.category, p.name),
          source: 'user_products',
          verified: true,
          confidence: 'HIGH',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    }
  } catch (error: any) {
    console.warn('[Firestore Server] Error in catalog fetcher:', error?.message);
  }
  return null;
}

async function serverFirestoreCatalogSaver(docData: any): Promise<void> {
  if (!firestoreDb || !docData?.barcode) return;
  try {
    const docRef = firestoreDb.collection('catalog').doc(String(docData.barcode).trim());
    await docRef.set(JSON.parse(JSON.stringify(docData)), { merge: true });
  } catch (error: any) {
    console.warn('[Firestore Server] Error in catalog saver:', error?.message);
  }
}

// In-Memory Fast Acceleration Cache (backed by Firestore)
const serverProductStore =
  new Map<string, any>();

const serverStockMovementsStore =
  new Map<string, any[]>();

// POST /api/products/lookup
app.post('/api/products/lookup', async (req, res) => {
  try {
    const clean = normalizeBarcode(
      String(req.body?.barcode || '')
    );

    if (!clean) {
      return res.status(400).json({
        found: false,
        barcode: '',
        message:
          'Código de barras inválido ou não informado.',
      });
    }

    // Centralized lookup: Firestore first, then local cache fallback, and Google/Gemini only if not found
    const result =
      await lookupProductByBarcode(clean, serverFirestoreCatalogFetcher, serverFirestoreCatalogSaver);

    // Guarantee imageUrl in response
    if (result && result.product && !result.product.imageUrl) {
      result.product.imageUrl = getDefaultProductImageUrl(result.product.category, result.product.name);
    }

    return res.status(200).json(result);
  } catch (error: any) {
    console.error(
      '[API /api/products/lookup] Error:',
      error
    );

    return res.status(500).json({
      found: false,
      barcode:
        req.body?.barcode || '',
      message:
        'Erro interno ao consultar catálogo de produtos.',
    });
  }
});

// GET /api/products/search
app.get('/api/products/search', async (req, res) => {
  try {
    const q = String(
      req.query.q || ''
    ).trim();

    if (!q || q.length < 2) {
      return res.status(200).json({
        results: [],
      });
    }

    const results =
      await searchProductsByKeyword(q);

    return res.status(200).json({
      results,
    });
  } catch (error: any) {
    console.error(
      '[API /api/products/search] Error:',
      error
    );

    return res.status(500).json({
      results: [],
      error: error?.message,
    });
  }
});

// ============================================================
// OPEN BEAUTY / OPEN FOOD FACTS
// ============================================================

async function fetchOpenBeautyFacts(
  barcode: string
): Promise<any | null> {
  const cleanBarcode =
    barcode.replace(/\D/g, '');

  if (!cleanBarcode) return null;

  const urls = [
    `https://world.openbeautyfacts.org/api/v0/product/${cleanBarcode}.json`,
    `https://world.openfoodfacts.org/api/v0/product/${cleanBarcode}.json`,
  ];

  try {
    for (const url of urls) {
      const response = await fetch(url, {
        headers: {
          'User-Agent':
            'MarciApp/1.0 (product-catalog)',
        },
      });

      if (!response.ok) continue;

      const data =
        await response.json();

      if (
        !data ||
        data.status !== 1 ||
        !data.product
      ) {
        continue;
      }

      const p = data.product;

      const name =
        p.product_name ||
        p.product_name_pt ||
        p.generic_name ||
        '';

      if (!name) continue;

      let size: number | undefined;
      let unit = 'un';

      const quantity =
        String(p.quantity || '')
          .toLowerCase();

      const match =
        quantity.match(
          /([\d,.]+)\s*(ml|g|l|kg|un)/i
        );

      if (match) {
        size =
          Number(
            match[1]
              .replace(',', '.')
          ) || undefined;

        unit = match[2] || 'un';
      }

      return {
        barcode: cleanBarcode,
        name,
        brand:
          p.brands ||
          p.brand_owner ||
          '',
        category:
          p.categories ||
          'Estética & Cosméticos',
        description:
          p.ingredients_text ||
          p.generic_name ||
          'Produto catalogado em base aberta.',
        size,
        unit,
        imageUrl:
          p.image_url ||
          p.image_front_url ||
          '',
      };
    }
  } catch (error) {
    console.warn(
      '[OpenBeautyFacts] Error:',
      error
    );
  }

  return null;
}

// ============================================================
// WEB LOOKUP + GEMINI SEARCH GROUNDING
// ============================================================

app.post('/api/products/web-lookup', async (req, res) => {
  try {
    const barcode = normalizeBarcode(
      req.body?.barcode || ''
    );

    if (!barcode) {
      return res.status(400).json({
        found: false,
        message:
          'Código de barras inválido.',
      });
    }

    if (!isValidBarcode(barcode)) {
      return res.status(200).json({
        found: false,
        barcode,
        message:
          'Código de barras com checksum inválido ou formato incorreto.',
      });
    }

    // 1. Centralized lookup: Firestore first
    const firestoreFound = await serverFirestoreCatalogFetcher(barcode);
    if (firestoreFound && firestoreFound.name) {
      const finalImageUrl = firestoreFound.imageUrl || getDefaultProductImageUrl(firestoreFound.category, firestoreFound.name);
      const productObj = {
        ...firestoreFound,
        barcode,
        imageUrl: finalImageUrl,
        verified: true,
      };

      return res.status(200).json({
        found: true,
        verified: true,
        confidence: 1,
        verificationMethod: 'firestore_database',
        source: firestoreFound.source || 'catalog',
        product: productObj,
        products: [productObj],
      });
    }

    // 2. Local fallback: Catálogo brasileiro local & cache em memória
    if (
      POPULAR_BRAZILIAN_PRODUCTS[barcode]
    ) {
      const p =
        POPULAR_BRAZILIAN_PRODUCTS[
          barcode
        ];
      const finalImageUrl = p.imageUrl || getDefaultProductImageUrl(p.category, p.name);

      const catalogDoc = {
        barcode,
        name: p.name,
        brand: p.brand,
        category: p.category,
        size: p.size,
        unit: p.unit,
        description: p.description,
        imageUrl: finalImageUrl,
        verified: true,
      };

      // Persist into Firestore catalog
      await serverFirestoreCatalogSaver(catalogDoc);

      return res.status(200).json({
        found: true,
        verified: true,
        confidence: 1,
        verificationMethod:
          'catalog_match',
        source: 'catalog',
        product: catalogDoc,
        products: [catalogDoc],
      });
    }

    // 3. Bases abertas estruturadas (Open Beauty Facts)
    const openBeautyProduct =
      await fetchOpenBeautyFacts(barcode);

    if (openBeautyProduct) {
      openBeautyProduct.name =
        buildEnrichedProductName({
          rawName:
            openBeautyProduct.name,
          brand:
            openBeautyProduct.brand,
          category:
            openBeautyProduct.category,
          size:
            openBeautyProduct.size,
          unit:
            openBeautyProduct.unit,
          description:
            openBeautyProduct.description,
        });

      openBeautyProduct.imageUrl =
        openBeautyProduct.imageUrl ||
        getDefaultProductImageUrl(openBeautyProduct.category, openBeautyProduct.name);

      openBeautyProduct.verified = true;

      // Persist into Firestore catalog
      await serverFirestoreCatalogSaver(openBeautyProduct);

      return res.status(200).json({
        found: true,
        verified: true,
        confidence: 1,
        verificationMethod:
          'exact_barcode_match',
        source: 'open_beauty_facts',
        product:
          openBeautyProduct,
        products: [
          openBeautyProduct,
        ],
      });
    }

    // 4. Google Search + Gemini (Apenas se NÃO encontrado no Firestore ou Cache)
    const ai = getGeminiClient();

    if (!ai) {
      return res.status(200).json({
        found: false,
        message:
          'IA não configurada no servidor.',
      });
    }

    const prompt = `
Você é especialista em EAN, GTIN, cosméticos,
produtos de salão, perfumaria e cuidados pessoais no Brasil.

Pesquise na web e identifique rigorosamente o produto
correspondente ao código:

"${barcode}"

REGRAS OBRIGATÓRIAS:
1. Nunca associe produto ao código apenas por semelhança.
2. O EAN/GTIN "${barcode}" precisa aparecer explicitamente
   em uma fonte encontrada pela pesquisa.
3. Se a fonte mostrar apenas um produto parecido sem o
   código "${barcode}", considere a evidência insuficiente.
4. Não invente, adivinhe ou complete EAN.
5. Se não existir evidência explícita, retorne found=false.
6. A confiança deve refletir a força da evidência.
7. Retorne apenas JSON válido.

Formato quando encontrado:
{
  "found": true,
  "confidence": 0.95,
  "verificationMethod": "google_search_grounding",
  "products": [
    {
      "name": "Nome Comercial Exato",
      "brand": "Marca",
      "category": "Cabelo & Tratamento",
      "description": "Descrição baseada na fonte",
      "size": 300,
      "unit": "ml"
    }
  ]
}

Quando não encontrado:
{
  "found": false
}
`;

    let aiResponse: any = null;

    try {
      aiResponse =
        await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType:
              'application/json',
            tools: [
              {
                googleSearch: {},
              },
            ],
          },
        });
    } catch (error: any) {
      console.error(
        '[web-lookup] Gemini error:',
        error
      );

      return res.status(200).json({
        found: false,
        message:
          'Não foi possível consultar a pesquisa web da IA neste momento.',
      });
    }

    const text =
      extractJson(
        aiResponse?.text || ''
      );

    if (!text) {
      return res.status(200).json({
        found: false,
      });
    }

    try {
      const parsed =
        JSON.parse(text);

      const rawProducts =
        Array.isArray(parsed.products)
          ? parsed.products
          : [];

      if (
        !parsed.found ||
        rawProducts.length === 0
      ) {
        return res.status(200).json({
          found: false,
        });
      }

      const confidence =
        typeof parsed.confidence === 'number'
          ? Math.max(
              0,
              Math.min(
                1,
                parsed.confidence
              )
            )
          : 0;

      if (confidence < 0.60) {
        return res.status(200).json({
          found: false,
          message:
            'Produto encontrado, mas a evidência não atingiu o nível mínimo de confiança.',
        });
      }

      const products =
        rawProducts.map(
          (p: any) => {
            const enrichedName = buildEnrichedProductName({
              rawName: p.name,
              brand: p.brand,
              category: p.category,
              size: p.size,
              unit: p.unit,
              description: p.description,
            });
            const imageUrl = p.imageUrl || getDefaultProductImageUrl(p.category, enrichedName);

            return {
              barcode,
              name: enrichedName,
              brand: p.brand || '',
              category: p.category || 'Geral',
              size:
                typeof p.size === 'number'
                  ? p.size
                  : undefined,
              unit:
                p.unit || 'un',
              description:
                p.description || '',
              imageUrl,
              verified: false,
              confidence,
              source:
                'google_search',
              discoveredBy:
                'gemini',
              verificationMethod:
                parsed.verificationMethod ||
                'google_search_grounding',
            };
          }
        );

      if (products.length > 0) {
        // Cache found Google/Gemini product into Firestore
        await serverFirestoreCatalogSaver(products[0]);
      }

      return res.status(200).json({
        found: true,
        verified: false,
        confidence,
        source: 'google_search',
        discoveredBy: 'gemini',
        verificationMethod:
          parsed.verificationMethod ||
          'google_search_grounding',
        product: products[0],
        products,
      });
    } catch (error) {
      console.warn(
        '[web-lookup] JSON parse error:',
        error
      );

      return res.status(200).json({
        found: false,
      });
    }
  } catch (error: any) {
    console.error(
      '[API /api/products/web-lookup] Error:',
      error
    );

    return res.status(200).json({
      found: false,
      error: error?.message,
    });
  }
});

// ============================================================
// SCAN IMAGE / GEMINI VISION
// ============================================================

app.post('/api/products/scan-image', async (req, res) => {
  try {
    const {
      imageBase64,
      mimeType = 'image/jpeg',
    } = req.body || {};

    if (!imageBase64) {
      return res.status(400).json({
        found: false,
        message:
          'Nenhuma imagem fornecida.',
      });
    }

    const ai = getGeminiClient();

    if (!ai) {
      return res.status(503).json({
        found: false,
        message:
          'Serviço de IA não configurado no servidor.',
      });
    }

    const cleanData =
      String(imageBase64).includes(',')
        ? String(imageBase64).split(',')[1]
        : String(imageBase64);

    const cleanMime =
      String(mimeType)
        .toLowerCase()
        .includes('png')
        ? 'image/png'
        : 'image/jpeg';

    const prompt = `
Você é um especialista em visão computacional, reconhecimento de produtos e leitura de códigos de barras (EAN/GTIN).

Analise atentamente a foto enviada pelo usuário. A foto pode ser de:
A) Um CÓDIGO DE BARRAS (com ou sem números legíveis embaixo);
B) A FRENTE / RÓTULO / EMBALAGEM de um produto cosmético, beleza, cuidados pessoais, higiene ou conveniência (ex: frasco de shampoo, pomada modeladora, esmalte, tintura, máscara, sérum, etc.);
C) Uma combinação de ambos.

Instruções rigorosas:
1. Tente identificar primeiro se há um código de barras visível (EAN-13, EAN-8, UPC, Code 128, etc.). Se os números estiverem nítidos ou decodificáveis, extraia-os.
2. Identifique o produto pelo rótulo, embalagem, logotipo da marca e textos visíveis:
   - Marca (ex: Loreal, Truss, Wella, Natura, Granado, Clear, Haskell, Bozzano, etc.)
   - Nome completo e variante comercial (ex: "Shampoo Anticaspa Clear Men Limpeza Profunda 400ml", "Pomada Modeladora Efeito Matte 100g", "Máscara Reconstrutora Uso Obrigatório")
   - Categoria provável ("Cabelo", "Barba", "Unhas", "Skincare", "Estética", "Acessórios", etc.)
   - Descrição breve do produto
   - Tamanho / Volume e unidade (ex: size: 400, unit: "ml" ou size: 100, unit: "g")
   - Se houver código de barras impresso e legível, informe em "barcode". Se NÃO houver código de barras visível ou legível, deixe "barcode" vazio ("") ou null.
3. NUNCA invente dígitos aleatórios de código de barras se não estiverem na imagem.
4. Responda SEMPRE com found: true se você conseguiu identificar o PRODUTO ou o CÓDIGO.
5. Retorne ESTRITAMENTE em formato JSON.

Formato JSON esperado em caso de identificação:
{
  "found": true,
  "barcode": "7891234567890",
  "barcodeType": "EAN13",
  "name": "Nome comercial completo do produto",
  "brand": "Marca identificada",
  "category": "Cabelo",
  "description": "Descrição detalhada do produto e indicação de uso",
  "size": 400,
  "unit": "ml",
  "confidence": 0.95
}

Se a foto estiver completamente preta, ilegível ou sem nenhum produto/código reconhecível:
{
  "found": false,
  "message": "Não foi possível identificar o produto ou código na imagem. Tente tirar a foto com melhor iluminação e foco no rótulo."
}
`;

    let aiResponse: any = null;
    let lastError: any = null;

    const models = [
      GEMINI_VISION_MODEL,
      'gemini-2.5-flash',
    ].filter(
      (value, index, array) =>
        value &&
        array.indexOf(value) === index
    );

    for (const model of models) {
      try {
        aiResponse =
          await ai.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    inlineData: {
                      data: cleanData,
                      mimeType: cleanMime,
                    },
                  },
                  {
                    text: prompt,
                  },
                ],
              },
            ],
            config: {
              responseMimeType:
                'application/json',
            },
          });

        if (aiResponse?.text) break;
      } catch (error: any) {
        lastError = error;
        await sleep(300);
      }
    }

    if (!aiResponse?.text) {
      const message =
        String(
          lastError?.message ||
          lastError ||
          ''
        ).toLowerCase();

      const rateLimited =
        message.includes('429') ||
        message.includes('quota') ||
        message.includes('rate');

      return res.status(200).json({
        found: false,
        message: rateLimited
          ? 'Limite temporário da IA atingido. Tente novamente em instantes.'
          : 'Não foi possível processar a imagem com a IA.',
      });
    }

    try {
      const parsed =
        JSON.parse(
          extractJson(
            aiResponse.text
          )
        );

      if (
        !parsed ||
        !parsed.found
      ) {
        return res.status(200).json({
          found: false,
          message:
            parsed?.message ||
            'Código de barras não identificado.',
        });
      }

      const detectedBarcode =
        normalizeBarcode(
          parsed.barcode || ''
        );

      const now =
        new Date().toISOString();

      const productDoc = {
        barcode:
          detectedBarcode ||
          `PRD-${Date.now()
            .toString()
            .slice(-8)}`,
        gtin:
          detectedBarcode,
        barcodeType:
          parsed.barcodeType ||
          (detectedBarcode
            ? identifyBarcodeType(
                detectedBarcode
              )
            : 'UNKNOWN'),
        name:
          parsed.name ||
          'Produto identificado',
        brand:
          parsed.brand || '',
        category:
          parsed.category ||
          'Geral',
        description:
          parsed.description ||
          '',
        size:
          typeof parsed.size === 'number'
            ? parsed.size
            : undefined,
        unit:
          parsed.unit || 'un',
        imageUrl: '',
        source:
          'gemini_ai',
        verified:
          Boolean(detectedBarcode),
        createdAt: now,
        updatedAt: now,
      };

      return res.status(200).json({
        found: true,
        barcode:
          detectedBarcode || '',
        source:
          'gemini_ai',
        product: productDoc,
        message:
          detectedBarcode
            ? `Código ${detectedBarcode} lido com sucesso pela IA.`
            : 'Produto identificado visualmente.',
      });
    } catch (error) {
      console.warn(
        '[scan-image] JSON parse error:',
        error
      );

      return res.status(200).json({
        found: false,
        message:
          'A IA retornou uma resposta que não pôde ser interpretada.',
      });
    }
  } catch (error: any) {
    console.error(
      '[API /api/products/scan-image] Error:',
      error
    );

    return res.status(200).json({
      found: false,
      message:
        'Erro temporário ao processar a imagem.',
    });
  }
});

// ============================================================
// CREATE PRODUCT
// ============================================================

app.post('/api/products/create', async (req, res) => {
  try {
    const {
      barcode,
      establishmentId = 'default',
      salePrice,
      costPrice,
      stock = 0,
      minimumStock = 2,
      productType = 'RETAIL',
      supplierId = null,
      customName = null,
      catalogData = {},
      userId = 'admin',
    } = req.body || {};

    const cleanBarcode =
      normalizeBarcode(
        String(barcode || '')
      );

    if (!cleanBarcode) {
      return res.status(400).json({
        error:
          'Código de barras é obrigatório.',
      });
    }

    const productKey =
      `${establishmentId}:${cleanBarcode}`;

    if (
      serverProductStore.has(
        productKey
      )
    ) {
      return res.status(409).json({
        error:
          'Este produto já está cadastrado neste estabelecimento.',
        barcode:
          cleanBarcode,
      });
    }

    const now =
      new Date().toISOString();

    const initialQty =
      Math.max(
        0,
        Number(stock) || 0
      );

    const newProduct = {
      id: cleanBarcode,
      barcode:
        cleanBarcode,
      sku: cleanBarcode,
      catalogProductId:
        cleanBarcode,
      productType:
        (productType as ProductType) ||
        'RETAIL',
      name:
        catalogData.name ||
        customName ||
        'Produto sem nome',
      brand:
        catalogData.brand || '',
      category:
        catalogData.category ||
        'Estética & Cosméticos',
      description:
        catalogData.description || '',
      imageUrl:
        catalogData.imageUrl || '',
      sellingPrice:
        Number(salePrice) || 0,
      salePrice:
        Number(salePrice) || 0,
      costPrice:
        costPrice !== undefined
          ? Number(costPrice)
          : 0,
      stock:
        initialQty,
      minStockAlert:
        Math.max(
          0,
          Number(minimumStock) || 0
        ),
      minimumStock:
        Math.max(
          0,
          Number(minimumStock) || 0
        ),
      active: true,
      supplierId:
        supplierId || undefined,
      customName:
        customName || undefined,
      catalog: {
        barcode:
          cleanBarcode,
        name:
          catalogData.name ||
          customName ||
          'Produto sem nome',
        brand:
          catalogData.brand || '',
        category:
          catalogData.category ||
          'Estética & Cosméticos',
        size:
          catalogData.size,
        unit:
          catalogData.unit || 'un',
        imageUrl:
          catalogData.imageUrl || '',
        source:
          catalogData.source ||
          'manual',
        verified:
          Boolean(
            catalogData.verified
          ),
        createdAt: now,
        updatedAt: now,
      },
      createdBy:
        userId,
      updatedBy:
        userId,
      createdAt: now,
      updatedAt: now,
    };

    serverProductStore.set(
      productKey,
      newProduct
    );

    // Persistir no Firestore
    await persistProductToFirestore(establishmentId, newProduct);

    if (initialQty > 0) {
      const movement = {
        id:
          `mov-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
        productId:
          cleanBarcode,
        productName:
          newProduct.name,
        barcode:
          cleanBarcode,
        type:
          'IN' as StockMovementType,
        quantity:
          initialQty,
        previousStock: 0,
        newStock:
          initialQty,
        date:
          now,
        note:
          'Estoque inicial / cadastro de produto',
        reason:
          'Estoque inicial / cadastro de produto',
        userId,
        createdAt:
          now,
      };

      const movements =
        serverStockMovementsStore.get(
          establishmentId
        ) || [];

      movements.unshift(
        movement
      );

      serverStockMovementsStore.set(
        establishmentId,
        movements
      );

      // Persistir movimentação no Firestore
      await persistStockMovementToFirestore(establishmentId, movement);
    }

    return res.status(201).json({
      success: true,
      product:
        newProduct,
    });
  } catch (error: any) {
    console.error(
      '[API /api/products/create] Error:',
      error
    );

    return res.status(500).json({
      error:
        error?.message ||
        'Falha ao cadastrar produto.',
    });
  }
});

// ============================================================
// STOCK MOVEMENT
// ============================================================

app.post('/api/products/stock', async (req, res) => {
  try {
    const {
      barcode,
      establishmentId = 'default',
      type = 'IN',
      quantity = 1,
      reason = '',
      userId = 'admin',
    } = req.body || {};

    const cleanBarcode =
      normalizeBarcode(
        String(barcode || '')
      );

    if (!cleanBarcode) {
      return res.status(400).json({
        error:
          'Código de barras inválido.',
      });
    }

    const allowedTypes =
      new Set([
        'IN',
        'OUT',
        'LOSS',
        'ADJUSTMENT',
        'RETURN',
      ]);

    if (!allowedTypes.has(type)) {
      return res.status(400).json({
        error:
          'Tipo de movimentação inválido.',
      });
    }

    const productKey =
      `${establishmentId}:${cleanBarcode}`;

    let product =
      serverProductStore.get(
        productKey
      );

    if (!product) {
      // Tentar carregar do Firestore
      const firestoreProducts = await loadProductsFromFirestore(establishmentId);
      const found = firestoreProducts.find(
        (p) => (p.barcode === cleanBarcode || p.id === cleanBarcode || p.sku === cleanBarcode)
      );
      if (found) {
        product = found;
        serverProductStore.set(productKey, product);
      }
    }

    if (!product) {
      return res.status(404).json({
        error:
          'Produto não encontrado no estabelecimento.',
      });
    }

    const currentStock =
      Number(product.stock) || 0;

    const rawQty =
      Number(quantity);

    if (!Number.isFinite(rawQty)) {
      return res.status(400).json({
        error:
          'Quantidade inválida.',
      });
    }

    const qty =
      Math.abs(rawQty);

    let nextStock =
      currentStock;

    if (
      type === 'IN' ||
      type === 'RETURN'
    ) {
      nextStock =
        currentStock + qty;
    } else if (
      type === 'OUT' ||
      type === 'LOSS'
    ) {
      if (
        currentStock < qty
      ) {
        return res.status(400).json({
          error:
            `Estoque insuficiente. Atual: ${currentStock}; solicitado: ${qty}.`,
        });
      }

      nextStock =
        currentStock - qty;
    } else if (
      type === 'ADJUSTMENT'
    ) {
      nextStock =
        Math.max(0, rawQty);
    }

    const now =
      new Date().toISOString();

    product.stock =
      nextStock;
    product.updatedAt =
      now;
    product.updatedBy =
      userId;

    serverProductStore.set(
      productKey,
      product
    );

    // Persistir produto atualizado no Firestore
    await persistProductToFirestore(establishmentId, product);

    const movement = {
      id:
        `mov-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,
      productId:
        cleanBarcode,
      productName:
        product.name || 'Produto',
      barcode:
        cleanBarcode,
      type:
        type as StockMovementType,
      quantity:
        type === 'ADJUSTMENT'
          ? Math.abs(
              nextStock -
              currentStock
            )
          : qty,
      previousStock:
        currentStock,
      newStock:
        nextStock,
      date:
        now,
      reason:
        reason ||
        (
          type === 'IN'
            ? 'Entrada de estoque'
            : type === 'OUT'
            ? 'Saída de estoque'
            : type === 'LOSS'
            ? 'Perda'
            : type === 'RETURN'
            ? 'Devolução'
            : 'Ajuste de inventário'
        ),
      note:
        reason ||
        (
          type === 'IN'
            ? 'Entrada de estoque'
            : type === 'OUT'
            ? 'Saída de estoque'
            : type === 'LOSS'
            ? 'Perda'
            : type === 'RETURN'
            ? 'Devolução'
            : 'Ajuste de inventário'
        ),
      userId,
      createdAt:
        now,
    };

    const movements =
      serverStockMovementsStore.get(
        establishmentId
      ) || [];

    movements.unshift(
      movement
    );

    serverStockMovementsStore.set(
      establishmentId,
      movements
    );

    // Persistir movimentação no Firestore
    await persistStockMovementToFirestore(establishmentId, movement);

    return res.status(200).json({
      success: true,
      previousStock:
        currentStock,
      newStock:
        nextStock,
      movement,
    });
  } catch (error: any) {
    console.error(
      '[API /api/products/stock] Error:',
      error
    );

    return res.status(500).json({
      error:
        error?.message ||
        'Erro ao movimentar estoque.',
    });
  }
});

// ============================================================
// LIST PRODUCTS
// ============================================================

app.get('/api/products', async (req, res) => {
  try {
    const establishmentId =
      String(
        req.query.establishmentId ||
        'default'
      );

    // 1. Tentar buscar direto do Firestore
    const firestoreProducts = await loadProductsFromFirestore(establishmentId);
    const firestoreMovements = await loadStockMovementsFromFirestore(establishmentId);

    // Atualizar cache em memória com os dados do Firestore
    if (firestoreProducts.length > 0) {
      for (const prod of firestoreProducts) {
        const key = `${establishmentId}:${prod.barcode || prod.id || prod.sku}`;
        serverProductStore.set(key, prod);
      }
    }
    if (firestoreMovements.length > 0) {
      serverStockMovementsStore.set(establishmentId, firestoreMovements);
    }

    // 2. Se o Firestore retornou dados, responder com eles
    if (firestoreProducts.length > 0 || firestoreMovements.length > 0) {
      return res.status(200).json({
        products: firestoreProducts,
        movements: firestoreMovements,
        source: 'firestore',
      });
    }

    // 3. Fallback para cache em memória caso o Firestore esteja vazio
    const products: any[] = [];
    for (
      const [key, value]
      of serverProductStore.entries()
    ) {
      if (
        key.startsWith(
          `${establishmentId}:`
        )
      ) {
        products.push(value);
      }
    }

    const movements =
      serverStockMovementsStore.get(
        establishmentId
      ) || [];

    return res.status(200).json({
      products,
      movements,
      source: 'memory_cache',
    });
  } catch (error: any) {
    console.error('[API /api/products] Error:', error);
    return res.status(500).json({
      products: [],
      movements: [],
      error: error?.message,
    });
  }
});

// ============================================================
// FRONTEND / VITE
// ============================================================

async function startServer() {
  const isProduction =
    process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vite =
      await createViteServer({
        server: {
          middlewareMode: true,
        },
        appType: 'spa',
      });

    app.use(
      vite.middlewares
    );
  } else {
    const distPath =
      path.join(
        process.cwd(),
        'dist'
      );

    if (
      fs.existsSync(distPath)
    ) {
      app.use(
        express.static(
          distPath
        )
      );

      // SPA fallback compatível com Express 4.
      app.get(
        '*',
        (_req, res) => {
          res.sendFile(
            path.join(
              distPath,
              'index.html'
            )
          );
        }
      );
    } else {
      console.warn(
        `[Server] Diretório de produção não encontrado: ${distPath}`
      );
    }
  }

  const server =
    app.listen(
      PORT,
      HOST,
      () => {
        console.log(
          `[Server] Rodando em http://${HOST}:${PORT}`
        );
        console.log(
          `[Server] Ambiente: ${
            process.env.NODE_ENV ||
            'development'
          }`
        );
        console.log(
          `[Server] WhatsApp auth: ${WHATSAPP_AUTH_DIR}`
        );
      }
    );

  server.on(
    'error',
    (error: any) => {
      console.error(
        '[Server] Erro:',
        error
      );
      process.exit(1);
    }
  );

  // Inicia WhatsApp sem impedir o servidor HTTP de subir.
  try {
    await getOrCreateWASocket();
  } catch (error: any) {
    console.error(
      '[WhatsApp] Falha na inicialização:',
      error
    );
  }
}

startServer().catch(
  (error) => {
    console.error(
      '[Server] Falha fatal:',
      error
    );
    process.exit(1);
  }
);
