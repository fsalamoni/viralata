import { describe, expect, it } from 'vitest';
import {
  POST_STATUS, derivePostStatus, filterMuralPosts, normalizeMuralPostInput, postDateMs, publicMuralPosts, sortMuralPosts, statusFields,
} from './mural.js';

const NOW = new Date('2026-08-28T12:00:00Z').getTime();
const DAY = 86400000;
const ids = (posts) => posts.map((p) => p.id);
const normalize = (input) => normalizeMuralPostInput({ title: 'R', ...input }, NOW);

describe('situação', () => {
  it('publicação antiga, sem status, está no ar', () => {
    expect(derivePostStatus({ title: 'x' }, NOW)).toBe(POST_STATUS.PUBLISHED);
  });

  it('a agendada entra no ar sozinha na hora marcada', () => {
    const post = { status: 'scheduled', scheduled_for: NOW };
    expect(derivePostStatus(post, NOW - 1)).toBe(POST_STATUS.SCHEDULED);
    expect(derivePostStatus(post, NOW)).toBe(POST_STATUS.PUBLISHED);
  });

  it('data à frente agenda, data passada ou vazia publica, e o rascunho guarda a data', () => {
    expect(normalize({ scheduled_for: NOW + DAY })).toMatchObject({ status: 'scheduled', scheduled_for: NOW + DAY });
    expect(normalize({ scheduled_for: NOW - DAY })).toMatchObject({ status: 'published', scheduled_for: null });
    expect(normalize({ status: 'draft', scheduled_for: NOW + DAY })).toMatchObject({ status: 'draft', scheduled_for: NOW + DAY });
    expect(normalize({ status: 'archived' }).status).toBe('archived');
    expect(normalize({ status: 'qualquer' }).status).toBe('published');
  });

  it('o formulário não mexe em fixada nem em marcadores antigos', () => {
    expect(normalize({ pinned: true, tags: ['a'] })).not.toHaveProperty('pinned');
    expect(normalize({ pinned: true, tags: ['a'] })).not.toHaveProperty('tags');
  });
});

describe('data da publicação', () => {
  it('conta do dia em que saiu, não do dia em que foi escrita', () => {
    expect(postDateMs({ created_at_ms: 1 })).toBe(1);
    expect(postDateMs({ created_at_ms: 1, status: 'scheduled', scheduled_for: 5 })).toBe(5);
    expect(postDateMs({ created_at_ms: 1, status: 'published', published_at_ms: 7 })).toBe(7);
  });

  it('publicar rascunho usa agora; arquivar e voltar mantém a data', () => {
    const draft = { status: 'draft', created_at_ms: 1 };
    expect(statusFields(draft, 'published', NOW)).toEqual({ status: 'published', scheduled_for: null, published_at_ms: NOW });
    const live = { status: 'scheduled', scheduled_for: NOW - DAY, created_at_ms: 1 };
    const archived = { ...live, ...statusFields(live, 'archived', NOW) };
    expect(archived.published_at_ms).toBe(NOW - DAY);
    expect(statusFields(archived, 'published', NOW).published_at_ms).toBe(NOW - DAY);
  });
});

describe('lista', () => {
  const posts = [
    { id: 'velha', title: 'Mutirão de adoção', created_at_ms: NOW - 5 * DAY },
    { id: 'nova', content: 'Precisamos de ração', created_at_ms: NOW - DAY, tags: ['doação'] },
    { id: 'fixada', created_at_ms: NOW - 9 * DAY, pinned: true, pinned_at: NOW - DAY },
    { id: 'fixada-agora', created_at_ms: NOW - 20 * DAY, pinned: true, pinned_at: NOW },
    { id: 'rascunho', status: 'draft', created_at_ms: NOW },
    { id: 'futura', status: 'scheduled', scheduled_for: NOW + DAY, created_at_ms: NOW },
    { id: 'arquivada', status: 'archived', created_at_ms: NOW },
  ];

  it('o público vê só o que está no ar, com as fixadas no topo', () => {
    expect(ids(publicMuralPosts(posts, NOW))).toEqual(['fixada-agora', 'fixada', 'nova', 'velha']);
    expect(publicMuralPosts(undefined, NOW)).toEqual([]);
  });

  it('busca sem acento em título, texto e marcadores', () => {
    expect(ids(filterMuralPosts(posts, { search: 'ADOCAO' }, NOW))).toEqual(['velha']);
    expect(ids(filterMuralPosts(posts, { search: 'doacao' }, NOW))).toEqual(['nova']);
    expect(ids(filterMuralPosts(posts, { status: 'draft' }, NOW))).toEqual(['rascunho']);
  });

  it('ordenar não muda a lista recebida', () => {
    const before = ids(posts);
    sortMuralPosts(posts);
    expect(ids(posts)).toEqual(before);
  });
});
