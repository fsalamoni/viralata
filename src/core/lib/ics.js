/**
 * Arquivo de calendário (iCalendar, RFC 5545) gerado no navegador. Portado de
 * fsalamoni/caocipp (src/lib/ics.js), trocando dia inteiro por horário (UTC).
 */
const escape = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const enc = new TextEncoder();
const stampOf = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Dobra a linha em pedaços de até 75 bytes (a continuação começa com espaço). */
export function foldLine(line) {
  const parts = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > (parts.length ? 74 : 75)) { parts.push(current); current = ''; bytes = 0; }
    current += ch;
    bytes += n;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

/** Texto do .ics de um evento. Sem fim informado (ou inválido), dura 1 hora. */
export function buildIcs({ uid, title, description, location, start, end }, now = new Date()) {
  const finish = end && end > start ? end : new Date(start.getTime() + 60 * 60 * 1000);
  return `${[
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Viralata//Eventos//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escape(uid)}@viralata`,
    `DTSTAMP:${stampOf(now)}`,
    `DTSTART:${stampOf(start)}`,
    `DTEND:${stampOf(finish)}`,
    `SUMMARY:${escape(title)}`,
    ...(location ? [`LOCATION:${escape(location)}`] : []),
    ...(description ? [`DESCRIPTION:${escape(description)}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ].map(foldLine).join('\r\n')}\r\n`;
}

export function downloadIcs(text, fileName = 'evento-viralata.ics') {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
