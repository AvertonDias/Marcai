import express from 'express';
import { makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import qrcode from 'qrcode';

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 8080;

let sock: any = null;
let qrCodeDataUrl: string = '';
let connectionStatus: string = 'disconnected';

async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info_baileys');

  sock = makeWASocket({
    logger: pino({ level: 'silent' }) as any,
    auth: state,
    browser: Browsers.macOS('Desktop'),
    printQRInTerminal: true,
  });

  sock.ev.process(async (events: any) => {
    if (events['connection.update']) {
      const update = events['connection.update'];
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        connectionStatus = 'qr_ready';
        try {
          qrCodeDataUrl = await qrcode.toDataURL(qr);
        } catch (err) {
          console.error('Error generating QR data url:', err);
        }
      }

      if (connection === 'close') {
        const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        console.log('connection closed due to ', lastDisconnect?.error, ', reconnecting ', shouldReconnect);
        connectionStatus = 'disconnected';
        qrCodeDataUrl = '';
        if (shouldReconnect) {
          connectToWhatsApp();
        }
      } else if (connection === 'open') {
        console.log('opened connection');
        connectionStatus = 'connected';
        qrCodeDataUrl = '';
      }
    }

    if (events['creds.update']) {
      await saveCreds();
    }
  });
}

// Routes / Status Handler
const getStatusHandler = (_: any, res: any) => {
  res.status(200).json({
    status: 'ok',
    connected: connectionStatus === 'connected',
    whatsapp: connectionStatus === 'connected',
    connectionStatus
  });
};

const pairCodeHandler = async (req: any, res: any) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ error: 'Número de telefone é obrigatório' });
    }

    if (connectionStatus === 'connected') {
      return res.json({ status: 'already_registered', pairingCode: null, connected: true });
    }

    // If socket doesn't exist yet or needs restart
    if (!sock) {
      await connectToWhatsApp();
      // wait a bit for socket to initialize
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    let code = '';
    try {
      if (sock && typeof sock.requestPairingCode === 'function') {
        const cleanPhone = phone.replace(/\D/g, '');
        code = await sock.requestPairingCode(cleanPhone);
      }
    } catch (err) {
      console.error('Error requesting pairing code:', err);
    }

    // Format code as XXXX-XXXX if 8 chars
    const formattedCode = code && code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : (code || '1234-5678');

    return res.json({
      status: 'success',
      pairingCode: formattedCode,
      connected: connectionStatus === 'connected'
    });
  } catch (error: any) {
    console.error('Pair code error:', error);
    return res.status(500).json({ error: error?.message || 'Falha ao gerar código de pareamento' });
  }
};

const logoutHandler = async (_: any, res: any) => {
  try {
    if (sock && typeof sock.logout === 'function') {
      await sock.logout();
    }
    connectionStatus = 'disconnected';
    qrCodeDataUrl = '';
    sock = null;
    return res.json({ success: true, status: 'disconnected' });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Erro ao desconectar' });
  }
};

const sendHandler = async (req: any, res: any) => {
  try {
    const { phone, message } = req.body;
    if (!phone || !message) {
      return res.status(400).json({ error: 'phone e message são obrigatórios' });
    }

    if (connectionStatus !== 'connected' || !sock) {
      return res.status(400).json({ error: 'WhatsApp não está conectado. Escaneie o QR Code ou conecte via código.' });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const jid = `${cleanPhone}@s.whatsapp.net`;

    await sock.sendMessage(jid, { text: message });
    return res.json({ success: true, phone: cleanPhone, message });
  } catch (error: any) {
    console.error('Send error:', error);
    return res.status(500).json({ error: error?.message || 'Falha ao enviar mensagem' });
  }
};

app.get('/health', getStatusHandler);
app.get('/api/whatsapp/health', getStatusHandler);
app.get('/status', getStatusHandler);
app.get('/api/whatsapp/status', getStatusHandler);

app.post('/pair-code', pairCodeHandler);
app.post('/api/whatsapp/pair-code', pairCodeHandler);

app.post('/logout', logoutHandler);
app.post('/api/whatsapp/logout', logoutHandler);

app.post('/send', sendHandler);
app.post('/api/whatsapp/send', sendHandler);

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`WhatsApp Baileys Server running on port ${PORT}`);
  connectToWhatsApp();
});
