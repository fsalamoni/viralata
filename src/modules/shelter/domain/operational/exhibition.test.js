import { describe, it, expect } from 'vitest';
import {
  createExhibitionSchema, createShiftSchema, exhibitionPetIdsSchema, exhibitionPhase, externalPetSchema,
  formatExhibitionDateTime, isExhibitionTerminal, petDestinationSchema, splitExhibitions, totalExhibitionAnimals, updateExhibitionSchema,
} from './exhibition';

const START = '2027-01-10T12:00:00.000Z';
const END = '2027-01-10T17:00:00.000Z';
const fair = (extra = {}) => ({ status: 'scheduled', datetime_start: START, datetime_end: END, ...extra });
const input = {
  shelter_club_id: 'c1', organizer_uid: 'u1', title: 'Feira da praça', venue: { address: 'Praça XV, Centro' }, datetime_start: START, datetime_end: END,
};

describe('exhibitionPhase', () => {
  it('sai das datas, sem depender de alguém apertar "iniciar"', () => {
    expect(exhibitionPhase(fair(), new Date('2027-01-09T12:00:00Z'))).toBe('scheduled');
    expect(exhibitionPhase(fair(), new Date('2027-01-10T13:00:00Z'))).toBe('now');
    expect(exhibitionPhase(fair({ status: 'active' }), new Date('2027-01-11T13:00:00Z'))).toBe('to_close');
  });

  it('encerrada e cancelada valem mais que a data', () => {
    expect(exhibitionPhase(fair({ status: 'completed' }), new Date('2027-01-10T13:00:00Z'))).toBe('completed');
    expect(exhibitionPhase(fair({ status: 'cancelled' }), new Date('2027-01-09T13:00:00Z'))).toBe('cancelled');
    expect(['scheduled', 'active', 'completed', 'cancelled'].filter(isExhibitionTerminal)).toEqual(['completed', 'cancelled']);
  });
});

it('splitExhibitions: a próxima primeiro; das passadas, a mais recente primeiro', () => {
  const at = (id, month, status) => fair({ id, status, datetime_start: `2027-${month}-10T12:00:00.000Z` });
  const { open, past } = splitExhibitions([at('d', '04', 'scheduled'), at('a', '01', 'completed'), at('c', '03', 'active'), at('b', '02', 'cancelled')]);
  expect(open.map((e) => e.id)).toEqual(['c', 'd']);
  expect(past.map((e) => e.id)).toEqual(['b', 'a']);
});

describe('regras de gravação', () => {
  it('a feira precisa de nome, lugar e de acabar depois de começar', () => {
    expect(createExhibitionSchema.safeParse(input).success).toBe(true);
    expect(createExhibitionSchema.safeParse({ ...input, title: 'ab' }).success).toBe(false);
    expect(createExhibitionSchema.safeParse({ ...input, venue: {} }).success).toBe(false);
    expect(createExhibitionSchema.safeParse({ ...input, datetime_end: START }).success).toBe(false);
  });

  it('editar não troca o abrigo nem quem organiza', () => {
    expect(updateExhibitionSchema.safeParse({ title: 'Outro nome', description: 'Leve documento.' }).success).toBe(true);
    expect(updateExhibitionSchema.safeParse({ shelter_club_id: 'c2' }).success).toBe(false);
    expect(updateExhibitionSchema.safeParse({ organizer_uid: 'u2' }).success).toBe(false);
  });

  it('do animal de fora basta o nome; do destino, uma das quatro respostas', () => {
    expect(externalPetSchema.safeParse({ pet_id: 'fora_1', name: 'Bidu' }).success).toBe(true);
    expect(externalPetSchema.safeParse({ pet_id: 'fora_1', name: '' }).success).toBe(false);
    expect(petDestinationSchema.safeParse({ pet_id: 'p1', pet_origin: 'internal', destination: 'adopted' }).success).toBe(true);
    expect(petDestinationSchema.safeParse({ pet_id: 'p1', pet_origin: 'internal', destination: 'sumiu' }).success).toBe(false);
  });

  it('escala tem ao menos uma vaga e acaba depois de começar', () => {
    const shift = { role: 'cuidador', start_at: START, end_at: END, slots_total: 1 };
    expect(createShiftSchema.safeParse(shift).success).toBe(true);
    expect(createShiftSchema.safeParse({ ...shift, slots_total: 0 }).success).toBe(false);
    expect(createShiftSchema.safeParse({ ...shift, end_at: START }).success).toBe(false);
  });

  it('uma feira aceita até 200 animais', () => {
    expect(exhibitionPetIdsSchema.safeParse(Array.from({ length: 200 }, (_, i) => `p${i}`)).success).toBe(true);
    expect(exhibitionPetIdsSchema.safeParse(Array.from({ length: 201 }, (_, i) => `p${i}`)).success).toBe(false);
  });
});

it('conta os animais de casa e os de fora', () => {
  expect(totalExhibitionAnimals({ pet_ids: ['a', 'b'], external_pets: [{}] })).toBe(3);
  expect(totalExhibitionAnimals(null)).toBe(0);
});

it('formatExhibitionDateTime usa o fuso do aparelho', () => {
  expect(formatExhibitionDateTime(START)).toBe('10/01/2027 09:00');
  expect(formatExhibitionDateTime('')).toBe('—');
});
