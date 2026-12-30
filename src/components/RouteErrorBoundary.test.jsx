import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import RouteErrorBoundary from './RouteErrorBoundary';

vi.mock('@/core/services/observabilityService', () => ({ recordClientError: vi.fn() }));
vi.mock('@/core/services/errorTracker', () => ({ captureError: vi.fn() }));

let boom;
function Screen() {
  if (boom) throw boom;
  return <p>conteúdo</p>;
}
const tree = (path) => (
  <>
    <nav>menu</nav>
    <RouteErrorBoundary path={path}><Screen /></RouteErrorBoundary>
  </>
);

describe('RouteErrorBoundary', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('isola a tela, mantém o menu e se recupera ao tentar de novo', () => {
    boom = new TypeError('x is undefined');
    render(tree('/a'));
    expect(screen.getByText('menu')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Esta parte da tela falhou');
    boom = null;
    fireEvent.click(screen.getByRole('button', { name: /tentar de novo/i }));
    expect(screen.getByText('conteúdo')).toBeTruthy();
  });

  it('limpa o erro ao trocar de rota', () => {
    boom = new Error('falha');
    const { rerender } = render(tree('/a'));
    boom = null;
    rerender(tree('/b'));
    expect(screen.getByText('conteúdo')).toBeTruthy();
  });

  it('chunk de deploy antigo pede para recarregar', () => {
    boom = new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js');
    render(tree('/a'));
    expect(screen.getByRole('button', { name: /recarregar/i })).toBeTruthy();
  });
});
