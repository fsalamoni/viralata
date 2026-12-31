/** Coleções com dado de contato de pessoas nunca podem ter leitura aberta. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rules = readFileSync('firestore.rules', 'utf8');
const PRIVATE = ['users', 'club_members', 'devolutions', 'adopters_history', 'vet_visits', 'treatments', 'care_log', 'medications'];

/** Condições de leitura de todos os blocos `match` da coleção. */
function readConditions(name) {
  const blocks = rules.split(new RegExp(`match /${name}/\\{\\w+\\} \\{`)).slice(1);
  return blocks.flatMap((text) => {
    const block = text.split(/\n\s*match \//)[0];
    return [...block.matchAll(/allow ([\w, ]+): if ([^;]+);/g)]
      .filter(([, ops]) => /read|get|list/.test(ops))
      .map(([, , condition]) => condition.trim());
  });
}

describe('firestore.rules', () => {
  it.each(PRIVATE)('%s não abre para visitante nem para qualquer conta', (name) => {
    const conditions = readConditions(name);
    expect(conditions.length).toBeGreaterThan(0);
    for (const condition of conditions) expect(condition).not.toMatch(/^(true|isAuth\(\))$/);
  });
});
