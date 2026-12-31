/** Exclusão de conta (LGPD Art. 18 VI): conferências antes de apagar e etapas independentes. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  auth: { currentUser: null },
  setDoc: vi.fn(async () => {}),
  deleteUser: vi.fn(async () => {}),
  audit: vi.fn(async () => {}),
  listMyClubs: vi.fn(async () => []),
  listClubMembers: vi.fn(async () => []),
}));

vi.mock('@/core/config/firebase', () => ({ db: {}, auth: m.auth }));
vi.mock('firebase/auth', () => ({ deleteUser: m.deleteUser }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  collectionGroup: vi.fn(() => ({})),
  doc: (_db, ...path) => ({ path: path.join('/') }),
  query: vi.fn(() => ({})),
  where: vi.fn(),
  orderBy: vi.fn(),
  serverTimestamp: () => 'agora',
  getDoc: vi.fn(async () => ({ exists: () => true, data: () => ({ role: 'user', phone: '11999', fcm_tokens: ['x'] }) })),
  getDocs: vi.fn(async () => { throw new Error('recusado'); }),
  setDoc: m.setDoc,
  deleteDoc: vi.fn(async () => {}),
  writeBatch: vi.fn(),
}));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: m.audit }));
vi.mock('@/modules/communities/services/communityService', () => ({ removeCommunityMember: vi.fn() }));
vi.mock('@/modules/organizations/services/clubService', () => ({
  listMyClubs: m.listMyClubs, listClubMembers: m.listClubMembers, leaveClub: vi.fn(async () => {}),
}));
vi.mock('@/modules/shelter/services/adoptionService', () => ({
  cancelApplication: vi.fn(), listMyApplications: vi.fn(async () => []),
}));

import { deleteMyAccount } from './deleteAccountService';

const user = { uid: 'u1' };
const loginHa = (min) => { m.auth.currentUser = { uid: 'u1', metadata: { lastSignInTime: new Date(Date.now() - min * 6e4).toUTCString() } }; };

beforeEach(() => {
  vi.clearAllMocks();
  loginHa(1);
});

describe('deleteMyAccount', () => {
  it('exige alguém conectado', async () => {
    m.auth.currentUser = null;
    await expect(deleteMyAccount(user)).rejects.toThrow('Entre na sua conta para continuar.');
  });

  it('login antigo: recusa sem apagar nada', async () => {
    loginHa(10);
    await expect(deleteMyAccount(user)).rejects.toMatchObject({ code: 'auth/requires-recent-login' });
    expect(m.setDoc).not.toHaveBeenCalled();
  });

  it('única pessoa na administração de um abrigo: recusa sem apagar nada', async () => {
    m.listMyClubs.mockResolvedValue([{ id: 'c1', name: 'Patas', my_role: 'admin' }]);
    m.listClubMembers.mockResolvedValue([{ user_id: 'u1', role: 'admin' }, { user_id: 'u2', role: 'member' }]);
    await expect(deleteMyAccount(user)).rejects.toMatchObject({ code: 'account/only-shelter-admin', shelters: ['Patas'] });
    expect(m.setDoc).not.toHaveBeenCalled();
  });

  it('com outra pessoa na administração, segue; etapas recusadas não impedem a exclusão', async () => {
    m.listMyClubs.mockResolvedValue([{ id: 'c1', name: 'Patas', my_role: 'admin' }]);
    m.listClubMembers.mockResolvedValue([{ user_id: 'u1', role: 'admin' }, { user_id: 'u2', role: 'admin' }]);
    await deleteMyAccount(user);
    const [ref, data, options] = m.setDoc.mock.calls.at(-1);
    expect(ref.path).toBe('users/u1');
    expect(options).toBeUndefined(); // troca o documento inteiro
    expect(data).toMatchObject({ role: 'user', deleted: true, full_name: '[conta excluída]' });
    expect(data).not.toHaveProperty('phone');
    expect(data).not.toHaveProperty('banned');
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'user_account_deleted_partial' }));
    expect(m.deleteUser).toHaveBeenCalled();
  });
});
