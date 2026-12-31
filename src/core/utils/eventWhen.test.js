import { describe, it, expect } from 'vitest';
import { eventWhen } from './time';

const now = new Date('2027-01-01T12:00:00Z');

describe('eventWhen', () => {
  it('um dia só, dois dias, sem fim e longe de hoje', () => {
    expect(eventWhen('2027-01-09T12:00:00.000Z', '2027-01-09T17:30:00.000Z', now)).toBe('sábado, 9 de janeiro, 9h às 14h30');
    expect(eventWhen('2027-01-09T12:00:00.000Z', '2027-01-10T17:00:00.000Z', now)).toBe('de sábado, 9 de janeiro, 9h, a domingo, 10 de janeiro, 14h');
    expect(eventWhen('2027-01-09T12:00:00.000Z', undefined, now)).toBe('sábado, 9 de janeiro, 9h');
    expect(eventWhen('2028-01-09T12:00:00.000Z', undefined, now)).toBe('domingo, 9 de janeiro de 2028, 9h');
  });

  it('aceita Timestamp do banco e data que falta', () => {
    expect(eventWhen({ toDate: () => new Date('2027-01-09T12:00:00Z') }, null, now)).toBe('sábado, 9 de janeiro, 9h');
    expect(eventWhen(null)).toBe('Data a combinar');
  });
});
