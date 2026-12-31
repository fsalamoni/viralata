/** Exportação de dados (LGPD Art. 18 V): uma parte recusada não derruba o arquivo. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { denied, getDocs } = vi.hoisted(() => {
  const refused = new Set();
  return {
    denied: refused,
    getDocs: vi.fn(async (ref) => {
      if (refused.has(ref.path)) throw Object.assign(new Error('recusado'), { code: 'permission-denied' });
      return { docs: [{ id: 'd1', data: () => ({ origem: ref.path }) }] };
    }),
  };
});

vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  collection: (_db, ...path) => ({ path: path.join('/') }),
  collectionGroup: (_db, path) => ({ path }),
  doc: (_db, ...path) => ({ path: path.join('/') }),
  query: (ref) => ref,
  where: vi.fn(),
  orderBy: vi.fn(),
  getDoc: vi.fn(async () => ({ exists: () => true, data: () => ({ email: 'a@demo.test' }) })),
  getDocs,
}));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn(async () => {}) }));
vi.mock('@/modules/shelter/services/adoptionService', () => ({ listMyApplications: vi.fn(async () => []) }));
vi.mock('@/modules/shelter/services/fosterService', () => ({ listMyFosterPlacements: vi.fn(async () => []) }));
vi.mock('@/modules/shelter/services/shelterStoreService', () => ({ listMyOrders: vi.fn(async () => []) }));

import { BY_FIELD, exportMyData } from './dataExportService';

beforeEach(() => denied.clear());

describe('exportMyData', () => {
  it('exige o uid', async () => {
    await expect(exportMyData()).rejects.toThrow('Entre na sua conta para continuar.');
  });

  it('traz perfil, termos aceitos, coleções e as próprias mensagens', async () => {
    const data = await exportMyData('u1');
    expect(data.nao_incluido).toEqual([]);
    expect(data.profile.email).toBe('a@demo.test');
    expect(data.terms_acceptances[0].origem).toBe('users/u1/terms_acceptances');
    expect(data.conversations[0].my_messages[0].origem).toBe('conversations/d1/messages');
    for (const [key, [col]] of Object.entries(BY_FIELD)) expect(data[key][0].origem).toBe(col);
  });

  it('uma recusa vai para nao_incluido e o resto continua no arquivo', async () => {
    denied.add('club_posts');
    const data = await exportMyData('u1');
    expect(data.nao_incluido).toEqual(['club_posts']);
    expect(data.club_posts).toBeNull();
    expect(data.pets).toHaveLength(1);
  });
});
