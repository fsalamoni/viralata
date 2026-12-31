import { expect, it } from 'vitest';
import { plural } from './plural';

it('escolhe singular ou plural', () => {
  expect(plural(1, 'membro')).toBe('1 membro');
  expect(plural(0, 'membro')).toBe('0 membros');
  expect(plural(undefined, 'item', 'itens')).toBe('0 itens');
});
