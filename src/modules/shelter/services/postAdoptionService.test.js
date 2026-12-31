import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = {};
const updateDoc = vi.fn(async () => {});
const batchOps = [];
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  deleteField: () => '__delete__',
  doc: (_db, ...path) => ({ path: path.join('/') }),
  getDoc: async (ref) => ({ exists: () => ref.path in store, id: ref.path.split('/').pop(), data: () => store[ref.path] }),
  getDocs: vi.fn(),
  limit: vi.fn(),
  query: vi.fn(),
  serverTimestamp: () => '__now__',
  updateDoc: (...a) => updateDoc(...a),
  writeBatch: () => ({ update: (ref, data) => batchOps.push([ref.path, data]), commit: async () => {} }),
}));
vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn(async () => {}) }));
const createNotification = vi.fn(async () => {});
const notifyUsers = vi.fn(async () => {});
vi.mock('@/core/services/notificationService', () => ({
  NOTIFICATION_TYPE: { GENERIC: 'generic' },
  createNotification: (...a) => createNotification(...a),
  notifyUsers: (...a) => notifyUsers(...a),
}));
vi.mock('@/modules/organizations/services/clubStaffService', () => ({ listClubStaffIds: async () => ['dona'] }));
const createDevolution = vi.fn(async () => {});
const updateAdopterHistory = vi.fn(async () => {});
vi.mock('@/modules/pets/services/petHistoryService', () => ({
  createDevolution: (...a) => createDevolution(...a),
  updateAdopterHistory: (...a) => updateAdopterHistory(...a),
  listAdoptersHistory: async () => [{ id: 'h0', adopter_uid: 'ana', end_date: '2020-01-01' }, { id: 'h1', adopter_uid: 'ana' }],
}));
vi.mock('@/modules/pets/services/petService', () => ({ ensureCanMutatePet: vi.fn(async () => {}) }));
vi.mock('@/modules/shelter/services/timelineService', () => ({ addTimelineEvent: vi.fn(async () => {}) }));

const svc = await import('./postAdoptionService');
const PATH = 'clubs/c1/post_adoption/a1';
const ana = { uid: 'ana', displayName: 'Ana' };

beforeEach(() => {
  vi.clearAllMocks();
  batchOps.length = 0;
  store[PATH] = { status: 'active', adopter_uid: 'ana', adopter_name: 'Ana', pet_id: 'p1', pet_name: 'Mel' };
});

describe('acompanhamento depois da adoção', () => {
  it('guarda a resposta na etapa certa e avisa a equipe', async () => {
    await svc.submitCheckIn('c1', 'a1', 2, { mood: 'help', note: 'Não come' }, ana);
    expect(updateDoc.mock.calls[0][1]['check_ins.2']).toMatchObject({ mood: 'help', note: 'Não come' });
    expect(notifyUsers).toHaveBeenCalledWith(['dona'], expect.objectContaining({
      title: 'Ajuda com Mel', message: 'Ana: Preciso de ajuda. Não come',
    }));
  });

  it('recusa resposta de outra pessoa e resposta fora do modelo', async () => {
    await expect(svc.submitCheckIn('c1', 'a1', 0, { mood: 'ok' }, { uid: 'joao' })).rejects.toThrow(/quem adotou/);
    await expect(svc.submitCheckIn('c1', 'a1', 0, { mood: 'xyz' }, ana)).rejects.toThrow();
    expect(updateDoc).not.toHaveBeenCalled();
  });

  it('a devolução pedida não muda o pet; a confirmada devolve o pet à busca', async () => {
    await svc.requestReturn('c1', 'a1', 'Mudança de cidade', ana);
    expect(batchOps).toEqual([]);

    await svc.confirmReturn('c1', 'a1', '', { uid: 'dona' });
    expect(batchOps.map(([path, data]) => [path, data.status])).toEqual([[PATH, 'returned'], ['pets/p1', 'available']]);
    expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'ana', link: '/adocoes/c1/a1' }));
    expect(updateAdopterHistory).toHaveBeenCalledWith('p1', 'h1', expect.objectContaining({ status: 'returned' }), { uid: 'dona' });
    expect(createDevolution).toHaveBeenCalledWith('p1', expect.objectContaining({ returned_by_uid: 'ana', returned_by_name: 'Ana' }), { uid: 'dona' });
  });

  it('não aceita nada depois de encerrado', async () => {
    store[PATH].status = 'returned';
    await expect(svc.confirmReturn('c1', 'a1', 'x', { uid: 'dona' })).rejects.toThrow(/encerrado/);
  });
});
