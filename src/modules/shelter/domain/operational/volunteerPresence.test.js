import { describe, expect, it } from 'vitest';
import { forgottenExitAt, presenceState } from './volunteerPresence';

const at = (day, h, m = 0) => new Date(2026, 11, day, h, m).toISOString();
const now = new Date(2026, 11, 31, 15);

describe('presenceState', () => {
  it('separa quem está agora, quem esqueceu a saída e o que é de hoje', () => {
    const s = presenceState([
      { id: 'agora', check_in: at(31, 9), event_date: at(31, 9) },
      { id: 'ontem', check_in: at(30, 9), event_date: at(30, 9) },
      { id: 'feira', event_date: at(31, 16) },
      { id: 'cedo', event_date: at(31, 8) },
      { id: 'amanha', event_date: new Date(2027, 0, 1, 9).toISOString() },
      { id: 'feita', check_in: at(31, 6), check_out: at(31, 8), hours_logged: 2, event_date: at(31, 6) },
    ], now);
    expect(s.current.id).toBe('agora');
    expect(s.forgotten.id).toBe('ontem');
    expect(s.expected.map((p) => p.id)).toEqual(['cedo', 'feira']);
    expect(s.hoursToday).toBe(2);
  });

  it('plantão que virou a noite ainda é o atual', () => {
    const s = presenceState([{ id: 'n', check_in: at(30, 22), event_date: at(30, 22) }], new Date(2026, 11, 31, 6));
    expect(s.current.id).toBe('n');
    expect(s.forgotten).toBeNull();
  });
});

describe('forgottenExitAt', () => {
  it('usa o dia da chegada, ou a madrugada seguinte', () => {
    expect(forgottenExitAt(at(30, 9), '18:30', now)).toBe(at(30, 18, 30));
    expect(forgottenExitAt(at(30, 20), '01:00', now)).toBe(at(31, 1));
  });

  it('mesmo minuto da chegada dá zero, não 24 horas; erro de digitação é recusado', () => {
    const arrival = new Date(2026, 11, 29, 18, 5, 30).toISOString();
    expect(forgottenExitAt(arrival, '18:05', now)).toBe(at(29, 18, 5));
    expect(() => forgottenExitAt(at(29, 14), '13:00', now)).toThrow('Confira o horário');
  });

  it('recusa hora vazia ou futura', () => {
    expect(() => forgottenExitAt(at(30, 9), '', now)).toThrow('Informe a hora');
    expect(() => forgottenExitAt(at(30, 23), '22:00', now)).toThrow('ainda não chegou');
  });
});
