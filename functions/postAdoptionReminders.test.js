import { describe, expect, it, vi } from 'vitest';
import { runPostAdoptionReminders, stepsToRemind } from './postAdoptionReminders.js';

const NINE_AM = new Date('2026-03-10T12:00:00.000Z');
const logger = { info: vi.fn(), error: vi.fn() };
const post = (extra = {}) => ({
  status: 'active',
  adopter_uid: 'ana',
  pet_name: 'Mel',
  milestones: [
    { source_milestone_index: 0, title: 'Três semanas', scheduled_for: '2026-02-08T12:00:00.000Z' },
    { source_milestone_index: 1, title: 'Três meses', scheduled_for: '2026-03-03T12:00:00.000Z' },
    { source_milestone_index: 2, title: 'Um ano', scheduled_for: '2026-05-02T12:00:00.000Z' },
  ],
  ...extra,
});

function fakeDb(posts) {
  const sets = [];
  const updates = [];
  return {
    sets,
    updates,
    collectionGroup: vi.fn(() => ({
      get: async () => ({
        docs: posts.map((data, i) => ({ id: `a${i}`, ref: { path: `clubs/c1/post_adoption/a${i}` }, data: () => data })),
      }),
    })),
    collection: () => ({ doc: () => ({}) }),
    batch: () => ({
      set: (_ref, data) => sets.push(data),
      update: (ref, data) => updates.push([ref.path, data]),
      commit: async () => {},
    }),
  };
}

describe('lembretes depois da adoção', () => {
  it('escolhe só etapas vencidas, sem resposta e ainda não avisadas', () => {
    const ids = (p) => stepsToRemind(p, NINE_AM).map((m) => m.source_milestone_index);
    expect(ids(post())).toEqual([0, 1]);
    expect(ids(post({ check_ins: { 0: { mood: 'ok' } } }))).toEqual([1]);
    expect(ids(post({ reminded_steps: [0, 1] }))).toEqual([]);
    expect(ids(post({ status: 'returned' }))).toEqual([]);
    expect(ids(post({ return_requested_at: '2026-03-01' }))).toEqual([]);
  });

  it('manda um aviso por adoção, com o endereço do pedido', async () => {
    const db = fakeDb([post(), post({ reminded_steps: [0, 1] })]);
    expect(await runPostAdoptionReminders({ db, logger, now: NINE_AM })).toEqual({ sent: 1 });
    expect(db.sets).toHaveLength(1);
    expect(db.sets[0]).toMatchObject({ user_id: 'ana', title: 'Como Mel está?', link: '/adocoes/c1/a0', read: false });
    expect(db.updates[0][0]).toBe('clubs/c1/post_adoption/a0');
  });

  it('fora das 9h de Brasília não lê nada', async () => {
    const db = fakeDb([post()]);
    await runPostAdoptionReminders({ db, logger, now: new Date('2026-03-10T15:00:00.000Z') });
    expect(db.collectionGroup).not.toHaveBeenCalled();
  });
});
