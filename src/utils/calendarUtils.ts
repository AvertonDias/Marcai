export interface CalendarEventParams {
  title: string;
  description: string;
  location?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes?: number;
}

export function generateGoogleCalendarUrl(event: CalendarEventParams): string {
  const { title, description, location = '', date, time, durationMinutes = 60 } = event;

  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);

  if (!year || !month || !day) return '#';

  const startDateObj = new Date(year, month - 1, day, hours || 0, minutes || 0);
  const endDateObj = new Date(startDateObj.getTime() + (durationMinutes || 60) * 60 * 1000);

  const formatGCalDate = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  };

  const startStr = formatGCalDate(startDateObj);
  const endStr = formatGCalDate(endDateObj);

  const baseUrl = 'https://calendar.google.com/calendar/render';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startStr}/${endStr}`,
    details: description,
    location: location,
  });

  return `${baseUrl}?${params.toString()}`;
}

export function generateIcsDataUrl(event: CalendarEventParams): string {
  const { title, description, location = '', date, time, durationMinutes = 60 } = event;

  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);

  if (!year || !month || !day) return '#';

  const startDateObj = new Date(year, month - 1, day, hours || 0, minutes || 0);
  const endDateObj = new Date(startDateObj.getTime() + (durationMinutes || 60) * 60 * 1000);

  const formatIcsDate = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  };

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Marcaí App//PT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `SUMMARY:${title.replace(/\n/g, ' ')}`,
    `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
    `LOCATION:${location.replace(/\n/g, ' ')}`,
    `DTSTART:${formatIcsDate(startDateObj)}`,
    `DTEND:${formatIcsDate(endDateObj)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Lembrete de Agendamento (24h antes)',
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Lembrete de Agendamento (1h antes)',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  return `data:text/calendar;charset=utf8,${encodeURIComponent(icsContent)}`;
}
