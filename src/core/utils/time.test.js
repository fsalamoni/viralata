import { describe, expect, it } from 'vitest';
import { toLocalInput, todayISO } from './time';

describe('datas para campos de formulário', () => {
  it('usa o dia e a hora do aparelho, não os de UTC', () => {
    const late = new Date(2026, 0, 9, 22, 5);
    expect(todayISO(late)).toBe('2026-01-09');
    expect(toLocalInput(late)).toBe('2026-01-09T22:05');
  });

  it('ida e volta não desloca o horário', () => {
    const iso = new Date(2026, 5, 1, 8, 30).toISOString();
    expect(new Date(toLocalInput(iso)).toISOString()).toBe(iso);
  });

  it('valor vazio ou inválido vira campo vazio', () => {
    expect(toLocalInput(null)).toBe('');
    expect(toLocalInput('x')).toBe('');
  });
});
