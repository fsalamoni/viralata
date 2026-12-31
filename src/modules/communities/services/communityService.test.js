import { beforeEach, describe, expect, it, vi } from 'vitest';

const docs = new Map();
const calls = [];
vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn() }));
vi.mock('./communityContentService', () => ({ deleteCommunityContent: async (id) => calls.push(`conteúdo ${id}`) }));
vi.mock('firebase/firestore', () => ({
  doc: (_, ...path) => path.join('/'),
  getDoc: async (path) => ({ id: path.split('/').pop(), exists: () => docs.has(path), data: () => docs.get(path) }),
  getDocs: async () => ({ docs: [] }),
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  deleteDoc: async (path) => calls.push(`documento ${path}`),
  updateDoc: async (path, data) => calls.push([path, data]),
  serverTimestamp: () => 'agora',
}));
const { deleteCommunity, updateCommunity } = await import('./communityService');

describe('comunidade: excluir e salvar', () => {
  beforeEach(() => {
    calls.length = 0;
    docs.clear();
    docs.set('communities/c1', { owner_id: 'dona' });
    docs.set('users/zoe', { role: 'platform_admin' });
  });

  it('quem só administra é recusado antes de qualquer coisa ser apagada', async () => {
    await expect(deleteCommunity('c1', { uid: 'ana' })).rejects.toThrow('Só quem criou');
    expect(calls).toEqual([]);
  });

  it.each(['dona', 'zoe'])('dono e plataforma apagam o conteúdo antes do documento (%s)', async (uid) => {
    await deleteCommunity('c1', { uid });
    expect(calls).toEqual(['conteúdo c1', 'documento communities/c1']);
  });

  it('salvar um campo não apaga os outros', async () => {
    await updateCommunity('c1', { name: ' Nova ' }, { uid: 'dona' });
    expect(calls).toEqual([['communities/c1', { name: 'Nova', updated_at: 'agora' }]]);
    await expect(updateCommunity('c1', { name: ' ' }, { uid: 'dona' })).rejects.toThrow('Informe o nome');
  });
});
