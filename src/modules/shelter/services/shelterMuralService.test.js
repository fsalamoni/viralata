import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  setDoc: vi.fn(), updateDoc: vi.fn(), getDocs: vi.fn(), batchDelete: vi.fn(), commit: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  collection: (_db, name) => name,
  doc: (_db, name, id) => (id ? `${name}/${id}` : { id: 'novo' }),
  query: (...args) => args,
  where: (...args) => args,
  serverTimestamp: () => 'agora',
  arrayUnion: (id) => ({ union: id }),
  arrayRemove: (id) => ({ remove: id }),
  writeBatch: () => ({ delete: fs.batchDelete, commit: fs.commit }),
  setDoc: fs.setDoc,
  updateDoc: fs.updateDoc,
  getDocs: fs.getDocs,
}));
vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn() }));

const {
  createMuralPost, deleteMuralPost, setCommentHidden, setPostPinned, setPostStatus, updateMuralPost,
} = await import('./shelterMuralService');

const USER = { uid: 'u1', displayName: 'Ana' };
const NOW = new Date('2026-08-28T12:00:00Z').getTime();
const DAY = 86400000;
const written = () => fs.updateDoc.mock.calls[0][1];

beforeEach(() => vi.clearAllMocks());

describe('shelterMuralService', () => {
  it('cria já no ar, com as interações escolhidas', async () => {
    expect(await createMuralPost('c1', { title: 'Oi', allow_interaction: 'likes' }, USER, null, NOW)).toBe('novo');
    expect(fs.setDoc.mock.calls[0][1]).toMatchObject({
      club_id: 'c1', author_id: 'u1', author_name: 'Ana', status: 'published', scheduled_for: null,
      allow_likes: true, allow_comments: false, likes_count: 0, created_at_ms: NOW,
    });
  });

  it('recusa publicação vazia e quem não entrou', async () => {
    await expect(createMuralPost('c1', { title: ' ' }, USER, null, NOW)).rejects.toThrow('Escreva');
    await expect(createMuralPost('c1', { title: 'Oi' }, null, null, NOW)).rejects.toThrow('Entre na sua conta');
  });

  it('editar o que está no ar não tira do topo nem muda a data', async () => {
    const post = { id: 'p1', status: 'published', created_at_ms: NOW - DAY, pinned: true, pinned_at: NOW - DAY };
    await updateMuralPost(post, { title: 'Novo', status: 'published' }, USER, NOW);
    expect(written()).toMatchObject({ title: 'Novo', edited: true, published_at_ms: NOW - DAY });
    expect(written()).not.toHaveProperty('pinned');
    expect(written()).not.toHaveProperty('pinned_at');
  });

  it('publicar um rascunho pelo formulário vale a data de agora, sem marcar como editada', async () => {
    await updateMuralPost({ id: 'p1', status: 'draft', created_at_ms: 1 }, { title: 'x', status: 'published' }, USER, NOW);
    expect(written()).toMatchObject({ status: 'published', published_at_ms: NOW });
    expect(written()).not.toHaveProperty('edited');
  });

  it('muda a situação, fixa e solta', async () => {
    await setPostStatus({ id: 'p1', created_at_ms: 1 }, 'archived', USER, NOW);
    expect(written()).toMatchObject({ status: 'archived', published_at_ms: 1 });
    await setPostPinned({ id: 'p1' }, true, USER, NOW);
    expect(fs.updateDoc.mock.calls[1][1]).toMatchObject({ pinned: true, pinned_at: NOW });
    await setPostPinned({ id: 'p1' }, false, USER, NOW);
    expect(fs.updateDoc.mock.calls[2][1]).toMatchObject({ pinned: false, pinned_at: null });
  });

  it('exclui mesmo com curtidas, levando os comentários junto', async () => {
    fs.getDocs.mockResolvedValue({ docs: [{ ref: 'a' }, { ref: 'b' }] });
    await deleteMuralPost({ id: 'p1', club_id: 'c1', likes_count: 3 }, USER);
    expect(fs.batchDelete.mock.calls.flat()).toEqual(['a', 'b', 'club_posts/p1']);
    expect(fs.commit).toHaveBeenCalledOnce();
  });

  it('oculta e volta a mostrar um comentário', async () => {
    await setCommentHidden('p1', 'c9', true, USER);
    await setCommentHidden('p1', 'c9', false, USER);
    expect(fs.updateDoc.mock.calls.map((c) => c[1]['moderation.hidden_comment_ids'])).toEqual([{ union: 'c9' }, { remove: 'c9' }]);
  });
});
