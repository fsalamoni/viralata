import { describe, it, expect, beforeEach, vi } from 'vitest';

// Documentos por caminho: `docs` responde às leituras; `writes` guarda o que foi gravado.
let docs;
let writes;
let nextId;
const last = (path) => path.split('/').pop();
const snap = (path) => ({ id: last(path), exists: () => path in docs, data: () => docs[path] });
const record = (op) => (ref, data) => { writes.push([op, ref.path, data]); };

vi.mock('@/core/config/firebase', () => ({ db: { path: '' } }));
vi.mock('@/core/lib/logger', () => ({ logger: { warn: vi.fn() } }));
vi.mock('firebase/firestore', () => {
  const ref = (base, ...parts) => ({ path: [base.path, ...parts].filter(Boolean).join('/') });
  return {
    collection: ref,
    doc: (base, ...parts) => (parts.length ? ref(base, ...parts) : ref(base, `novo${nextId++}`)),
    getDoc: async (r) => snap(r.path),
    getDocs: async (q) => ({
      docs: Object.keys(docs).filter((p) => p.startsWith(`${q.path}/`) && !p.slice(q.path.length + 1).includes('/')).map(snap),
    }),
    query: (col) => col,
    where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), serverTimestamp: () => 'agora',
    addDoc: async (col, data) => { const r = ref(col, `novo${nextId++}`); record('add')(r, data); return { ...r, id: last(r.path) }; },
    updateDoc: async (r, data) => record('update')(r, data),
    writeBatch: () => ({ set: record('set'), update: record('update'), delete: record('delete'), commit: async () => {} }),
  };
});
const audit = vi.fn();
const notifyUsers = vi.fn();
const updatePet = vi.fn();
const addTimelineEvent = vi.fn();
let participations;
vi.mock('@/core/services/auditService', () => ({ safeCreateAuditLog: async (...a) => audit(...a) }));
vi.mock('@/core/services/notificationService', () => ({ notifyUsers: async (...a) => notifyUsers(...a) }));
vi.mock('@/modules/pets/services/petService', () => ({ updatePet: async (...a) => updatePet(...a) }));
vi.mock('@/modules/shelter/services/timelineService', () => ({ addTimelineEvent: async (...a) => addTimelineEvent(...a) }));
vi.mock('@/modules/shelter/services/volunteerParticipationService', () => ({ listParticipations: async () => participations }));

const S = await import('./exhibitionService');

const ACTOR = { uid: 'u1', displayName: 'Ana' };
const FAIR = 'clubs/c1/exhibitions/f1';
const START = '2027-01-10T12:00:00.000Z';
const END = '2027-01-10T17:00:00.000Z';
const input = { title: 'Feira da praça', venue: { address: 'Praça XV' }, datetime_start: START, datetime_end: END };
const written = (path) => writes.filter(([, p]) => p === path).map(([, , data]) => data);

beforeEach(() => {
  vi.clearAllMocks();
  nextId = 1;
  writes = [];
  participations = [
    { id: 'part1', volunteer_uid: 'v1', shift_id: 's1', event_date: START },
    { id: 'part2', volunteer_uid: 'v2', shift_id: 's2', event_date: START, check_in: START },
  ];
  docs = {
    [FAIR]: { ...input, shelter_club_id: 'c1', organizer_uid: 'u1', status: 'scheduled', pet_ids: ['p1', 'p2'], external_pets: [] },
    [`${FAIR}/shifts/s1`]: { start_at: START, end_at: END, slots_total: 2, slots_filled: 1 },
    [`${FAIR}/shifts/s0`]: { start_at: START, end_at: END, deleted_at: START },
  };
});

describe('marcar e editar', () => {
  it('nasce marcada, com quem criou como organizador, e devolve o código', async () => {
    expect(await S.createExhibition('c1', input, ACTOR)).toBe('novo1');
    expect(writes[0][2]).toMatchObject({ status: 'scheduled', organizer_uid: 'u1', shelter_club_id: 'c1', pet_ids: [] });
    expect(audit).toHaveBeenCalledOnce();
  });

  it('sem conta ou com dado inválido, nada é gravado', async () => {
    await expect(S.createExhibition('c1', input, null)).rejects.toThrow('Entre na sua conta');
    await expect(S.createExhibition('c1', { ...input, title: 'x' }, ACTOR)).rejects.toThrow();
    expect(writes).toEqual([]);
  });

  it('mudou a data: escalas e quem ainda não chegou vão junto, com aviso', async () => {
    await S.updateExhibition('c1', 'f1', { datetime_start: '2027-01-11T12:00:00.000Z', datetime_end: '2027-01-11T17:00:00.000Z' }, ACTOR);
    expect(written(`${FAIR}/shifts/s1`)[0]).toMatchObject({ start_at: '2027-01-11T12:00:00.000Z', end_at: '2027-01-11T17:00:00.000Z' });
    expect(written(`${FAIR}/shifts/s0`)).toEqual([]);
    expect(written('clubs/c1/volunteer_participations/part1')[0].event_date).toBe('2027-01-11T12:00:00.000Z');
    expect(notifyUsers.mock.calls[0][0]).toEqual(['v1']);
  });

  it('mudou só o texto: ninguém é avisado', async () => {
    await S.updateExhibition('c1', 'f1', { description: 'Leve documento.' }, ACTOR);
    expect(writes).toHaveLength(1);
    expect(notifyUsers.mock.calls[0][0]).toEqual([]);
  });

  it('fim antes do começo e feira encerrada são recusados', async () => {
    await expect(S.updateExhibition('c1', 'f1', { datetime_end: START }, ACTOR)).rejects.toThrow('depois do começo');
    docs[FAIR].status = 'completed';
    await expect(S.updateExhibition('c1', 'f1', { title: 'Outra' }, ACTOR)).rejects.toThrow('já foi encerrada');
  });

  it('cancelar libera e avisa quem ia', async () => {
    await S.cancelExhibition('c1', 'f1', 'Choveu', ACTOR);
    expect(written(FAIR)[0]).toMatchObject({ status: 'cancelled', cancellation_reason: 'Choveu' });
    expect(writes.filter(([op]) => op === 'delete').map(([, p]) => last(p))).toEqual(['part1']);
    expect(notifyUsers.mock.calls[0][0]).toEqual(['v1']);
  });
});

describe('animais', () => {
  it('troca a lista de uma vez, sem repetir', async () => {
    await S.setExhibitionPets('c1', 'f1', ['p2', 'p3', 'p3'], ACTOR);
    expect(written(FAIR)[0].pet_ids).toEqual(['p2', 'p3']);
    expect(audit.mock.calls.map(([a]) => a.action)).toEqual(['exhibition_pet_added', 'exhibition_pet_removed']);
  });

  it('o de fora ganha um código próprio e pode sair', async () => {
    await S.addExternalPet('c1', 'f1', { name: 'Bidu' }, ACTOR);
    expect(written(FAIR)[0].external_pets).toEqual([{ name: 'Bidu', pet_id: expect.stringMatching(/^fora_/) }]);
    docs[FAIR].external_pets = [{ pet_id: 'fora_1', name: 'Bidu' }];
    await S.removeExternalPet('c1', 'f1', 'fora_1', ACTOR);
    expect(written(FAIR)[1].external_pets).toEqual([]);
  });
});

describe('encerrar', () => {
  const answers = [
    { pet_id: 'p1', pet_origin: 'internal', destination: 'adopted', notes: 'Família Souza' },
    { pet_id: 'p2', pet_origin: 'internal', destination: 'returned_to_shelter' },
    { pet_id: 'fora_1', pet_origin: 'external', destination: 'adopted' },
  ];

  it('grava os destinos e tira da adoção só o pet do abrigo que foi adotado', async () => {
    expect(await S.closeExhibition('c1', 'f1', answers, ACTOR)).toEqual([]);
    expect(written(FAIR)[0].status).toBe('completed');
    expect(writes.filter(([op]) => op === 'set')).toHaveLength(3);
    expect(updatePet.mock.calls).toEqual([['p1', { status: 'adopted' }, ACTOR]]);
    expect(addTimelineEvent.mock.calls.map(([id]) => id).sort()).toEqual(['p1', 'p2']);
  });

  it('corrigir de adotado para "voltou" devolve o pet à lista e grava só o que mudou', async () => {
    docs[FAIR].status = 'completed';
    docs[`${FAIR}/post_event_log/p1`] = { pet_id: 'p1', destination: 'adopted', notes: 'Família Souza' };
    docs[`${FAIR}/post_event_log/p2`] = { pet_id: 'p2', destination: 'returned_to_shelter', notes: null };
    await S.closeExhibition('c1', 'f1', [{ pet_id: 'p1', pet_origin: 'internal', destination: 'returned_to_shelter' }, answers[1]], ACTOR);
    expect(updatePet.mock.calls).toEqual([['p1', { status: 'available' }, ACTOR]]);
    expect(writes.filter(([op]) => op === 'set')).toHaveLength(1);
  });

  it('se a situação de um pet não puder mudar, a feira encerra e quem encerrou fica sabendo', async () => {
    updatePet.mockRejectedValueOnce(new Error('sem permissão'));
    expect(await S.closeExhibition('c1', 'f1', answers, ACTOR)).toEqual(['p1']);
  });

  it('feira cancelada não encerra', async () => {
    docs[FAIR].status = 'cancelled';
    await expect(S.closeExhibition('c1', 'f1', answers, ACTOR)).rejects.toThrow('cancelada');
  });
});

describe('escalas', () => {
  const shift = { role: 'cuidador', start_at: START, end_at: END, slots_total: 2 };

  it('a primeira escala marca que a feira precisa de voluntários; as excluídas somem da lista', async () => {
    await S.createShift('c1', 'f1', shift, ACTOR);
    expect(writes[0][2]).toMatchObject({ slots_filled: 0, exhibition_id: 'f1' });
    expect(written(FAIR)[0].requires_volunteers).toBe(true);
    expect((await S.listShifts('c1', 'f1')).map((s) => s.id)).toEqual(['s1']);
  });

  it('as vagas não ficam abaixo de quem já confirmou', async () => {
    docs[`${FAIR}/shifts/s1`].slots_filled = 2;
    await expect(S.setShiftSlots('c1', 'f1', 's1', 1, ACTOR)).rejects.toThrow('Já há 2');
    await S.setShiftSlots('c1', 'f1', 's1', 3, ACTOR);
    expect(written(`${FAIR}/shifts/s1`)[0].slots_total).toBe(3);
  });

  it('excluir libera e avisa quem ainda não chegou', async () => {
    await S.deleteShift('c1', 'f1', { id: 's1', start_at: START }, ACTOR);
    expect(written(`${FAIR}/shifts/s1`)[0].deleted_at).toBeTruthy();
    expect(writes.filter(([op]) => op === 'delete').map(([, p]) => last(p))).toEqual(['part1']);
    expect(notifyUsers.mock.calls[0][0]).toEqual(['v1']);
  });
});
