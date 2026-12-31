import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';
import { ConfirmProvider } from '@/components/ui/confirm-provider';

const api = vi.hoisted(() => ({ settings: null, products: [], orders: [], save: vi.fn(async () => ({})) }));
const loaded = (data) => ({ data, isSuccess: true, isLoading: false, isPending: false, error: null });

vi.mock('@/modules/shelter/hooks/useShelterStore', () => ({
  useStoreSettings: () => loaded(api.settings),
  useStoreProducts: () => loaded(api.products),
  useStoreOrders: () => loaded(api.orders),
  useStoreQuestions: () => loaded([]),
  useProductForEdit: () => loaded(undefined),
  useStoreMutations: () => new Proxy({}, { get: () => ({ mutateAsync: api.save, isPending: false }) }),
}));

import StoreAdmin from './StoreAdmin.jsx';

const show = () => render(
  <MemoryRouter><ConfirmProvider><StoreAdmin club={{ id: 'c1', name: 'Abrigo Sol', whatsapp_number: '51999990000' }} actor={{ uid: 'u1', name: 'Ana' }} /></ConfirmProvider></MemoryRouter>,
);

beforeEach(() => { api.settings = null; api.products = []; api.orders = []; api.save.mockClear(); });

describe('StoreAdmin', () => {
  it('abre a loja em um toque, ainda sem publicar', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir a loja' }));
    expect(api.save.mock.calls[0][0].payload).toMatchObject({ enabled: true, public_visible: false, contact_whatsapp: '51999990000' });
  });

  it('só publica com produto à venda', () => {
    api.settings = { enabled: true, public_visible: false };
    const { unmount } = show();
    expect(screen.getByRole('button', { name: 'Publicar a loja' })).toBeDisabled();
    unmount();
    api.products = [{ id: 'p1', name: 'Camiseta', status: 'active', price_cents: 4500 }];
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar a loja' }));
    expect(api.save.mock.calls[0][0].payload.public_visible).toBe(true);
  });

  it('avisa quando o pedido pede mais do que há', () => {
    api.settings = { enabled: true, public_visible: true };
    api.products = [{ id: 'p1', name: 'Camiseta', status: 'active', price_cents: 5000, track_stock: true, stock_quantity: 1 }];
    api.orders = [{ id: 'o1', status: 'pending', buyer_name: 'Bia', contact: 'bia@example.org', total_cents: 9000, items: [{ product_id: 'p1', name: 'Camiseta', price_cents: 4500, qty: 2 }] }];
    show();
    expect(screen.getByText(/pediu 2 e há 1 em estoque/)).toBeInTheDocument();
    expect(screen.getByText(/no pedido, .*45,00; na loja, .*50,00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(api.save.mock.calls[0][0]).toMatchObject({ id: 'o1', status: 'confirmed' });
  });
});
