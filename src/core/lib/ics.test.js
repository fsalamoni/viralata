import { describe, it, expect } from 'vitest';
import { buildIcs, foldLine } from './ics';

const start = new Date('2026-08-01T17:00:00Z');
const now = new Date('2026-07-01T12:00:00Z');

describe('buildIcs', () => {
  it('grava horário em UTC, escapa o texto e assume 1 hora sem fim', () => {
    const ics = buildIcs({ uid: 'e1', title: 'Feira; adoção, sábado', location: 'Praça\nCentral', start }, now);
    expect(ics).toContain('DTSTART:20260801T170000Z\r\nDTEND:20260801T180000Z\r\n');
    expect(ics).toContain('SUMMARY:Feira\\; adoção\\, sábado');
    expect(ics).toContain('LOCATION:Praça\\nCentral');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('usa o fim informado e ignora fim anterior ao início', () => {
    expect(buildIcs({ uid: 'e', title: 't', start, end: new Date('2026-08-01T20:30:00Z') }, now)).toContain('DTEND:20260801T203000Z');
    expect(buildIcs({ uid: 'e', title: 't', start, end: new Date('2026-07-01T20:30:00Z') }, now)).toContain('DTEND:20260801T180000Z');
  });

  it('dobra em 75 bytes sem partir acento', () => {
    const folded = foldLine(`X:${'ã'.repeat(100)}`);
    folded.split('\r\n').forEach((l) => expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75));
    expect(folded.replace(/\r\n /g, '')).toBe(`X:${'ã'.repeat(100)}`);
  });
});
