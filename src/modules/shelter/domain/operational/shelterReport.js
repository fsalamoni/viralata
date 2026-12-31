/**
 * Relatório do abrigo. Todos os números saem de uma lista só de movimentos
 * (chegada, adoção e volta de cada pet), então cartões, gráfico, tabela e
 * planilha nunca se contradizem.
 */
import { todayISO } from '@/core/utils/time';
import { parseTimestamp } from '@/core/utils/timestamp';
import { daysInShelter } from '@/modules/shelter/domain/core/animal';

export const MOVEMENT_LABEL = { arrival: 'Chegada', adoption: 'Adoção', return: 'Volta' };

/** 'AAAA-MM-DD' no fuso do aparelho. Meia-noite em UTC é só uma data: no Brasil viraria a véspera. */
export function toDay(value) {
  const dateOnly = typeof value === 'string' && /^(\d{4}-\d{2}-\d{2})T00:00(:00(\.0+)?)?Z$/.exec(value);
  if (dateOnly) return dateOnly[1];
  const date = parseTimestamp(value);
  return date && todayISO(date);
}

const daysBetween = (from, to) => Math.round((new Date(to) - new Date(from)) / 86_400_000);

function groupByPet(records, toValue) {
  const byPet = {};
  records.forEach((r) => {
    const day = toValue(r);
    if (day) (byPet[r._petId] ||= []).push(day);
  });
  return byPet;
}

/**
 * @param {object[]} pets pets do abrigo
 * @param {object[]} adoptions `adopters_history` de cada pet, com `_petId`
 * @param {object[]} returns `devolutions` de cada pet, com `_petId`
 * @returns {{ type: 'arrival'|'adoption'|'return', day: string, pet: string, species: string, days?: number }[]}
 */
export function shelterMovements(pets, adoptions = [], returns = []) {
  const adoptedByPet = groupByPet(adoptions, (r) => toDay(r.start_date || r.created_at));
  const returnedByPet = groupByPet(returns, (r) => toDay(r.devolution_date || r.created_at));

  return pets.flatMap((pet) => {
    const about = { pet: pet.name || pet.title || 'Sem nome', species: pet.species };
    const arrival = toDay(pet.rescue_date) || toDay(pet.created_at);
    const returned = (returnedByPet[pet.id] || []).sort();
    const adopted = adoptedByPet[pet.id] || [];
    // Marcar "Adotado" direto no pet não cria histórico: conta aqui, sem repetir quem já tem.
    if (pet.status === 'adopted' && !adopted.some((day) => day >= (returned.at(-1) || ''))) {
      const marked = toDay(pet.adopted_at) || toDay(pet.status_changed_at);
      if (marked) adopted.push(marked);
    }
    return [
      arrival && { ...about, type: 'arrival', day: arrival },
      ...adopted.map((day) => {
        // Depois de uma volta, o tempo de espera recomeça.
        const since = returned.filter((r) => r <= day).at(-1) || arrival;
        return { ...about, type: 'adoption', day, ...(since && since <= day && { days: daysBetween(since, day) }) };
      }),
      ...returned.map((day) => ({ ...about, type: 'return', day })),
    ].filter(Boolean);
  }).sort((a, b) => a.day.localeCompare(b.day));
}

/** Períodos que a pessoa pode escolher; só aparecem anos com algum movimento. */
export function reportPeriods(movements, today = todayISO()) {
  const year = Number(today.slice(0, 4));
  const first = movements[0]?.day || today;
  const lastYears = [];
  for (let y = year; y >= Number(first.slice(0, 4)); y -= 1) {
    lastYears.push({ key: String(y), label: y === year ? `Este ano (${y})` : String(y), from: `${y}-01-01`, to: y === year ? today : `${y}-12-31` });
  }
  const start = new Date(year, Number(today.slice(5, 7)) - 12, 1);
  return [
    { key: 'recent', label: 'Últimos 12 meses', from: todayISO(start), to: today },
    ...lastYears,
    ...(lastYears.length > 1 ? [{ key: 'all', label: 'Desde o início', from: first, to: today, byYear: true }] : []),
  ];
}

function bucketKeys({ from, to, byYear }) {
  const keys = [];
  for (let [y, m] = from.split('-').map(Number); ;) {
    const key = byYear ? String(y) : `${y}-${String(m).padStart(2, '0')}`;
    if (key > to) return keys;
    keys.push(key);
    if (byYear || m === 12) { y += 1; m = 1; } else m += 1;
  }
}

const count = (rows) => ({
  arrivals: rows.filter((m) => m.type === 'arrival').length,
  adoptions: rows.filter((m) => m.type === 'adoption').length,
  returns: rows.filter((m) => m.type === 'return').length,
});

const average = (values) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

export const inPeriod = (day, { from, to }) => Boolean(day) && day >= from && day <= to;

export function buildReport(movements, period) {
  const inside = movements.filter((m) => inPeriod(m.day, period));
  return {
    ...count(inside),
    averageDays: average(inside.filter((m) => m.days !== undefined).map((m) => m.days)),
    movements: inside,
    buckets: bucketKeys(period).map((key) => ({ key, ...count(inside.filter((m) => m.day.startsWith(key))) })),
  };
}

/** Quem está no abrigo agora: todo pet que não foi adotado. */
export function shelterNow(pets) {
  const here = pets.filter((p) => p.status !== 'adopted');
  const tally = (key, empty) => here.reduce((acc, p) => ({ ...acc, [p[key] || empty]: (acc[p[key] || empty] || 0) + 1 }), {});
  const stays = here.map((p) => ({ id: p.id, name: p.name || p.title || 'Sem nome', days: daysInShelter(p) }))
    .filter((p) => p.days !== null)
    .sort((a, b) => b.days - a.days);
  return {
    total: here.length,
    neutered: here.filter((p) => p.neutered).length,
    bySpecies: tally('species', 'other'),
    byLocation: tally('current_location', 'unknown'),
    averageStay: average(stays.map((p) => p.days)),
    longest: stays[0] || null,
  };
}
