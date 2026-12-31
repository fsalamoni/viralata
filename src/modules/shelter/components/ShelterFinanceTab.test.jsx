import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const store = vi.hoisted(() => ({ flag: false, docs: {}, deleted: [], set: [], fail: false }));

vi.mock('@/core/config/firebase', () => ({ db: {}, storage: {} }));
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', displayName: 'Ana' } }) }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => store.flag }));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn(async () => ({ ok: true })) }));
vi.mock('firebase/firestore', () => {
  const list = async (c) => {
    if (store.fail) throw new Error('offline');
    return { docs: (store.docs[c.path] || []).map((d) => ({ id: d.id, data: () => d })) };
  };
  const missing = async () => ({ exists: () => false, data: () => undefined });
  return {
    collection: (_, ...p) => ({ path: p.join('/') }),
    doc: (base, ...p) => {
      const path = [base.path, ...p].filter(Boolean).join('/');
      // Igual ao SDK: documento tem número par de segmentos.
      if (path.split('/').length % 2) throw new Error(`Invalid document reference: ${path}`);
      return { path, id: p.at(-1) };
    },
    query: (c) => c,
    orderBy: () => null,
    where: () => null,
    limit: () => null,
    getDocs: list,
    getDocsFromServer: list,
    getDoc: missing,
    getDocFromServer: missing,
    setDoc: async (ref, data) => { store.set.push([ref.path, data]); },
    updateDoc: vi.fn(),
    writeBatch: vi.fn(),
    deleteDoc: async (ref) => { store.deleted.push(ref.path); },
  };
});

const { ShelterFinanceTab } = await import('./ShelterFinanceTab');

const year = new Date().getFullYear();
const today = `${year}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`;

function open(props) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}><ShelterFinanceTab clubId="c1" canManage isAdmin {...props} /></QueryClientProvider>,
  );
}

beforeEach(() => {
  Object.assign(store, {
    flag: false, deleted: [], set: [], fail: false,
    docs: { 'clubs/c1/shelter_ledger': [{ id: 'e1', type: 'expense', category: 'Ração', value: 50, date: today }] },
  });
});

describe('ShelterFinanceTab', () => {
  it('excluir apaga o documento certo (antes dizia "removido" sem apagar)', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    open();
    fireEvent.click(await screen.findByLabelText('Remover lançamento'));
    await waitFor(() => expect(store.deleted).toEqual(['clubs/c1/shelter_ledger/e1']));
  });

  it('com a flag desligada, nada novo aparece', async () => {
    open();
    await screen.findByLabelText('Remover lançamento');
    expect(screen.queryByText('Importar extrato')).toBeNull();
    expect(screen.queryByText(`Orçamento de ${year}`)).toBeNull();
    expect(screen.queryByLabelText('Estornar lançamento')).toBeNull();
  });

  it('falha de leitura não vira "nenhum lançamento"', async () => {
    store.fail = true;
    open();
    expect(await screen.findByText('Não foi possível carregar a prestação de contas')).toBeTruthy();
  });

  it('com a flag ligada, corrige por estorno e não por exclusão', async () => {
    store.flag = true;
    open();
    fireEvent.click(await screen.findByLabelText('Estornar lançamento'));
    expect(screen.queryByLabelText('Remover lançamento')).toBeNull();
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: 'valor errado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Estornar' }));
    await waitFor(() => expect(store.set).toHaveLength(1));
    expect(store.set[0]).toMatchObject(['clubs/c1/shelter_ledger/rev_e1', { value: -50, date: today, reversal_of: 'e1' }]);
  });

  it('quem não gerencia não vê ações', async () => {
    store.flag = true;
    open({ canManage: false, isAdmin: false });
    await screen.findByText(`Orçamento de ${year}`);
    expect(screen.queryByText('Importar extrato')).toBeNull();
    expect(screen.queryByLabelText('Estornar lançamento')).toBeNull();
  });
});
