import { describe, expect, it } from 'vitest';
import { ADOPTION_TERMS_TEXT } from '../legal/adoptionTerms';
import { FOLLOW_UP_PLAN, buildFollowUpPlan, followUpSteps, pendingFollowUps } from './postAdoption';

const post = (extra) => ({ status: 'active', milestones: buildFollowUpPlan('2026-01-01T15:00:00.000Z'), ...extra });

describe('etapas do acompanhamento', () => {
  it('conta as datas a partir da entrega', () => {
    expect(buildFollowUpPlan('2026-01-01T15:00:00.000Z').map((m) => m.scheduled_for.slice(0, 10)))
      .toEqual(['2026-01-22', '2026-04-01', '2027-01-01', '2028-01-01', '2028-12-31']);
  });

  it('segue os prazos do termo assinado', () => {
    expect(ADOPTION_TERMS_TEXT).toMatch(/3 semanas, 3 meses,\s+1, 2 e 3 anos/);
    expect(FOLLOW_UP_PLAN.map((s) => s.title)).toEqual(['Três semanas', 'Três meses', 'Um ano', 'Dois anos', 'Três anos']);
  });

  it('separa respondida, para responder e futura', () => {
    const steps = followUpSteps(post({ check_ins: { 0: { mood: 'ok' } } }), new Date('2026-04-03T15:00:00.000Z'));
    expect(steps.map((s) => s.state)).toEqual(['done', 'due', 'upcoming', 'upcoming', 'upcoming']);
    expect(steps[1].late).toBe(false);
    expect(followUpSteps(post(), new Date('2026-04-20T15:00:00.000Z'))[1].late).toBe(true);
  });

  it('adoção encerrada não tem pendência', () => {
    const now = new Date('2027-02-01T15:00:00.000Z');
    expect(pendingFollowUps(post(), now)).toHaveLength(3);
    expect(pendingFollowUps(post({ status: 'returned' }), now)).toEqual([]);
    expect(pendingFollowUps(undefined, now)).toEqual([]);
  });
});
