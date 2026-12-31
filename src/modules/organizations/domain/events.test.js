import { describe, expect, it } from 'vitest';
import { nextEventDate, overallRsvp, splitEvents } from './events';

const NOW = new Date(2026, 11, 31, 15).getTime();

describe('eventos do abrigo', () => {
  it('a data do evento é a próxima; o que começou hoje cedo ainda conta', () => {
    const past = new Date(2026, 10, 1).toISOString();
    const today = new Date(2026, 11, 31, 9).toISOString();
    const later = new Date(2027, 0, 9).toISOString();
    expect(nextEventDate([later, today, past], NOW)).toBe(today);
    expect(nextEventDate([past], NOW)).toBe(past);
    expect(nextEventDate([null, ''], NOW)).toBeNull();
  });

  it('separa os que passaram e mantém os sem data entre os próximos', () => {
    const { upcoming, past } = splitEvents([
      { id: 'a', starts_at: new Date(2026, 10, 1).toISOString() },
      { id: 'b', starts_at: null },
      { id: 'c', starts_at: new Date(2026, 11, 1).toISOString() },
    ], NOW);
    expect(upcoming.map((e) => e.id)).toEqual(['b']);
    expect(past.map((e) => e.id)).toEqual(['c', 'a']);
  });

  it('quem vai a uma das datas vai ao evento', () => {
    expect(overallRsvp(['not_going', 'going'], 'not_going')).toBe('going');
    expect(overallRsvp(['not_going'], 'not_going')).toBe('not_going');
  });
});
