import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const state = vi.hoisted(() => ({ query: {} }));
vi.mock('../../hooks/useShelterLedger', () => ({ useShelterLedger: () => state.query }));
vi.mock('../../services/shelterLedgerService', async () => ({
  SHELTER_LEDGER_TYPE: { REVENUE: 'revenue', EXPENSE: 'expense' },
  SHELTER_FINANCE_PERIOD: { MONTHLY: 'monthly', SEMIANNUAL: 'semiannual', ANNUAL: 'annual', FULL: 'full' },
  SHELTER_FINANCE_PERIOD_LABELS: { monthly: 'Mensal', semiannual: 'Semestral', annual: 'Anual', full: 'Tudo' },
}));

import PublicAccountsTab from './PublicAccountsTab';

const year = new Date().getFullYear();
const money = (text) => (_, el) => el?.tagName === 'DD' && el.textContent.replace(/\s/g, ' ') === text;

beforeEach(() => { state.query = { data: [], isLoading: false, isError: false, refetch: vi.fn() }; });

describe('PublicAccountsTab', () => {
  it('mostra os totais do ano e nunca as observações', () => {
    state.query.data = [
      { id: 'a', type: 'revenue', category: 'Doações', value: 300, date: `${year}-01-10`, note: 'Pix da Maria Silva' },
      { id: 'b', type: 'expense', category: 'Ração', value: 120.5, date: `${year}-02-10`, note: 'Loja do João' },
      { id: 'c', type: 'revenue', category: 'Doações', value: 999, date: `${year - 1}-02-10` },
    ];
    const { container } = render(<PublicAccountsTab clubId="c1" />);
    expect(screen.getByText(money('R$ 300,00'))).toBeTruthy();
    expect(screen.getByText(money('R$ 120,50'))).toBeTruthy();
    expect(screen.getByText(money('R$ 179,50'))).toBeTruthy();
    expect(container.textContent).not.toMatch(/Maria|João/);
  });

  it('falha de leitura não vira "ainda sem prestação de contas"', () => {
    state.query.isError = true;
    render(<PublicAccountsTab clubId="c1" />);
    expect(screen.queryByText('Ainda sem prestação de contas')).toBeNull();
    expect(screen.getByRole('button', { name: /tentar/i })).toBeTruthy();
  });
});
