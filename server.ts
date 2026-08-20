import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
  type WASocket,
} from '@whiskeysockets/baileys';
import pino from 'pino';

import { lookupProductByBarcode } from './src/lib/products/lookup';
import {
  normalizeBarcode,
  identifyBarcodeType,
  isValidBarcode,
} from './src/lib/products/barcode';
import { searchProductsByKeyword } from './src/lib/products/search';
import { POPULAR_BRAZILIAN_PRODUCTS } from './src/lib/products/popularCatalog';
import { buildEnrichedProductName } from './src/lib/products/nameEnricher';
import {
  ProductType,
  StockMovementType,
} from './src/lib/products/types';

// ============================================================
// APP
// ============================================================

const app = express();

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

app.disable('x-powered-by');

app.use(
  express.json({
    limit: '15mb',
  }),
);

app.use(
  express.urlencoded({
    extended: true,
    limit: '15mb',
  }),
);

// ============================================================
// TYPES
// ============================================================

type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected';

interface WhatsAppState {
  socket: WASocket | null;
  status: ConnectionStatus;
  connected: boolean;
  lastError: string | null;
  reconnectTimer: NodeJS.Timeout | null;
}

interface ProductRecord {
  barcode: string;
  catalogProductId: string;
  productType: ProductType;

  salePrice: number;
  costPrice?: number;

  stock: number;
  minimumStock: number;

  active: boolean;

  supplierId?: string;
  customName?: string;

  catalog: {
    barcode: string;
    name: string;
    brand: string;
    category: string;
    size?: number;
    unit: string;
    imageUrl: string;
    source: string;
    verified: boolean;
    createdAt: string;
    updatedAt: string;
  };

  createdBy: string;
  updatedBy: string;

  createdAt: string;
  updatedAt: string;
}

interface StockMovement {
  id: string;
  productId: string;
  barcode: string;
  type: StockMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  userId: string;
  createdAt: string;
}

// ============================================================
// WHATSAPP STATE
// ============================================================

const whatsappState: WhatsAppState = {
  socket: null,
  status: 'disconnected',
  connected: false,
  lastError: null,
  reconnectTimer: null,
};

let whatsappInitializationPromise: Promise<WASocket> | null = null;

// Diretório de autenticação.
// Em produção, lembre-se de que o filesystem do Cloud Run é efêmero.
const WHATSAPP_AUTH_DIR =
  process.env.WHATSAPP_AUTH_DIR ||
  path.join(process.cwd(), 'baileys_auth_info');

// ============================================================
// PRODUCT / STOCK MEMORY STORE
// ============================================================

const serverProductStore = new Map<string, ProductRecord>();

const serverStockMovementsStore =
  new Map<string, StockMovement[]>();

// ============================================================
// UTILS
// ============================================================

function getNow(): string {
  return new Date().toISOString();
}

function cleanPhoneNumber(value: unknown): string {
  return String(value || '').replace(/\D/g, '');
}

function ensureBrazilPhone(phone: string): string {
  let clean = cleanPhoneNumber(phone);

  if (!clean) {
    return '';
  }

  if (!clean.startsWith('55') && clean.length <= 11) {
    clean = `55${clean}`;
  }

  return clean;
}

function safeString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' ||
      url.protocol === 'http:'
    );
  } catch {
    return false;
  }
}

function extractJsonFromText(text: string): string {
  let cleaned = text.trim();

  if (!cleaned) {
    return '';
  }

  // Remove markdown fences.
  if (cleaned.includes('```')) {
    const match = cleaned.match(
      /```(?:json)?\s*([\s\S]*?)\s*```/i,
    );

    if (match?.[1]) {
      cleaned = match[1].trim();
    }
  }

  // Tenta localizar o primeiro objeto JSON.
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');

  if (
    firstBrace >= 0 &&
    lastBrace > firstBrace
  ) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return null;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGeminiModels(): string[] {
  const configuredModel =
    process.env.GEMINI_MODEL?.trim();

  const models = [
    configuredModel,
    'gemini-3.7-flash',
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash',
    'gemini-flash-latest',
  ].filter(Boolean) as string[];

  return [...new Set(models)];
}

// ============================================================
// ERROR MIDDLEWARE
// ============================================================

function asyncRoute(
  handler: (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => Promise<void | Response>,
) {
  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    Promise.resolve(
      handler(req, res, next),
    ).catch(next);
  };
}

// ============================================================
// WHATSAPP
// ============================================================

function scheduleWhatsAppReconnect(): void {
  if (whatsappState.reconnectTimer) {
    return;
  }

  whatsappState.reconnectTimer = setTimeout(
    async () => {
      whatsappState.reconnectTimer = null;

      try {
        await getOrCreateWASocket();
      } catch (error) {
        console.error(
          '[WhatsApp] Falha na reconexão:',
          error,
        );

        scheduleWhatsAppReconnect();
      }
    },
    5000,
  );
}

async function getOrCreateWASocket(): Promise<WASocket> {
  if (
    whatsappState.socket &&
    whatsappState.status !== 'disconnected'
  ) {
    return whatsappState.socket;
  }

  if (whatsappInitializationPromise) {
    return whatsappInitializationPromise;
  }

  whatsappInitializationPromise =
    initializeWhatsAppSocket();

  try {
    return await whatsappInitializationPromise;
  } finally {
    whatsappInitializationPromise = null;
  }
}

async function initializeWhatsAppSocket(): Promise<WASocket> {
  whatsappState.status = 'connecting';
  whatsappState.connected = false;
  whatsappState.lastError = null;

  try {
    fs.mkdirSync(
      WHATSAPP_AUTH_DIR,
      {
        recursive: true,
      },
    );

    const {
      state,
      saveCreds,
    } = await useMultiFileAuthState(
      WHATSAPP_AUTH_DIR,
    );

    let version: [number, number, number];

    try {
      const latest =
        await fetchLatestBaileysVersion();

      version = latest.version;

      console.log(
        '[WhatsApp] Versão Baileys:',
        version.join('.'),
      );
    } catch (error) {
      console.warn(
        '[WhatsApp] Não foi possível obter a versão mais recente. Usando versão padrão do pacote.',
        error,
      );

      version = [2, 3000, 0];
    }

    const socket = makeWASocket({
      version,

      logger: pino({
        level:
          process.env.BAILEYS_LOG_LEVEL ||
          'silent',
      }),

      printQRInTerminal: false,

      auth: state,

      browser: [
        'Chrome',
        'Windows',
        '10.0.0',
      ],

      syncFullHistory: false,

      markOnlineOnConnect: false,

      connectTimeoutMs: 60_000,

      defaultQueryTimeoutMs: 60_000,

      keepAliveIntervalMs: 25_000,

      retryRequestDelayMs: 2_000,

      generateHighQualityLinkPreview: false,
    });

    whatsappState.socket = socket;

    socket.ev.on(
      'creds.update',
      saveCreds,
    );

    socket.ev.on(
      'connection.update',
      async (update) => {
        const {
          connection,
          lastDisconnect,
        } = update;

        if (connection === 'connecting') {
          whatsappState.status =
            'connecting';

          whatsappState.connected =
            false;

          return;
        }

        if (connection === 'open') {
          whatsappState.status =
            'connected';

          whatsappState.connected =
            true;

          whatsappState.lastError =
            null;

          console.log(
            '[WhatsApp] Conexão aberta com sucesso.',
          );

          return;
        }

        if (connection === 'close') {
          whatsappState.status =
            'disconnected';

          whatsappState.connected =
            false;

          const error =
            lastDisconnect?.error as any;

          const statusCode =
            error?.output?.statusCode;

          const errorMessage =
            error?.message ||
            'Conexão encerrada';

          whatsappState.lastError =
            errorMessage;

          whatsappState.socket = null;

          console.warn(
            '[WhatsApp] Conexão encerrada.',
            {
              statusCode,
              errorMessage,
            },
          );

          const shouldReconnect =
            statusCode !==
            DisconnectReason.loggedOut;

          if (shouldReconnect) {
            console.log(
              '[WhatsApp] Tentando reconectar em 5 segundos...',
            );

            scheduleWhatsAppReconnect();
          } else {
            console.warn(
              '[WhatsApp] Sessão encerrada pelo WhatsApp. É necessário novo pareamento.',
            );
          }
        }
      },
    );

    return socket;
  } catch (error: any) {
    whatsappState.socket = null;

    whatsappState.status =
      'disconnected';

    whatsappState.connected =
      false;

    whatsappState.lastError =
      error?.message ||
      'Falha ao inicializar WhatsApp';

    throw error;
  }
}

function getWhatsAppRegistered(): boolean {
  const socket =
    whatsappState.socket;

  if (!socket) {
    return false;
  }

  return Boolean(
    socket.authState?.creds?.registered,
  );
}

function getConnectedWhatsAppNumber(): string | null {
  const socket =
    whatsappState.socket;

  if (!socket?.user?.id) {
    return null;
  }

  return (
    socket.user.id
      .split(':')[0]
      .split('@')[0] ||
    null
  );
}

// ============================================================
// WHATSAPP SEND
// ============================================================

function getWhatsAppApiConfig(): {
  url: string;
  token: string;
} | null {
  const url =
    process.env.WHATSAPP_API_URL?.trim() ||
    '';

  const token =
    process.env.WHATSAPP_API_TOKEN?.trim() ||
    '';

  if (!url) {
    return null;
  }

  if (!isValidHttpUrl(url)) {
    console.error(
      '[WhatsApp] WHATSAPP_API_URL inválida.',
    );

    return null;
  }

  return {
    url,
    token,
  };
}

async function sendWhatsAppMessage(
  phone: string,
  message: string,
): Promise<{
  success: boolean;
  status: number;
  data: any;
}> {
  const config =
    getWhatsAppApiConfig();

  if (!config) {
    return {
      success: false,
      status: 503,
      data: {
        error:
          'WHATSAPP_API_URL não configurada ou inválida.',
      },
    };
  }

  const cleanPhone =
    cleanPhoneNumber(phone);

  if (!cleanPhone) {
    return {
      success: false,
      status: 400,
      data: {
        error:
          'Número de telefone inválido.',
      },
    };
  }

  const headers: Record<
    string,
    string
  > = {
    'Content-Type':
      'application/json',
  };

  if (config.token) {
    headers.apikey =
      config.token;

    headers.Authorization =
      `Bearer ${config.token}`;
  }

  const body = {
    number: cleanPhone,
    phone: cleanPhone,
    text: message,
    message,
  };

  const response = await fetch(
    config.url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    },
  );

  const data =
    await response
      .json()
      .catch(() => ({
        status: response.status,
      }));

  return {
    success: response.ok,
    status: response.status,
    data,
  };
}

// ============================================================
// HEALTH
// ============================================================

app.get(
  '/api/health',
  (_req, res) => {
    res.status(200).json({
      status: 'ok',
      timestamp: getNow(),
      service: 'Marcai',
      whatsapp: {
        status:
          whatsappState.status,
        connected:
          whatsappState.connected,
        registered:
          getWhatsAppRegistered(),
        userPhone:
          getConnectedWhatsAppNumber(),
      },
    });
  },
);

// ============================================================
// WHATSAPP WEBHOOK
// ============================================================

app.post(
  '/api/whatsapp/webhook',
  asyncRoute(async (req, res) => {
    const payload =
      req.body || {};

    console.log(
      '[WhatsApp Webhook] Payload recebido:',
      JSON.stringify(payload),
    );

    let senderPhone = '';
    let messageText = '';
    let senderName = 'Cliente';
    let fromMe = false;
    let isGroup = false;

    // --------------------------------------------------------
    // EVOLUTION API / BAILEYS
    // --------------------------------------------------------

    if (
      payload.data &&
      (
        payload.event ===
          'messages.upsert' ||
        payload.data.key
      )
    ) {
      const data =
        payload.data;

      const key =
        data.key || {};

      fromMe =
        Boolean(key.fromMe);

      const remoteJid =
        String(
          key.remoteJid || '',
        );

      isGroup =
        remoteJid.includes(
          '@g.us',
        );

      senderPhone =
        remoteJid
          .split('@')[0]
          .split(':')[0] || '';

      senderName =
        data.pushName ||
        'Cliente';

      const msgObj =
        data.message || {};

      messageText =
        msgObj.conversation ||
        msgObj.extendedTextMessage
          ?.text ||
        msgObj.imageMessage
          ?.caption ||
        msgObj.videoMessage
          ?.caption ||
        msgObj.documentMessage
          ?.caption ||
        '';
    }

    // --------------------------------------------------------
    // ESTRUTURA GENÉRICA
    // --------------------------------------------------------

    else {
      isGroup =
        Boolean(
          payload.isGroup ||
          payload.group,
        );

      fromMe =
        Boolean(
          payload.fromMe ||
          payload.isMe,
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

    senderPhone =
      cleanPhoneNumber(
        senderPhone,
      );

    messageText =
      safeString(messageText);

    senderName =
      safeString(senderName) ||
      'Cliente';

    // --------------------------------------------------------
    // IGNORAR GRUPOS / PRÓPRIAS MENSAGENS
    // --------------------------------------------------------

    if (isGroup || fromMe) {
      return res.status(200).json({
        status: 'ignored',
        reason:
          'group_or_self_message',
      });
    }

    if (
      !messageText ||
      !senderPhone
    ) {
      return res.status(200).json({
        status: 'ignored',
        reason:
          'missing_text_or_phone',
      });
    }

    // --------------------------------------------------------
    // GEMINI
    // --------------------------------------------------------

    const ai =
      getGeminiClient();

    let replyText = '';

    if (ai) {
      try {
        const response =
          await ai.models.generateContent(
            {
              model:
                process.env.GEMINI_WHATSAPP_MODEL ||
                'gemini-2.5-flash',

              contents:
                `Mensagem recebida do cliente (${senderName}): "${messageText}"`,

              config: {
                systemInstruction: `
Você é a assistente virtual inteligente e acolhedora do "Studio Bella & Estilo - Salão & Barber Club".

Seu objetivo é responder dúvidas de clientes no WhatsApp de forma rápida, simpática, profissional e concisa.

Informações sobre o salão:
- Endereço: Av. Paulista, 1200 - Sala 42, Bela Vista, São Paulo - SP
- Horário de Atendimento: Terça a Sábado das 09:00 às 20:00.
- Domingos e Feriados: 09:00 às 15:00.
- Serviços: Corte Masculino/Feminino, Barba com Toalha Quente, Coloração/Luzes, Manicure/Pedicure, Sobrancelhas e Hidratação.
- Agendamento Online: o cliente pode escolher profissional, serviço e horário pelo sistema de agendamento.
- Pagamento: PIX, cartão de crédito, cartão de débito e dinheiro.

REGRAS:
1. Seja educado e acolhedor.
2. Use emojis com moderação.
3. Seja direto e fácil de ler no celular.
4. Se o cliente quiser agendar, informe que pode fazer o agendamento online.
5. Se necessário, pergunte qual serviço e qual dia deseja.
6. Não invente promoções.
7. Não invente preços.
8. Não invente horários disponíveis.
9. Não afirme que uma reserva foi realizada se ela não tiver sido realmente realizada.
10. Se não souber alguma informação, diga que a equipe poderá confirmar.
                `,
              },
            },
          );

        replyText =
          safeString(
            response.text,
          );
      } catch (error) {
        console.error(
          '[Gemini WhatsApp] Erro:',
          error,
        );
      }
    }

    if (!replyText) {
      replyText =
        `Olá, ${senderName}! ✨ Obrigado por entrar em contato com o Studio Bella & Estilo. Como podemos ajudar você hoje?`;
    }

    // --------------------------------------------------------
    // ENVIO
    // --------------------------------------------------------

    const sendResult =
      await sendWhatsAppMessage(
        senderPhone,
        replyText,
      ).catch(
        (error) => ({
          success: false,
          status: 500,
          data: {
            error:
              error?.message ||
              'Falha ao enviar resposta.',
          },
        }),
      );

    console.log(
      '[WhatsApp] Resposta enviada:',
      sendResult.status,
    );

    return res.status(200).json({
      status: 'success',
      replied:
        sendResult.success,
      sender:
        senderPhone,
      replyText,
      sendStatus:
        sendResult.status,
    });
  }),
);

// ============================================================
// MANUAL SEND
// ============================================================

app.post(
  '/api/whatsapp/send',
  asyncRoute(async (req, res) => {
    const {
      phone,
      message,
    } = req.body || {};

    if (!phone || !message) {
      return res.status(400).json({
        error:
          'Telefone e mensagem são obrigatórios.',
      });
    }

    const cleanPhone =
      cleanPhoneNumber(phone);

    const cleanMessage =
      safeString(message);

    if (!cleanPhone) {
      return res.status(400).json({
        error:
          'Telefone inválido.',
      });
    }

    if (!cleanMessage) {
      return res.status(400).json({
        error:
          'Mensagem inválida.',
      });
    }

    const result =
      await sendWhatsAppMessage(
        cleanPhone,
        cleanMessage,
      );

    return res
      .status(result.status)
      .json(result.data);
  }),
);

// ============================================================
// WHATSAPP STATUS
// ============================================================

app.get(
  '/api/whatsapp/status',
  (_req, res) => {
    try {
      const registered =
        getWhatsAppRegistered();

      return res.status(200).json({
        connected:
          whatsappState.connected &&
          registered,

        connectionStatus:
          whatsappState.status,

        registered,

        userPhone:
          getConnectedWhatsAppNumber(),

        lastError:
          whatsappState.lastError,
      });
    } catch (error: any) {
      return res.status(200).json({
        connected: false,
        connectionStatus:
          'disconnected',
        registered: false,
        userPhone: null,
        lastError:
          error?.message ||
          'Erro ao consultar status.',
      });
    }
  },
);

// ============================================================
// WHATSAPP LOGOUT
// ============================================================

app.post(
  '/api/whatsapp/logout',
  asyncRoute(async (_req, res) => {
    try {
      if (whatsappState.socket) {
        try {
          await whatsappState.socket.logout();
        } catch (error) {
          console.warn(
            '[WhatsApp] Erro durante logout:',
            error,
          );
        }
      }

      whatsappState.socket =
        null;

      whatsappState.connected =
        false;

      whatsappState.status =
        'disconnected';

      whatsappState.lastError =
        null;

      return res.status(200).json({
        status: 'logged_out',
      });
    } catch (error: any) {
      return res.status(500).json({
        error:
          error?.message ||
          'Erro ao desconectar WhatsApp.',
      });
    }
  }),
);

// ============================================================
// WHATSAPP PAIRING CODE
// ============================================================

app.post(
  '/api/whatsapp/pair-code',
  asyncRoute(async (req, res) => {
    const {
      phone,
    } = req.body || {};

    if (!phone) {
      return res.status(400).json({
        error:
          'Número de telefone é obrigatório.',
      });
    }

    const cleanPhone =
      ensureBrazilPhone(
        String(phone),
      );

    if (!cleanPhone) {
      return res.status(400).json({
        error:
          'Número de telefone inválido.',
      });
    }

    if (
      cleanPhone.length < 10 ||
      cleanPhone.length > 15
    ) {
      return res.status(400).json({
        error:
          'Número de telefone inválido.',
      });
    }

    try {
      const sock =
        await getOrCreateWASocket();

      // Se já está registrado, não precisa gerar código.
      if (
        sock.authState?.creds
          ?.registered
      ) {
        whatsappState.status =
          whatsappState.connected
            ? 'connected'
            : 'connecting';

        return res.status(200).json({
          status:
            'already_registered',

          phone:
            cleanPhone,

          pairingCode:
            'CONECTADO',

          message:
            'Este WhatsApp já está registrado neste servidor.',
        });
      }

      // O socket precisa estar iniciado antes do pairing.
      await new Promise(
        (resolve) =>
          setTimeout(resolve, 1500),
      );

      if (
        typeof sock.requestPairingCode !==
        'function'
      ) {
        return res.status(503).json({
          error:
            'O Baileys não disponibilizou o código de pareamento.',
        });
      }

      const rawCode =
        await sock.requestPairingCode(
          cleanPhone,
        );

      if (!rawCode) {
        return res.status(503).json({
          error:
            'O WhatsApp não retornou um código de pareamento válido.',
        });
      }

      const code =
        String(rawCode);

      const formattedCode =
        code.length === 8 &&
        !code.includes('-')
          ? `${code.slice(
              0,
              4,
            )}-${code.slice(4)}`
          : code;

      return res.status(200).json({
        status: 'success',

        phone:
          cleanPhone,

        pairingCode:
          formattedCode,

        message:
          'Código de pareamento gerado com sucesso.',
      });
    } catch (error: any) {
      console.error(
        '[WhatsApp Pairing] Erro:',
        error,
      );

      whatsappState.socket =
        null;

      whatsappState.status =
        'disconnected';

      whatsappState.connected =
        false;

      whatsappState.lastError =
        error?.message ||
        String(error);

      return res.status(503).json({
        error:
          'Não foi possível gerar o código de pareamento do WhatsApp.',
        details:
          error?.message ||
          String(error),
      });
    }
  }),
);

// ============================================================
// PRODUCT LOOKUP
// ============================================================

app.post(
  '/api/products/lookup',
  asyncRoute(async (req, res) => {
    const {
      barcode,
    } = req.body || {};

    const clean =
      normalizeBarcode(
        String(barcode || ''),
      );

    if (!clean) {
      return res.status(400).json({
        found: false,
        barcode: '',
        message:
          'Código de barras inválido ou não informado.',
      });
    }

    try {
      const result =
        await lookupProductByBarcode(
          clean,
        );

      return res.status(200).json(
        result,
      );
    } catch (error: any) {
      console.error(
        '[Products Lookup] Erro:',
        error,
      );

      return res.status(500).json({
        found: false,
        barcode: clean,
        message:
          'Erro interno ao consultar catálogo de produtos.',
      });
    }
  }),
);

// ============================================================
// PRODUCT SEARCH
// ============================================================

app.get(
  '/api/products/search',
  asyncRoute(async (req, res) => {
    const q =
      String(
        req.query.q || '',
      ).trim();

    if (
      !q ||
      q.length < 2
    ) {
      return res.status(200).json({
        results: [],
      });
    }

    try {
      const results =
        await searchProductsByKeyword(
          q,
        );

      return res.status(200).json({
        results,
      });
    } catch (error: any) {
      console.error(
        '[Products Search] Erro:',
        error,
      );

      return res.status(500).json({
        results: [],
        error:
          error?.message ||
          'Erro ao pesquisar produtos.',
      });
    }
  }),
);

// ============================================================
// OPEN BEAUTY FACTS
// ============================================================

async function fetchOpenBeautyFacts(
  barcode: string,
): Promise<any | null> {
  const cleanBarcode =
    barcode.replace(/\D/g, '');

  if (!cleanBarcode) {
    return null;
  }

  const urls = [
    `https://world.openbeautyfacts.org/api/v0/product/${cleanBarcode}.json`,
    `https://world.openfoodfacts.org/api/v0/product/${cleanBarcode}.json`,
  ];

  for (const url of urls) {
    try {
      const response =
        await fetch(url, {
          headers: {
            'User-Agent':
              'SalonStockApp/1.0',
          },

          signal:
            AbortSignal.timeout(
              10_000,
            ),
        });

      if (!response.ok) {
        continue;
      }

      const data =
        await response.json();

      if (
        !data ||
        data.status !== 1 ||
        !data.product
      ) {
        continue;
      }

      const p =
        data.product;

      const name =
        p.product_name ||
        p.product_name_pt ||
        p.generic_name ||
        '';

      if (!name) {
        continue;
      }

      let size: number |
        undefined;

      let unit = 'un';

      const quantity =
        String(
          p.quantity || '',
        ).toLowerCase();

      const match =
        quantity.match(
          /([\d,.]+)\s*(ml|g|l|kg|un)/i,
        );

      if (match) {
        const parsedSize =
          Number(
            match[1]
              .replace(
                ',',
                '.',
              ),
          );

        if (
          Number.isFinite(
            parsedSize,
          )
        ) {
          size =
            parsedSize;
        }

        unit =
          match[2]
            .toLowerCase();
      }

      return {
        barcode:
          cleanBarcode,

        name,

        brand:
          p.brands ||
          p.brand_owner ||
          'Desconhecida',

        category:
          'Cabelo & Tratamento',

        description:
          p.ingredients_text ||
          p.categories ||
          'Produto catalogado em bases abertas.',

        size,

        unit,

        imageUrl:
          p.image_url ||
          p.image_front_url ||
          '',
      };
    } catch (error) {
      console.warn(
        '[Open Beauty Facts] Falha:',
        error,
      );
    }
  }

  return null;
}

// ============================================================
// WEB LOOKUP
// ============================================================

app.post(
  '/api/products/web-lookup',
  asyncRoute(async (req, res) => {
    const rawBarcode =
      req.body?.barcode;

    const barcode =
      normalizeBarcode(
        rawBarcode || '',
      );

    if (!barcode) {
      return res.status(400).json({
        found: false,
        message:
          'Código de barras inválido.',
      });
    }

    // --------------------------------------------------------
    // VALIDAÇÃO CHECKSUM
    // --------------------------------------------------------

    if (
      !isValidBarcode(
        barcode,
      )
    ) {
      return res.status(200).json({
        found: false,
        barcode,
        message:
          'Código de barras com dígito verificador (checksum) inválido ou formato incorreto.',
      });
    }

    // --------------------------------------------------------
    // CATÁLOGO BRASILEIRO
    // --------------------------------------------------------

    if (
      POPULAR_BRAZILIAN_PRODUCTS[
        barcode
      ]
    ) {
      const p =
        POPULAR_BRAZILIAN_PRODUCTS[
          barcode
        ];

      const product = {
        barcode,

        name:
          p.name,

        brand:
          p.brand,

        category:
          p.category,

        size:
          p.size,

        unit:
          p.unit,

        description:
          p.description,

        imageUrl:
          p.imageUrl,

        verified:
          true,
      };

      return res.status(200).json({
        found: true,
        verified: true,
        confidence: 1,
        verificationMethod:
          'catalog_match',
        source: 'catalog',
        product,
        products: [product],
      });
    }

    // --------------------------------------------------------
    // OPEN BEAUTY FACTS
    // --------------------------------------------------------

    const openBeautyProduct =
      await fetchOpenBeautyFacts(
        barcode,
      );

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

      openBeautyProduct.verified =
        true;

      return res.status(200).json({
        found: true,
        verified: true,
        confidence: 1,
        verificationMethod:
          'exact_barcode_match',
        source:
          'open_beauty_facts',
        product:
          openBeautyProduct,
        products: [
          openBeautyProduct,
        ],
      });
    }

    // --------------------------------------------------------
    // GEMINI + GOOGLE SEARCH
    // --------------------------------------------------------

    const ai =
      getGeminiClient();

    if (!ai) {
      return res.status(200).json({
        found: false,
        message:
          'IA não configurada no servidor.',
      });
    }

    const prompt = `
Você é um especialista em EAN, GTIN, cosméticos, produtos de salão, perfumaria e cuidados pessoais no Brasil.

Pesquise e identifique rigorosamente qual produto comercial corresponde ao código:

"${barcode}"

REGRAS OBRIGATÓRIAS:

1. Nunca associe um produto ao código apenas porque o nome parece semelhante.

2. O EAN/GTIN "${barcode}" precisa aparecer explicitamente em uma fonte confiável.

3. Se a página apresentar somente um produto parecido, mas não apresentar explicitamente o código "${barcode}", considere a evidência insuficiente.

4. Nunca invente ou complete um código.

5. Se não houver evidência explícita, retorne:
{"found":false}

6. Confidence deve representar exclusivamente a qualidade da evidência encontrada.

7. Categorias permitidas:
- Cabelo & Tratamento
- Cosméticos & Coloração
- Skincare & Rosto
- Higiene & Cuidados
- Geral

Retorne exclusivamente JSON:

{
  "found": true,
  "confidence": 0.95,
  "verificationMethod": "google_search_grounding",
  "products": [
    {
      "name": "Nome Comercial Exato",
      "brand": "Marca",
      "category": "Cabelo & Tratamento",
      "description": "Descrição baseada nas fontes",
      "size": 300,
      "unit": "ml"
    }
  ]
}

Se não houver evidência:

{
  "found": false
}
`;

    let aiResponse: any = null;
    let lastError: any = null;

    for (
      const modelName of getGeminiModels()
    ) {
      try {
        aiResponse =
          await ai.models.generateContent(
            {
              model:
                modelName,

              contents:
                prompt,

              config: {
                // responseMimeType: 'application/json' is not supported when tools (like googleSearch) are enabled.
                // We rely on our robust extractJsonFromText function to parse the JSON string response.
                tools: [
                  {
                    googleSearch: {},
                  },
                ],
              },
            },
          );

        if (
          aiResponse?.text
        ) {
          break;
        }
      } catch (error: any) {
        lastError =
          error;

        console.warn(
          `[Gemini Web Lookup] Modelo ${modelName} falhou:`,
          error?.message,
        );
      }
    }

    if (
      !aiResponse?.text
    ) {
      const errorMessage =
        String(
          lastError?.message ||
          '',
        ).toLowerCase();

      const isQuota =
        errorMessage.includes(
          'quota',
        ) ||
        errorMessage.includes(
          'resource_exhausted',
        ) ||
        errorMessage.includes(
          '429',
        );

      return res.status(200).json({
        found: false,

        message: isQuota
          ? 'Cota da API Gemini excedida temporariamente.'
          : 'Produto não localizado nas bases abertas ou na web.',
      });
    }

    try {
      const jsonText =
        extractJsonFromText(
          aiResponse.text,
        );

      const parsed =
        JSON.parse(
          jsonText,
        );

      const rawProducts =
        Array.isArray(
          parsed?.products,
        )
          ? parsed.products
          : parsed?.name
            ? [parsed]
            : [];

      if (
        !parsed?.found ||
        rawProducts.length === 0
      ) {
        return res.status(200).json({
          found: false,
        });
      }

      const confidence =
        typeof parsed.confidence ===
        'number'
          ? Math.max(
              0,
              Math.min(
                1,
                parsed.confidence,
              ),
            )
          : 0;

      // ------------------------------------------------------
      // LIMIAR DE SEGURANÇA
      // ------------------------------------------------------

      if (
        confidence < 0.6
      ) {
        return res.status(200).json({
          found: false,
          message:
            'Produto encontrado, mas a evidência não atingiu o nível mínimo de confiança.',
        });
      }

      const products =
        rawProducts
          .filter(
            (p: any) =>
              p &&
              typeof p.name ===
                'string' &&
              p.name.trim(),
          )
          .map(
            (p: any) => {
              const enrichedName =
                buildEnrichedProductName(
                  {
                    rawName:
                      p.name,

                    brand:
                      p.brand,

                    category:
                      p.category,

                    size:
                      p.size,

                    unit:
                      p.unit,

                    description:
                      p.description,
                  },
                );

              return {
                barcode,

                name:
                  enrichedName,

                brand:
                  p.brand ||
                  '',

                category:
                  p.category ||
                  'Geral',

                size:
                  typeof p.size ===
                  'number'
                    ? p.size
                    : undefined,

                unit:
                  p.unit ||
                  'un',

                description:
                  p.description ||
                  '',

                verified:
                  false,

                confidence,

                source:
                  'google_search',

                discoveredBy:
                  'gemini',

                verificationMethod:
                  parsed.verificationMethod ||
                  'google_search_grounding',
              };
            },
          );

      if (
        products.length === 0
      ) {
        return res.status(200).json({
          found: false,
        });
      }

      return res.status(200).json({
        found: true,
        verified: false,
        confidence,
        source:
          'google_search',
        discoveredBy:
          'gemini',
        verificationMethod:
          parsed.verificationMethod ||
          'google_search_grounding',
        product:
          products[0],
        products,
      });
    } catch (error) {
      console.warn(
        '[Web Lookup] Erro ao interpretar JSON:',
        error,
      );

      return res.status(200).json({
        found: false,
        message:
          'A IA encontrou uma resposta, mas não foi possível interpretá-la com segurança.',
      });
    }
  }),
);

// ============================================================
// SCAN IMAGE
// ============================================================

app.post(
  '/api/products/scan-image',
  asyncRoute(async (req, res) => {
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

    const ai =
      getGeminiClient();

    if (!ai) {
      return res.status(503).json({
        found: false,
        message:
          'Serviço de IA não configurado no servidor.',
      });
    }

    const cleanData =
      String(imageBase64)
        .includes(',')
        ? String(imageBase64).split(',')[1]
        : String(imageBase64);

    const cleanMime =
      String(mimeType)
        .toLowerCase()
        .includes('png')
        ? 'image/png'
        : 'image/jpeg';

    const prompt = `
Você é um leitor óptico de código de barras e especialista em catalogação de produtos.

Analise a imagem com extrema precisão.

1. IDENTIFIQUE O CÓDIGO DE BARRAS.

Em EAN-13 e UPC-A, observe também os dígitos que ficam fora das barras principais.

Leia todos os números da esquerda para a direita.

2. IDENTIFIQUE O PRODUTO.

Extraia:
- tipo/função;
- marca;
- linha;
- variante;
- fragrância;
- tecnologia;
- volume/peso.

3. MONTE O NOME COMPLETO.

Formato:

"[Tipo/Função] [Especificação] [Marca] [Variante/Tecnologia] [Volume/Peso]"

Exemplo:

"Shampoo Anticaspa Clear Men Ice Cool Menthol 400ml"

ou

"Óleo de Limpeza Demaquilante Principia Skincare Cleansing Oil 150ml"

4. NÃO INVENTE DADOS.

Se algum dado não estiver visível, deixe vazio.

Retorne exclusivamente JSON:

{
  "found": true,
  "barcode": "0609963220595",
  "barcodeType": "EAN-13",
  "name": "Nome Completo",
  "brand": "Marca",
  "category": "Cabelo",
  "description": "Descrição",
  "size": 400,
  "unit": "ml"
}

Categorias permitidas:
"Cabelo"
"Barba"
"Unhas"
"Skincare"
"Alimentos & Bebidas"
"Geral"

Se não houver produto identificável:

{
  "found": false,
  "message": "Código de barras não identificado na imagem"
}
`;

    let aiResponse: any = null;
    let lastError: any = null;

    const models =
      getGeminiModels();

    for (
      const modelName of models
    ) {
      try {
        aiResponse =
          await ai.models.generateContent(
            {
              model:
                modelName,

              contents: [
                {
                  role: 'user',

                  parts: [
                    {
                      inlineData: {
                        data:
                          cleanData,

                        mimeType:
                          cleanMime,
                      },
                    },

                    {
                      text:
                        prompt,
                    },
                  ],
                },
              ],

              config: {
                responseMimeType:
                  'application/json',
              },
            },
          );

        if (
          aiResponse?.text
        ) {
          break;
        }
      } catch (error: any) {
        lastError =
          error;

        console.warn(
          `[Scan Image] Modelo ${modelName} falhou:`,
          error?.message,
        );

        await new Promise(
          (resolve) =>
            setTimeout(
              resolve,
              250,
            ),
        );
      }
    }

    if (
      !aiResponse?.text
    ) {
      const errorMessage =
        String(
          lastError?.message ||
          '',
        ).toLowerCase();

      const rateLimited =
        errorMessage.includes(
          'rate',
        ) ||
        errorMessage.includes(
          'quota',
        ) ||
        errorMessage.includes(
          '429',
        ) ||
        errorMessage.includes(
          'exceeded',
        );

      return res.status(200).json({
        found: false,

        message:
          rateLimited
            ? 'Limite temporário da IA atingido. Tente novamente em instantes.'
            : 'Não foi possível processar a imagem com a IA.',
      });
    }

    try {
      const jsonText =
        extractJsonFromText(
          aiResponse.text,
        );

      const parsed =
        JSON.parse(
          jsonText,
        );

      if (
        !parsed ||
        !parsed.found
      ) {
        return res.status(200).json({
          found: false,

          message:
            parsed?.message ||
            'Código de barras não identificado na imagem.',
        });
      }

      const detectedBarcode =
        normalizeBarcode(
          parsed.barcode ||
            '',
        );

      // Se encontrou um código, valide.
      if (
        detectedBarcode &&
        !isValidBarcode(
          detectedBarcode,
        )
      ) {
        return res.status(200).json({
          found: false,
          message:
            'A IA identificou um código, mas o dígito verificador não é válido.',
        });
      }

      const now =
        getNow();

      const productDoc = {
        barcode:
          detectedBarcode ||
          `PRD-${Date.now()}`,

        gtin:
          detectedBarcode,

        barcodeType:
          parsed.barcodeType ||
          (
            detectedBarcode
              ? identifyBarcodeType(
                  detectedBarcode,
                )
              : 'UNKNOWN'
          ),

        name:
          safeString(
            parsed.name,
          ) ||
          'Produto Identificado',

        brand:
          safeString(
            parsed.brand,
          ),

        category:
          safeString(
            parsed.category,
          ) ||
          'Geral',

        description:
          safeString(
            parsed.description,
          ),

        size:
          typeof parsed.size ===
          'number'
            ? parsed.size
            : undefined,

        unit:
          safeString(
            parsed.unit,
          ) ||
          'un',

        imageUrl:
          '',

        source:
          'gemini_ai',

        verified:
          false,

        createdAt:
          now,

        updatedAt:
          now,
      };

      return res.status(200).json({
        found: true,

        barcode:
          detectedBarcode,

        source:
          'gemini_ai',

        product:
          productDoc,

        message:
          detectedBarcode
            ? `Código ${detectedBarcode} lido com sucesso pela IA.`
            : 'Produto identificado visualmente com sucesso.',
      });
    } catch (error) {
      console.warn(
        '[Scan Image] JSON inválido:',
        error,
      );

      return res.status(200).json({
        found: false,
        message:
          'Não foi possível interpretar a resposta da IA.',
      });
    }
  }),
);

// ============================================================
// CREATE PRODUCT
// ============================================================

app.post(
  '/api/products/create',
  asyncRoute(async (req, res) => {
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
        String(
          barcode || '',
        ),
      );

    if (!cleanBarcode) {
      return res.status(400).json({
        error:
          'Código de barras é obrigatório.',
      });
    }

    const cleanEstablishmentId =
      safeString(
        establishmentId,
      ) || 'default';

    const productKey =
      `${cleanEstablishmentId}:${cleanBarcode}`;

    if (
      serverProductStore.has(
        productKey,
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
      getNow();

    const initialQty =
      Math.max(
        0,
        Number(stock) || 0,
      );

    const normalizedProductType =
      String(
        productType ||
          'RETAIL',
      ) as ProductType;

    const newProduct:
      ProductRecord = {
      barcode:
        cleanBarcode,

      catalogProductId:
        cleanBarcode,

      productType:
        normalizedProductType,

      salePrice:
        Number(salePrice) || 0,

      costPrice:
        costPrice !==
        undefined
          ? Number(costPrice)
          : undefined,

      stock:
        initialQty,

      minimumStock:
        Math.max(
          0,
          Number(
            minimumStock,
          ) || 0,
        ),

      active:
        true,

      supplierId:
        supplierId ||
        undefined,

      customName:
        customName ||
        undefined,

      catalog: {
        barcode:
          cleanBarcode,

        name:
          catalogData?.name ||
          customName ||
          'Produto sem nome',

        brand:
          catalogData?.brand ||
          '',

        category:
          catalogData?.category ||
          'Estética & Cosméticos',

        size:
          typeof catalogData?.size ===
          'number'
            ? catalogData.size
            : undefined,

        unit:
          catalogData?.unit ||
          'un',

        imageUrl:
          catalogData?.imageUrl ||
          '',

        source:
          catalogData?.source ||
          'manual',

        verified:
          Boolean(
            catalogData?.verified,
          ),

        createdAt:
          now,

        updatedAt:
          now,
      },

      createdBy:
        String(
          userId ||
            'admin',
        ),

      updatedBy:
        String(
          userId ||
            'admin',
        ),

      createdAt:
        now,

      updatedAt:
        now,
    };

    serverProductStore.set(
      productKey,
      newProduct,
    );

    // --------------------------------------------------------
    // ESTOQUE INICIAL
    // --------------------------------------------------------

    if (initialQty > 0) {
      const movement:
        StockMovement = {
        id:
          `mov-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,

        productId:
          cleanBarcode,

        barcode:
          cleanBarcode,

        type:
          'IN' as StockMovementType,

        quantity:
          initialQty,

        previousStock:
          0,

        newStock:
          initialQty,

        reason:
          'Estoque Inicial / Cadastro de Produto',

        userId:
          String(
            userId ||
              'admin',
          ),

        createdAt:
          now,
      };

      const movements =
        serverStockMovementsStore.get(
          cleanEstablishmentId,
        ) || [];

      movements.unshift(
        movement,
      );

      serverStockMovementsStore.set(
        cleanEstablishmentId,
        movements,
      );
    }

    return res.status(201).json({
      success: true,
      product:
        newProduct,
    });
  }),
);

// ============================================================
// STOCK MOVEMENT
// ============================================================

app.post(
  '/api/products/stock',
  asyncRoute(async (req, res) => {
    const {
      barcode,

      establishmentId =
        'default',

      type =
        'IN',

      quantity =
        1,

      reason =
        '',

      userId =
        'admin',
    } = req.body || {};

    const cleanBarcode =
      normalizeBarcode(
        String(
          barcode || '',
        ),
      );

    if (!cleanBarcode) {
      return res.status(400).json({
        error:
          'Código de barras inválido.',
      });
    }

    const cleanEstablishmentId =
      safeString(
        establishmentId,
      ) || 'default';

    const productKey =
      `${cleanEstablishmentId}:${cleanBarcode}`;

    const product =
      serverProductStore.get(
        productKey,
      );

    if (!product) {
      return res.status(404).json({
        error:
          'Produto não encontrado no estabelecimento.',
      });
    }

    const normalizedType =
      String(
        type || 'IN',
      ).toUpperCase() as StockMovementType;

    const allowedTypes =
      [
        'IN',
        'OUT',
        'LOSS',
        'ADJUSTMENT',
        'RETURN',
      ] as string[];

    if (
      !allowedTypes.includes(
        normalizedType,
      )
    ) {
      return res.status(400).json({
        error:
          'Tipo de movimentação inválido.',
      });
    }

    const numericQuantity =
      Number(quantity);

    if (
      !Number.isFinite(
        numericQuantity,
      ) ||
      numericQuantity < 0
    ) {
      return res.status(400).json({
        error:
          'Quantidade inválida.',
      });
    }

    const qty =
      Math.abs(
        numericQuantity,
      );

    const currentStock =
      Number(
        product.stock,
      ) || 0;

    let nextStock =
      currentStock;

    // --------------------------------------------------------
    // ENTRADA
    // --------------------------------------------------------

    if (
      normalizedType === 'IN' ||
      normalizedType === 'RETURN'
    ) {
      nextStock =
        currentStock +
        qty;
    }

    // --------------------------------------------------------
    // SAÍDA / PERDA
    // --------------------------------------------------------

    else if (
      normalizedType === 'OUT' ||
      normalizedType === 'LOSS'
    ) {
      if (
        currentStock <
        qty
      ) {
        return res.status(400).json({
          error:
            `Estoque insuficiente. Estoque atual: ${currentStock}. Saída solicitada: ${qty}.`,
        });
      }

      nextStock =
        currentStock -
        qty;
    }

    // --------------------------------------------------------
    // AJUSTE
    // --------------------------------------------------------

    else if (
      normalizedType ===
      'ADJUSTMENT'
    ) {
      nextStock =
        Math.max(
          0,
          numericQuantity,
        );
    }

    const now =
      getNow();

    product.stock =
      nextStock;

    product.updatedAt =
      now;

    product.updatedBy =
      String(
        userId ||
          'admin',
      );

    serverProductStore.set(
      productKey,
      product,
    );

    const movement:
      StockMovement = {
      id:
        `mov-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,

      productId:
        cleanBarcode,

      barcode:
        cleanBarcode,

      type:
        normalizedType,

      quantity:
        qty,

      previousStock:
        currentStock,

      newStock:
        nextStock,

      reason:
        safeString(
          reason,
        ) ||
        (
          normalizedType ===
          'IN'
            ? 'Entrada de estoque'
            : normalizedType ===
              'OUT'
              ? 'Saída de estoque'
              : normalizedType ===
                'LOSS'
                ? 'Perda de estoque'
                : normalizedType ===
                  'RETURN'
                  ? 'Devolução'
                  : 'Ajuste de inventário'
        ),

      userId:
        String(
          userId ||
            'admin',
        ),

      createdAt:
        now,
    };

    const movements =
      serverStockMovementsStore.get(
        cleanEstablishmentId,
      ) || [];

    movements.unshift(
      movement,
    );

    serverStockMovementsStore.set(
      cleanEstablishmentId,
      movements,
    );

    return res.status(200).json({
      success: true,

      previousStock:
        currentStock,

      newStock:
        nextStock,

      movement,
    });
  }),
);

// ============================================================
// LIST PRODUCTS
// ============================================================

app.get(
  '/api/products',
  (req, res) => {
    const establishmentId =
      String(
        req.query.establishmentId ||
          'default',
      );

    const products:
      ProductRecord[] = [];

    for (
      const [
        key,
        value,
      ] of serverProductStore.entries()
    ) {
      if (
        key.startsWith(
          `${establishmentId}:`,
        )
      ) {
        products.push(
          value,
        );
      }
    }

    products.sort(
      (
        a,
        b,
      ) =>
        String(
          a.catalog.name,
        ).localeCompare(
          String(
            b.catalog.name,
          ),
          'pt-BR',
        ),
    );

    const movements =
      serverStockMovementsStore.get(
        establishmentId,
      ) || [];

    return res.status(200).json({
      products,
      movements,
    });
  },
);

// ============================================================
// 404 API
// ============================================================

app.use(
  '/api',
  (_req, res) => {
    res.status(404).json({
      error:
        'Endpoint da API não encontrado.',
    });
  },
);

// ============================================================
// ERROR HANDLER
// ============================================================

app.use(
  (
    error: any,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ) => {
    console.error(
      '[Server Error]',
      error,
    );

    if (
      res.headersSent
    ) {
      return;
    }

    const status =
      Number(
        error?.status ||
          error?.statusCode ||
          500,
      );

    return res.status(
      status >= 400 &&
        status < 600
        ? status
        : 500,
    ).json({
      error:
        error?.message ||
        'Erro interno do servidor.',
    });
  },
);

// ============================================================
// STATIC / VITE
// ============================================================

async function startServer(): Promise<void> {
  const isProduction =
    process.env.NODE_ENV ===
    'production';

  if (!isProduction) {
    const vite =
      await createViteServer({
        server: {
          middlewareMode: true,
        },

        appType:
          'spa',
      });

    app.use(
      vite.middlewares,
    );
  } else {
    const distPath =
      path.join(
        process.cwd(),
        'dist',
      );

    if (
      !fs.existsSync(
        distPath,
      )
    ) {
      console.warn(
        `[Server] Diretório dist não encontrado: ${distPath}`,
      );
    }

    app.use(
      express.static(
        distPath,
        {
          maxAge:
            '1h',
        },
      ),
    );

    // Express 5:
    app.get(
      '*all',
      (_req, res) => {
        const indexPath =
          path.join(
            distPath,
            'index.html',
          );

        if (
          fs.existsSync(
            indexPath,
          )
        ) {
          return res.sendFile(
            indexPath,
          );
        }

        return res.status(404).send(
          'Frontend não compilado. Execute o build do Vite.',
        );
      },
    );
  }

  app.listen(
    PORT,
    HOST,
    () => {
      console.log(
        '==========================================',
      );

      console.log(
        `Servidor iniciado em ${HOST}:${PORT}`,
      );

      console.log(
        `Ambiente: ${
          process.env.NODE_ENV ||
          'development'
        }`,
      );

      console.log(
        `WhatsApp auth: ${WHATSAPP_AUTH_DIR}`,
      );

      console.log(
        `Gemini: ${
          process.env.GEMINI_API_KEY
            ? 'configurado'
            : 'não configurado'
        }`,
      );

      console.log(
        `WhatsApp API: ${
          process.env.WHATSAPP_API_URL
            ? 'configurada'
            : 'não configurada'
        }`,
      );

      console.log(
        '==========================================',
      );
    },
  );
}

// ============================================================
// PROCESS EVENTS
// ============================================================

process.on(
  'uncaughtException',
  (error) => {
    console.error(
      '[Process] uncaughtException:',
      error,
    );
  },
);

process.on(
  'unhandledRejection',
  (reason) => {
    console.error(
      '[Process] unhandledRejection:',
      reason,
    );
  },
);

process.on(
  'SIGTERM',
  async () => {
    console.log(
      '[Process] SIGTERM recebido.',
    );

    try {
      if (
        whatsappState.socket
      ) {
        whatsappState.socket.end(
          undefined,
        );
      }
    } catch (error) {
      console.error(
        '[Process] Erro encerrando WhatsApp:',
        error,
      );
    }

    process.exit(0);
  },
);

process.on(
  'SIGINT',
  async () => {
    console.log(
      '[Process] SIGINT recebido.',
    );

    try {
      if (
        whatsappState.socket
      ) {
        whatsappState.socket.end(
          undefined,
        );
      }
    } catch (error) {
      console.error(
        '[Process] Erro encerrando WhatsApp:',
        error,
      );
    }

    process.exit(0);
  },
);

// ============================================================
// START
// ============================================================

startServer().catch(
  (error) => {
    console.error(
      '[Server] Falha fatal ao iniciar:',
      error,
    );

    process.exit(1);
  },
);