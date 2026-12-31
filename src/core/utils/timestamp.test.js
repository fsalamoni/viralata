import { describe, expect, it } from 'vitest';
import { parseTimestamp } from './timestamp';

describe('parseTimestamp', () => {
  it('data sem hora cai no próprio dia, em qualquer fuso', () => {
    expect(parseTimestamp('2026-08-07').toLocaleDateString('pt-BR')).toBe('07/08/2026');
  });

  it('aceita Timestamp serializado, ISO e devolve null para lixo', () => {
    expect(parseTimestamp({ seconds: 10 }).getTime()).toBe(10_000);
    expect(parseTimestamp('2026-08-07T12:00:00Z').getTime()).toBe(Date.UTC(2026, 7, 7, 12));
    expect(parseTimestamp('nada')).toBeNull();
  });
});
