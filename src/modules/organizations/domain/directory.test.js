import { expect, it } from 'vitest';
import { sortForVisitor } from './directory';

const CLUBS = [
  { id: 'z', name: 'Zelo', city: 'Santos' },
  { id: 'd', name: 'Destaque', city: 'Recife', featured: true },
  { id: 'a', name: 'Amigos', city: 'Porto Alegre' },
];
const ids = (home) => sortForVisitor(CLUBS, home).map((c) => c.id);

it('a cidade da pessoa vem primeiro, depois os destaques, depois por nome', () => {
  expect(ids('santos')).toEqual(['z', 'd', 'a']);
  expect(ids('')).toEqual(['d', 'a', 'z']);
});
