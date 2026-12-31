import { describe, it, expect } from 'vitest';
import { communityEventInputSchema, parseOrThrow } from './schemas';

const event = { title: 'Passeio no parque', starts_at: '2027-08-01T10:00:00.000Z' };
const ok = (data) => communityEventInputSchema.safeParse(data).success;

describe('communityEventInputSchema', () => {
  it('basta nome e quando; o resto fica vazio', () => {
    expect(communityEventInputSchema.parse(event)).toEqual({ ...event, description: '', location: '' });
  });

  it('sem dia e hora o evento não entra na agenda: explica o que falta', () => {
    expect(() => parseOrThrow(communityEventInputSchema, { title: 'Passeio' })).toThrow('Informe o dia e a hora.');
    expect(() => parseOrThrow(communityEventInputSchema, { ...event, starts_at: null })).toThrow('Informe o dia e a hora.');
    // O valor cru de <input type="datetime-local"> precisa virar ISO antes.
    expect(ok({ ...event, starts_at: '2027-08-01T10:00' })).toBe(false);
  });

  it('limites de tamanho', () => {
    expect(ok({ ...event, title: 'AB' })).toBe(false);
    expect(ok({ ...event, title: 'A'.repeat(201) })).toBe(false);
    expect(ok({ ...event, description: 'A'.repeat(4001) })).toBe(false);
    expect(ok({ ...event, location: 'A'.repeat(501) })).toBe(false);
  });
});
