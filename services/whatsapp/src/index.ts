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

// Routes
app.get('/health', (_, res) => {
  res.status(200).json({
    status: 'ok',
    whatsapp: connectionStatus === 'connected',
    connectionStatus
  });
});

app.get('/qr', (req, res) => {
  if (connectionStatus === 'connected') {
    return res.send('<h2>WhatsApp já está conectado! ✅</h2>');
  }
  if (!qrCodeDataUrl) {
    return res.send('<h2>Gerando QR Code... Tente atualizar em alguns segundos. ⏳</h2>');
  }
  res.send(`
    <html>
      <head><title>WhatsApp Web Baileys</title></head>
      <body style="font-family: sans-serif; text-align: center; padding: 40px; background: #f8fafc;">
        <h2>Conecte seu WhatsApp</h2>
        <p>Escaneie o QR Code abaixo com seu aplicativo do WhatsApp (Aparelhos Conectados &rarr; Conectar Aparelho)</p>
        <img src="${qrCodeDataUrl}" alt="QR Code WhatsApp" style="border: 4px solid #10b981; border-radius: 16px; padding: 10px; background: white;" />
        <p style="margin-top: 20px; color: #64748b;">Status: <strong>${connectionStatus}</strong></p>
        <script>setTimeout(() => window.location.reload(), 5000);</script>
      </body>
    </html>
  `);
});

app.post('/send', async (req, res) => {
  try {
    const { phone, message } = req.body;
    if (!phone || !message) {
      return res.status(400).json({ error: 'phone e message são obrigatórios' });
    }

    if (connectionStatus !== 'connected' || !sock) {
      return res.status(400).json({ error: 'WhatsApp não está conectado. Escaneie o QR Code em /qr' });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const jid = `${cleanPhone}@s.whatsapp.net`;

    await sock.sendMessage(jid, { text: message });
    return res.json({ success: true, phone: cleanPhone, message });
  } catch (error: any) {
    console.error('Send error:', error);
    return res.status(500).json({ error: error?.message || 'Falha ao enviar mensagem' });
  }
});

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`WhatsApp Baileys Server running on port ${PORT}`);
  connectToWhatsApp();
});
