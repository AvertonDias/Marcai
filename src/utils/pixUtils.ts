import QRCode from 'qrcode';

function crc16(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

function sanitizeText(text: string, maxLength: number): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, maxLength);
}

function formatTag(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

export function normalizePixKey(rawKey: string, keyType?: string): string {
  const key = rawKey.trim();
  if (!key) return '';

  // If email
  if (key.includes('@') || keyType === 'email') {
    return key.toLowerCase().trim();
  }

  const digitsOnly = key.replace(/\D/g, '');

  // If phone (10 or 11 digits)
  if (keyType === 'phone' || ((digitsOnly.length === 10 || digitsOnly.length === 11) && !key.includes('-') && !keyType)) {
    if (key.startsWith('+55')) {
      return `+${digitsOnly}`;
    }
    if (digitsOnly.length >= 10 && digitsOnly.length <= 11) {
      return `+55${digitsOnly}`;
    }
  }

  // If CPF / CNPJ
  if (keyType === 'cpf' || keyType === 'cnpj' || keyType === 'cpf_cnpj' || digitsOnly.length === 11 || digitsOnly.length === 14) {
    if (digitsOnly.length === 11 || digitsOnly.length === 14) {
      return digitsOnly;
    }
  }

  // Random key / default
  return key;
}

export function generatePixPayload({
  pixKey,
  merchantName,
  merchantCity = 'SAO PAULO',
  amount,
  txid = '***'
}: {
  pixKey: string;
  merchantName: string;
  merchantCity?: string;
  amount?: number;
  txid?: string;
}): string {
  const cleanKey = normalizePixKey(pixKey);
  const cleanName = sanitizeText(merchantName || 'SALAO DE BELEZA', 25) || 'SALAO DE BELEZA';
  const cleanCity = sanitizeText(merchantCity || 'SAO PAULO', 15) || 'SAO PAULO';
  const cleanTxid = sanitizeText(txid || '***', 25) || '***';

  const gui = formatTag('00', 'br.gov.bcb.pix');
  const keyTag = formatTag('01', cleanKey);
  const merchantAccountInfo = formatTag('26', `${gui}${keyTag}`);

  const payloadFormat = formatTag('00', '01');
  const merchantCategory = formatTag('52', '0000');
  const currency = formatTag('53', '986');

  let amountTag = '';
  if (amount && amount > 0) {
    amountTag = formatTag('54', amount.toFixed(2));
  }

  const country = formatTag('58', 'BR');
  const nameTag = formatTag('59', cleanName);
  const cityTag = formatTag('60', cleanCity);

  const txidTag = formatTag('05', cleanTxid);
  const additionalData = formatTag('62', txidTag);

  const rawPayload = `${payloadFormat}${merchantAccountInfo}${merchantCategory}${currency}${amountTag}${country}${nameTag}${cityTag}${additionalData}6304`;
  const checksum = crc16(rawPayload);

  return `${rawPayload}${checksum}`;
}

export async function generatePixQrCodeDataUrl(payload: string): Promise<string> {
  try {
    const dataUrl = await QRCode.toDataURL(payload, {
      width: 280,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    });
    return dataUrl;
  } catch (err) {
    console.error('Failed to generate PIX QR code:', err);
    return '';
  }
}

