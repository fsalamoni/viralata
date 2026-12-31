import { describe, expect, it, vi } from 'vitest';
import { runDailyReminders, parseAt, dueDay, REMINDERS } from './dailyReminders.js';
import { memoryDb } from './__mocks__/memoryDb.cjs';

const EIGHT_AM = new Date('2026-03-10T11:00:00.000Z'); // 8h em Brasília
const logger = { info: vi.fn(), error: vi.fn() };
const on = (...flags) => ({ 'platform_config/feature_flags': Object.fromEntries(flags.map((f) => [f, true])) });
const club = {
  'clubs/c1': { name: 'Abrigo' },
  'club_members/c1_dona': { club_id: 'c1', user_id: 'dona', role: 'owner' },
  'club_members/c1_bia': { club_id: 'c1', user_id: 'bia', role: 'member', permissions: { animals: true } },
  'club_members/c1_leo': { club_id: 'c1', user_id: 'leo', role: 'member', permissions: { finance: true } },
  'club_members/c1_ze': { club_id: 'c1', user_id: 'ze', role: 'member' },
};
async function run(docs, now = EIGHT_AM) {
  const db = memoryDb(docs);
  await runDailyReminders({ db, logger, now });
  expect(logger.error).not.toHaveBeenCalled();
  return { db, sent: db.list('notifications') };
}

describe('lembretes diários', () => {
  it('sem a chave, ou fora das 8h, não avisa ninguém', async () => {
    const docs = { ...club, 'pets/p1/medications/m1': { shelter_club_id: 'c1', status: 'active' } };
    expect((await run(docs)).sent).toEqual([]);
    expect((await run({ ...docs, ...on('reminder_medication') }, new Date('2026-03-10T15:00:00Z'))).sent).toEqual([]);
  });

  it('medicação: um aviso por abrigo, só do que vale hoje, para quem cuida dos animais', async () => {
    const med = (extra) => ({ shelter_club_id: 'c1', status: 'active', start_date: '2026-03-01T12:00:00.000Z', ...extra });
    const { sent } = await run({
      ...club, ...on('reminder_medication'),
      'pets/p1/medications/m1': med({}),
      'pets/p1/medications/m2': med({}),
      'pets/p2/medications/m3': med({ end_date: '2026-03-10T00:00:00.000Z' }),
      'pets/p3/medications/m4': med({ end_date: '2026-03-08T12:00:00.000Z' }),
      'pets/p4/medications/m5': med({ start_date: '2026-03-20T12:00:00.000Z' }),
      'pets/p5/medications/m6': med({ status: 'paused' }),
    });
    expect(sent.map((n) => n.user_id).sort()).toEqual(['bia', 'dona']);
    expect(sent[0]).toMatchObject({ message: '2 animais do abrigo têm remédio hoje.', type: 'reminder', read: false });
  });

  it('consulta veterinária avisa na véspera, menos a já feita ou a de pet sem abrigo', async () => {
    const { sent } = await run({
      ...club, ...on('reminder_health'),
      'pets/p1': { name: 'Mel' },
      'pets/p2': { name: 'Tom', owner_type: 'organization', owner_id: 'c1' },
      'pets/p3': { name: 'Rex', owner_type: 'user', owner_id: 'rui' },
      'pets/p1/vet_visits/r1': { shelter_club_id: 'c1', scheduled_for: '2026-03-11', visit_date: '2026-03-11', completed_at: null },
      'pets/p1/vet_visits/r2': { shelter_club_id: 'c1', scheduled_for: '2026-03-12', visit_date: '2026-03-12' },
      'pets/p1/vet_visits/r3': { shelter_club_id: 'c1', visit_date: '2026-03-11', completed_at: '2026-03-10T10:00:00.000Z' },
      'pets/p2/vet_visits/r4': { visit_date: '2026-03-11' },
      'pets/p3/vet_visits/r5': { visit_date: '2026-03-11' },
    });
    expect(sent.map((n) => n.message).sort()).toEqual([
      'Mel tem consulta marcada para 11/03.', 'Mel tem consulta marcada para 11/03.',
      'Tom tem consulta marcada para 11/03.', 'Tom tem consulta marcada para 11/03.',
    ]);
    expect(sent.find((n) => n.message.startsWith('Mel'))).toMatchObject({ link: '/pets/p1' });
  });

  it('conversa de adoção avisa a família e a equipe, menos se pediram outro horário', async () => {
    const app = (extra) => ({
      applicant_uid: 'ana', pet_name: 'Mel', status: 'under_review', interview_status: 'confirmed',
      interview_at: '2026-03-10T18:30:00.000Z', applicant_form: { full_name: 'Ana Lima' }, ...extra,
    });
    const { sent } = await run({
      ...club, ...on('reminder_interview'),
      'clubs/c1/adoption_workflow/a1': app({}),
      'clubs/c1/adoption_workflow/a2': app({ applicant_uid: 'rui', interview_status: 'reschedule' }),
      'clubs/c1/adoption_workflow/a3': app({ applicant_uid: 'rui', status: 'cancelled' }),
      'clubs/c1/adoption_workflow/a4': app({ applicant_uid: 'rui', interview_at: '2026-03-12T18:30:00.000Z' }),
    });
    expect(sent.map((n) => n.user_id).sort()).toEqual(['ana', 'bia', 'dona']);
    expect(sent.find((n) => n.user_id === 'ana')).toMatchObject({
      message: 'Sua conversa sobre a adoção de Mel é hoje às 15:30.', link: '/adocoes/c1/a1',
    });
  });

  it('certidão avisa a 30 e 7 dias e no dia; a renovada não avisa', async () => {
    const { sent } = await run({
      ...club, ...on('reminder_certificates'),
      'clubs/c1/certificates/x1': { kind: 'fgts', valid_until: '2026-03-17' },
      'clubs/c1/certificates/x2': { kind: 'cndt', valid_until: '2026-03-10' },
      'clubs/c1/certificates/x3': { kind: 'cndt', valid_until: '2026-09-10' },
      'clubs/c1/certificates/x4': { kind: 'state', valid_until: '2026-03-18' },
    });
    expect(sent.map((n) => n.user_id).sort()).toEqual(['dona', 'leo']);
    expect(sent[0].message).toBe('Um documento vence em 7 dias (17/03). Renove a tempo.');
  });

  it('evento avisa quem vai, em abrigo e comunidade, uma vez por data', async () => {
    const { sent } = await run({
      ...on('reminder_events'),
      'club_events/e1': { title: 'Feira', club_id: 'c1', starts_at: '2026-03-11T10:00:00.000Z' },
      'club_events/e1/dates/d1': { date_time: '2026-03-11T10:00:00.000Z' },
      'club_events/e2': { title: 'Mutirão', club_id: 'c1', starts_at: '2026-01-01T10:00:00.000Z' },
      'club_events/e2/dates/d2': { date_time: '2026-03-10T17:00:00.000Z' },
      'event_invites/i1': { event_id: 'e1', user_id: 'ana', status: 'going' },
      'event_invites/i2': { event_id: 'e1', user_id: 'rui', status: 'not_going' },
      'event_invites/i3': { event_id: 'e2', user_id: 'rui', status: 'going' },
      'community_events/e3': { title: 'Roda', community_id: 'k1', starts_at: '2026-03-10T14:00' },
      'community_event_rsvps/r1': { event_id: 'e3', user_id: 'eva', status: 'going' },
    });
    expect(sent.map((n) => [n.user_id, n.message, n.link]).sort()).toEqual([
      ['ana', 'Feira, amanhã às 07:00.', '/organizacoes/c1/eventos/e1'],
      ['eva', 'Roda, hoje às 14:00.', '/comunidade/k1/eventos/e3'],
      ['rui', 'Mutirão, hoje às 14:00.', '/organizacoes/c1/eventos/e2'],
    ]);
  });

  it('turno avisa o voluntário e não repete se a rotina rodar de novo', async () => {
    const { db, sent } = await run({
      ...club, ...on('reminder_shifts'),
      'clubs/c1/volunteer_participations/t1': { volunteer_uid: 'ana', event_label: 'Feira', event_date: '2026-03-10T12:00:00.000Z' },
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].message).toBe('Feira, hoje às 09:00.');
    await runDailyReminders({ db, logger, now: EIGHT_AM });
    expect(db.list('notifications')).toHaveLength(1);
  });

  it('lê datas com e sem fuso', () => {
    expect(parseAt('2026-03-10T14:00').toISOString()).toBe('2026-03-10T17:00:00.000Z');
    expect(parseAt('lixo')).toBeNull();
    expect(dueDay('2026-03-11T01:00:00.000Z')).toBe('2026-03-10');
    expect(Object.keys(REMINDERS)).toHaveLength(6);
  });
});
