import { Appointment, Service, Professional, SalonConfig } from '../types';
import { formatDateBR } from './storage';
import { formatWhatsAppNumber } from './phoneMask';
import { generateGoogleCalendarUrl } from './calendarUtils';
import { serverTokenHeaders } from './serverToken';

export type WhatsAppMessageType = 'confirmation' | 'reminder_24h' | 'reminder_1h' | 'rescheduled' | 'cancelled' | 'rejected';

export interface WhatsAppMessageParams {
  appointment: Appointment;
  service?: Service;
  professional?: Professional;
  salonConfig?: SalonConfig;
  type?: WhatsAppMessageType;
  customNote?: string;
}

export function buildWhatsAppMessage({
  appointment,
  service,
  professional,
  salonConfig,
  type = 'confirmation',
  customNote
}: WhatsAppMessageParams): string {
  const salonName = salonConfig?.name || 'Salão de Beleza';
  const serviceName = service?.name || 'Atendimento';
  const proName = professional?.name || 'Profissional do Salão';
  const clientName = (appointment.clientName || '').trim();
  const dateFormatted = formatDateBR(appointment.date);
  const timeStr = appointment.time;
  const address = salonConfig?.address;

  const calendarUrl = generateGoogleCalendarUrl({
    title: `${serviceName} - ${salonName}`,
    description: `Agendamento de ${serviceName} com ${proName}.\nCliente: ${clientName}`,
    location: address || salonName,
    date: appointment.date,
    time: appointment.time,
    durationMinutes: appointment.durationMinutes || service?.durationMinutes || 60
  });

  if (type === 'reminder_24h') {
    return `Olá, *${clientName}*! 👋\n\nPassando para lembrar do seu agendamento *Amanhã* no *${salonName}*:\n\n` +
      `📌 *Serviço:* ${serviceName}\n` +
      `📅 *Data:* ${dateFormatted} às ${timeStr}\n` +
      `👤 *Profissional:* ${proName}\n` +
      (address ? `📍 *Endereço:* ${address}\n` : '') +
      `\n📅 *Salvar na sua Agenda:* ${calendarUrl}\n\n` +
      `Por favor, responda a esta mensagem para confirmar sua presença. Até amanhã! ✨`;
  }

  if (type === 'reminder_1h') {
    return `Olá, *${clientName}*! ⏰\n\nSeu agendamento no *${salonName}* é *hoje em 1 hora* (${timeStr}):\n\n` +
      `📌 *Serviço:* ${serviceName}\n` +
      `👤 *Profissional:* ${proName}\n` +
      (address ? `📍 *Endereço:* ${address}\n` : '') +
      `\nEstamos te esperando! Dúvidas? Fale conosco por aqui. ✨`;
  }

  if (type === 'rescheduled') {
    return `Olá, *${clientName}*! 🔄\n\nSeu agendamento no *${salonName}* foi reagendado com sucesso:\n\n` +
      `📌 *Novo Horário:* ${dateFormatted} às ${timeStr}\n` +
      `✂️ *Serviço:* ${serviceName}\n` +
      `👤 *Profissional:* ${proName}\n` +
      `\n📅 *Atualizar na Agenda:* ${calendarUrl}\n\n` +
      `Qualquer dúvida estamos à disposição! ✨`;
  }

  if (type === 'rejected') {
    return `Olá, *${clientName}*! 🙏\n\nRecebemos seu pedido de *${serviceName}* para *${dateFormatted} às ${timeStr}* no *${salonName}*, mas infelizmente *não conseguimos confirmar* esse horário.\n\n` +
      (customNote ? `📝 *Motivo:* ${customNote}\n\n` : '') +
      `Que tal escolher outro horário no nosso link de agendamento online? Qualquer dúvida, estamos por aqui! ✨`;
  }

  if (type === 'cancelled') {
    return `Olá, *${clientName}*! ❌\n\nInformamos que seu agendamento de *${serviceName}* no dia *${dateFormatted} às ${timeStr}* no *${salonName}* foi *cancelado*.\n\n` +
      `Para reagendar em um novo horário conveniente, basta acessar nosso link de agendamento online. Qualquer dúvida, estamos por aqui!`;
  }

  // Default: Confirmation
  if (salonConfig?.whatsappCustomTemplate && salonConfig.whatsappCustomTemplate.trim() !== '') {
    let customMsg = salonConfig.whatsappCustomTemplate;
    customMsg = customMsg.replace(/\{cliente\}/gi, clientName);
    customMsg = customMsg.replace(/\{servico\}/gi, serviceName);
    customMsg = customMsg.replace(/\{data\}/gi, dateFormatted);
    customMsg = customMsg.replace(/\{hora\}/gi, timeStr);
    customMsg = customMsg.replace(/\{profissional\}/gi, proName);
    customMsg = customMsg.replace(/\{salao\}/gi, salonName);
    customMsg = customMsg.replace(/\{agenda_link\}/gi, calendarUrl);
    if (customNote) {
      customMsg += `\n\n📝 *Observação:* ${customNote}`;
    }
    return customMsg;
  }

  let defaultMsg = `Olá, *${clientName}*! ✅\n\nSeu agendamento no *${salonName}* foi *CONFIRMADO*!\n\n` +
    `📌 *Serviço:* ${serviceName}\n` +
    `📅 *Data:* ${dateFormatted} às ${timeStr}\n` +
    `👤 *Profissional:* ${proName}\n` +
    (address ? `📍 *Endereço:* ${address}\n` : '');

  if (customNote) {
    defaultMsg += `📝 *Observação:* ${customNote}\n`;
  }

  defaultMsg += `\n📅 *Adicionar ao seu Calendário (Google / Celular):*\n${calendarUrl}\n\n` +
    `💡 *Como cadastrar na sua agenda:* Clique no link acima, escolha o aplicativo de calendário do seu celular (como Google Agenda ou Apple Calendário) e toque em "Salvar" para agendar com lembrete automático!\n\n` +
    `Agradecemos pela preferência e aguardamos sua visita! ✨`;

  return defaultMsg;
}

export function getWhatsAppWebUrl(phone: string, message: string): string {
  const formattedPhone = formatWhatsAppNumber(phone);
  const encodedMsg = encodeURIComponent(message);
  if (formattedPhone) {
    return `https://wa.me/${formattedPhone}?text=${encodedMsg}`;
  }
  return `https://wa.me/?text=${encodedMsg}`;
}

export async function sendWhatsAppNotification(params: WhatsAppMessageParams): Promise<{ success: boolean; url: string; apiSent?: boolean }> {
  const message = buildWhatsAppMessage(params);
  const phone = params.appointment.clientPhone || '';
  const url = getWhatsAppWebUrl(phone, message);

  const apiUrl = params.salonConfig?.whatsappApiUrl;
  const apiToken = params.salonConfig?.whatsappApiToken;
  const provider = params.salonConfig?.whatsappApiProvider || 'evolution';

  if (phone && apiUrl && apiUrl.trim().startsWith('http')) {
    try {
      const cleanPhone = formatWhatsAppNumber(phone);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      const token = apiToken ? apiToken.trim() : '';
      const isEvolution = provider === 'evolution' || apiUrl.includes('/message/sendText') || apiUrl.toLowerCase().includes('evolution');

      if (isEvolution) {
        if (token) {
          headers['apikey'] = token;
          headers['Authorization'] = `Bearer ${token}`;
        }
      } else {
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
          headers['Client-Token'] = token;
        }
      }

      const bodyData = isEvolution
        ? { number: cleanPhone, text: message }
        : {
            phone: cleanPhone,
            number: cleanPhone,
            message: message,
            text: message
          };

      const response = await fetch(apiUrl.trim(), {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyData)
      });

      if (response.ok) {
        return { success: true, url, apiSent: true };
      }
    } catch (err) {
      console.warn('Direct WhatsApp API dispatch error, attempting proxy route:', err);
    }
  }

  // Servidor próprio do Marcai (WhatsApp pareado ou provedor do
  // servidor): tenta mesmo sem API externa configurada no salão.
  // Exige o token do dono (serverTokenHeaders); sem token/pareamento
  // o servidor recusa e caímos no link wa.me, sem inventar envio.
  if (phone) {
    try {
      const proxyRes = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...serverTokenHeaders() },
        body: JSON.stringify({
          phone,
          message,
          apiUrl,
          apiToken,
          provider
        })
      });
      if (proxyRes.ok) {
        return { success: true, url, apiSent: true };
      }
    } catch (proxyErr) {
      console.warn('Backend WhatsApp proxy error, falling back to wa.me link:', proxyErr);
    }
  }

  return { success: true, url, apiSent: false };
}
