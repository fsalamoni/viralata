import { expect, it } from 'vitest';
import { declarationText, hoursByShelter } from './volunteerHoursPdf';

const visit = (club, at, out, hours) => ({ shelter_club_id: club, check_in: at, check_out: out, hours_logged: hours });
const LIST = [
  visit('a', '2027-03-06T12:00:00.000Z', '2027-03-06T14:30:00.000Z', 2.5),
  visit('a', '2027-01-09T12:00:00.000Z', '2027-01-09T14:00:00.000Z', 2),
  visit('b', '2027-02-01T12:00:00.000Z', '2027-02-01T13:00:00.000Z', 1),
  visit('a', '2027-04-01T12:00:00.000Z', null, null), // ainda sem saída
];

it('soma por abrigo só o que tem chegada e saída, na ordem das datas', () => {
  const [a, b] = hoursByShelter(LIST);
  expect([a.clubId, a.hours, a.visits.length]).toEqual(['a', 4.5, 2]);
  expect([b.clubId, b.hours]).toEqual(['b', 1]);
  expect(a.visits[0].check_in).toContain('2027-01');
});

it('a declaração diz quem, onde, quando e quantas horas', () => {
  const [a, b] = hoursByShelter(LIST);
  expect(declarationText({ name: 'Ana', clubName: 'Patinhas', ...a }))
    .toContain('Ana ajudou Patinhas como pessoa voluntária em 2 ocasiões, entre 09/01/2027 e 06/03/2027, somando 4,5 horas');
  expect(declarationText({ name: 'Ana', clubName: 'Lar', ...b })).toContain('em 1 ocasião, entre 01/02/2027 e 01/02/2027, somando 1 hora,');
});
