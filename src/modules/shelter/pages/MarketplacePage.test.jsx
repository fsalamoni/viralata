import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const market = vi.hoisted(() => ({ on: true, products: [] }));
const loaded = (data) => ({ data, isSuccess: true, isLoading: false, isPending: false, error: null });

vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlags: () => ({ isLoading: false }), useFeatureFlag: () => market.on }));
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/modules/shelter/hooks/useShelterStore', () => ({
  useMarket: () => loaded(market.products),
  useProductReviews: () => loaded([]),
  useProductQuestions: () => loaded([]),
  useAskQuestion: () => ({}),
}));

import MarketplacePage from './MarketplacePage.jsx';

const show = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/mercado']}>
      <Routes>
        <Route path="/mercado" element={<MarketplacePage />} />
        <Route path="/organizacoes" element={<p>Abrigos</p>} />
        <Route path="/login" element={<p>Entrar</p>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const product = (more) => ({ club_id: 'c1', shelter_name: 'Abrigo Sol', city: 'Porto Alegre', state: 'RS', settings: {}, category: 'other', price_cents: 2500, ...more });

describe('MarketplacePage', () => {
  it('com a flag desligada, leva aos abrigos', () => {
    market.on = false;
    show();
    expect(screen.getByText('Abrigos')).toBeInTheDocument();
    market.on = true;
  });

  it('sem produtos, diz o que fazer', () => {
    show();
    expect(screen.getByRole('heading', { name: 'Mercado' })).toBeInTheDocument();
    expect(screen.getByText('Nenhum produto à venda agora')).toBeInTheDocument();
  });

  it('busca, abre o produto e pede para entrar só ao comprar', () => {
    market.products = [product({ id: 'p1', name: 'Coleira' }), product({ id: 'p2', name: 'Caneca' })];
    show();
    fireEvent.change(screen.getByLabelText('Buscar produto'), { target: { value: 'colei' } });
    expect(screen.queryByRole('button', { name: /Caneca/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Coleira/ }));
    expect(screen.getByRole('link', { name: 'Abrigo Sol' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    expect(screen.getByText('Entrar')).toBeInTheDocument();
  });
});
