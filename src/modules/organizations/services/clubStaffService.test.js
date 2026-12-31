import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ docs: {}, denied: [] }));

vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('@/core/lib/logger', () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }));
vi.mock('firebase/firestore', () => {
  const read = (path) => {
    if (store.denied.some((p) => path.startsWith(p))) throw new Error(`permission-denied: ${path}`);
  };
  const snap = (path) => ({ id: path.split('/')[1], exists: () => path in store.docs, data: () => store.docs[path] });
  return {
    collection: (_db, name) => name,
    doc: (_db, name, id) => `${name}/${id}`,
    where: (field, _op, value) => [field, value],
    query: (name, ...filters) => ({ name, filters }),
    getDoc: async (path) => { read(path); return snap(path); },
    getDocs: async ({ name, filters }) => {
      read(name);
      const docs = Object.keys(store.docs)
        .filter((p) => p.startsWith(`${name}/`) && filters.every(([f, v]) => store.docs[p][f] === v));
      return { docs: docs.map(snap) };
    },
    setDoc: async (path, data) => { store.docs[path] = data; },
    deleteDoc: async (path) => { delete store.docs[path]; },
  };
});

const { listClubStaffIds, listPublicClubMembers, publishMember, publishMyMemberships } = await import('./clubStaffService');

const BIA = {
  club_id: 'c1', user_id: 'bia', role: 'member', permissions: { animals: true },
  user_name: 'Bia', user_email: 'bia@x.com', phone: '11 9', whatsapp: '11 8', address: 'Rua A',
};

beforeEach(() => {
  store.denied = [];
  store.docs = {
    'clubs/c1': { created_by: 'dona' },
    'club_members/c1_bia': { ...BIA },
    'club_members/c1_leo': { club_id: 'c1', user_id: 'leo', role: 'member', user_name: 'leo@x.com', user_email: 'leo@x.com' },
  };
});

describe('cópia pública da equipe', () => {
  it('não leva e-mail, telefone nem endereço que a pessoa não liberou', async () => {
    await publishMember('c1', 'bia');
    await publishMember('c1', 'leo');
    const [bia, leo] = await listPublicClubMembers('c1');
    expect(bia).toMatchObject({ user_name: 'Bia', role: 'member', permissions: { animals: true } });
    expect(JSON.stringify([bia, leo])).not.toMatch(/@x\.com|11 9|11 8|Rua A/);
  });

  it('mostra o que a pessoa liberou e apaga quando ela sai', async () => {
    store.docs['club_members/c1_bia'].privacy_map = { whatsapp: 'public' };
    await publishMyMemberships('bia');
    expect((await listPublicClubMembers('c1'))[0].whatsapp).toBe('11 8');
    delete store.docs['club_members/c1_bia'];
    await publishMember('c1', 'bia');
    expect(await listPublicClubMembers('c1')).toEqual([]);
  });
});

describe('listClubStaffIds', () => {
  it('funciona para quem é de fora, que não lê club_members', async () => {
    await publishMember('c1', 'bia');
    await publishMember('c1', 'leo');
    store.denied = ['club_members'];
    expect(await listClubStaffIds('c1', 'animals')).toEqual(['dona', 'bia']);
    expect(await listClubStaffIds('c1')).toEqual(['dona']);
  });

  it('avisa quem criou o abrigo mesmo sem nenhuma cópia publicada', async () => {
    expect(await listClubStaffIds('c1', 'animals')).toEqual(['dona']);
  });
});
