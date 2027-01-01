import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SwipeDeck } from './SwipeDeck';

window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));

const pets = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, photos: id === 'c' ? ['/c.png'] : [] }));
const layer = (id) => Number(screen.getByTestId(`swipe-card-${id}`).parentElement.style.zIndex);

// A carta afastada é um contexto de empilhamento próprio: sem ordem explícita, a
// terceira cobria a segunda e a foto que aparecia atrás não era a do próximo pet.
it('atrás de cada carta fica o próximo pet, também enquanto ela sai', () => {
  render(<SwipeDeck pets={pets} />);
  expect(layer('a')).toBeGreaterThan(layer('b'));
  expect(layer('b')).toBeGreaterThan(layer('c'));

  fireEvent.click(screen.getByTestId('swipe-button-pass'));
  expect(layer('a')).toBeGreaterThan(layer('b'));
  expect(layer('b')).toBeGreaterThan(layer('c'));
  expect(layer('c')).toBeGreaterThan(layer('d'));
});
