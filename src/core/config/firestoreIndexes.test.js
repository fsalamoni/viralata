/**
 * Toda consulta `collectionGroup` com filtro precisa de um índice de grupo.
 * O emulador não exige índice e o app engole a recusa ("lista vazia"), então
 * só este teste percebe a falta antes da produção.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const { indexes } = JSON.parse(readFileSync(join(ROOT, 'firestore.indexes.json'), 'utf8'));
const groupIndexes = indexes
  .filter((i) => i.queryScope === 'COLLECTION_GROUP')
  .map((i) => `${i.collectionGroup}: ${i.fields.map((f) => f.fieldPath).join(', ')}`);

/** Conhecidas e sem dado gravado hoje; saem daqui com o acompanhamento pós-adoção. */
const PENDING = ['post_adoption: status, next_milestone_at', 'kanban_cards: assignees, due_at'];

const sources = readdirSync(join(ROOT, 'src'), { recursive: true })
  .filter((f) => /\.jsx?$/.test(f) && !/\.test\./.test(f))
  .map((f) => readFileSync(join(ROOT, 'src', f), 'utf8'))
  .filter((text) => text.includes('collectionGroup(db'));

function groupQueries(text) {
  return [...text.matchAll(/collectionGroup\(db, ([\w']+)\)/g)].flatMap((m) => {
    const name = m[1].startsWith("'") ? m[1].slice(1, -1) : text.match(new RegExp(`const ${m[1]}\\s*=\\s*'([^']+)'`))?.[1];
    const after = text.slice(m.index, text.indexOf(';', m.index));
    // Filtros montados antes (`...constraints`): lê desde o início da função.
    const body = after.includes('...') && !/where\(/.test(after)
      ? text.slice(text.lastIndexOf('\nexport ', m.index), m.index) : after;
    const fields = [...body.matchAll(/(?:where|orderBy)\(\s*'([\w.]+)'/g)].map((f) => f[1]);
    return fields.length ? [`${name}: ${fields.join(', ')}`] : [];
  });
}

describe('índices de grupo do Firestore', () => {
  const queries = sources.flatMap(groupQueries);

  it('encontra as consultas de grupo do app', () => {
    expect(queries.length).toBeGreaterThan(5);
  });

  it.each([...new Set(queries)].filter((q) => !PENDING.includes(q)))('%s', (query) => {
    expect(groupIndexes).toContain(query);
  });
});
