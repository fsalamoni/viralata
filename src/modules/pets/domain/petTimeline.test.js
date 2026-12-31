import { describe, expect, it } from 'vitest';
import { buildPetTimeline } from './petTimeline';

const now = new Date('2026-12-31T12:00:00-03:00');
const titles = (input) => buildPetTimeline({ now, ...input }).map((e) => e.title);

describe('buildPetTimeline', () => {
  it('junta registros, anotações e cadastro, do mais novo para o mais antigo', () => {
    expect(titles({
      pet: { created_at: '2026-01-05T10:00:00-03:00' },
      records: { vet_visits: [{ id: 'v', visit_date: '2026-03-10', reason: 'Rotina' }] },
      notes: [{ id: 'n', created_at: '2026-06-01T10:00:00-03:00', text: 'Medo de trovão' }],
    })).toEqual(['Anotação', expect.stringMatching(/^Consulta.*Rotina$/), 'Pet cadastrado']);
  });

  it('deixa de fora o que ainda não aconteceu', () => {
    expect(titles({ records: { vet_visits: [{ id: 'v', visit_date: '2026-12-01', scheduled_for: '2027-02-10', reason: 'Retorno' }] } })).toEqual([]);
  });

  it('traduz as alterações e resume as grandes', () => {
    const log = (id, action, details) => ({ id, action, details, created_at: '2026-05-01T10:00:00-03:00' });
    const [status, small, big, removed] = buildPetTimeline({
      now,
      logs: [
        log('1', 'pet_updated', { status: 'adopted' }),
        log('2', 'pet_updated', { changed_fields: ['name', 'good_with_kids', 'good_with_dogs', 'priority_score'] }),
        log('3', 'pet_updated', { changed_fields: ['name', 'size', 'city', 'breed', 'gender', 'species'] }),
        log('4', 'medication_deleted'),
        log('5', 'medication_created'),
      ],
    });
    expect(status.title).toBe('Situação: Adotado');
    expect(small.text).toBe('Mudou: nome, convivência.');
    expect(big.text).toBe('Vários dados do cadastro.');
    expect(removed.title).toMatch(/registro excluído$/);
  });
});
