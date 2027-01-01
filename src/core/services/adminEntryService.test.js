import { describe, expect, it, vi } from 'vitest';

vi.mock('@/core/config/firebase', () => ({ db: {} }));
const { ENTRY_REASONS, entryReasonError, minutesLeft } = await import('./adminEntryService');
const { readFileSync } = await import('node:fs');

const now = Date.parse('2027-01-01T12:00:00Z');
const startedAgo = (minutes) => ({ started_at: new Date(now - minutes * 60_000).toISOString() });

describe('acesso da administração', () => {
  it('vale 60 minutos', () => {
    expect(minutesLeft(startedAgo(0), now)).toBe(60);
    expect(minutesLeft(startedAgo(59.5), now)).toBe(1);
    expect(minutesLeft(startedAgo(60), now)).toBe(0);
    expect(minutesLeft(startedAgo(600), now)).toBe(0);
    expect(minutesLeft({}, now)).toBe(0);
  });

  it('exige motivo da lista e explicação', () => {
    expect(entryReasonError({ category: '', text: 'x'.repeat(30) })).toMatch(/Escolha/);
    expect(entryReasonError({ category: 'support', text: `  ${'x'.repeat(19)}  ` })).toMatch(/pelo menos/);
    expect(entryReasonError({ category: 'support', text: 'x'.repeat(501) })).toMatch(/no máximo/);
    expect(entryReasonError({ category: 'support', text: 'x'.repeat(20) })).toBeNull();
  });

  it('usa as mesmas categorias das rules', () => {
    const list = readFileSync('firestore.rules', 'utf8').match(/reason_category in \[([^\]]+)\]/)[1];
    expect(list.match(/\w+/g)).toEqual(Object.keys(ENTRY_REASONS));
  });
});
