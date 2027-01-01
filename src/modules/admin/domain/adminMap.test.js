import { describe, expect, it } from 'vitest';
import { FEATURE_FLAG, FEATURE_FLAG_META } from '@/core/featureFlags';
import { ADMIN_SECTIONS, isOpen, buildQueue, groupFlags, maskEmail, missingFor, searchAdmin } from './adminMap';

const users = [{ id: 'u1', full_name: 'João Conceição', email: 'joao.c@example.org', city: 'Canoas' }, { id: 'u2', email: 'z@example.org' }];
const clubs = [{ id: 'c1', name: 'Abrigo São João', city: 'Canoas', directory_status: 'review', created_at: new Date('2026-02-01') }, { id: 'c2', name: 'Lua', directory_status: 'active' }];

describe('painel da administração', () => {
  it('a busca ignora acento, junta pessoas, lugares, telas e recursos e não mostra o e-mail inteiro', () => {
    const found = searchAdmin('joao', { users, clubs });
    expect(found.map((g) => g.title)).toEqual(['Pessoas', 'Abrigos']);
    expect(found[0].items[0]).toMatchObject({ to: '/admin/usuarios/u1', label: 'João Conceição' });
    expect(JSON.stringify(found)).not.toContain('joao.c@');
    expect(searchAdmin('joao canoas', { users, clubs })).toHaveLength(2);
    expect(searchAdmin('joao recife', { users, clubs })).toEqual([]);
    expect(searchAdmin('auditoria')[0].items[0].to).toBe('/admin/auditoria');
    expect(searchAdmin('loja').some((g) => g.title === 'Recursos')).toBe(true);
    expect(searchAdmin('j', { users, clubs })).toEqual([]);
  });

  it('a fila junta tudo o que espera decisão, do mais antigo ao mais novo', () => {
    const queue = buildQueue({
      reports: [{ id: 'r1', status: 'pending', description: 'Golpe\nmais', type: 'pet', target_name: 'Mel', created_at: new Date('2026-03-01') }, { id: 'r2', status: 'resolved' }],
      seals: [{ club_id: 'c2', club_name: 'Lua', requested_at_ms: Date.parse('2026-01-01') }],
      clubs,
    });
    expect(queue.map((q) => q.kind)).toEqual(['Selo verificado', 'Abrigo em revisão', 'Denúncia']);
    expect(queue[2]).toMatchObject({ label: 'Anúncio de Mel', detail: 'Golpe' });
  });

  it('todo recurso está em um grupo, uma vez só', () => {
    const flags = Object.keys(FEATURE_FLAG_META).map((key) => ({ key }));
    const grouped = groupFlags(flags).flatMap(([, items]) => items.map((f) => f.key));
    expect(grouped.sort()).toEqual(flags.map((f) => f.key).sort());
  });

  it('diz qual recurso falta ligar antes', () => {
    expect(missingFor(FEATURE_FLAG.MY_AREA_V1, () => true)).toBeNull();
    expect(missingFor(FEATURE_FLAG.MY_AREA_V1, () => false)).toBe(FEATURE_FLAG_META[FEATURE_FLAG.PLACES_V1].label);
    expect(missingFor(FEATURE_FLAG.MY_AREA_V1, (k) => k === FEATURE_FLAG.PLACES_V1)).toBe(FEATURE_FLAG_META[FEATURE_FLAG.V4_PERSONA_ENABLED].label);
  });

  it('esconde o contato e cada tela aparece uma vez', () => {
    expect(maskEmail('ana.lima@example.org')).toBe('an•••@example.org');
    expect(maskEmail('ana@x.org')).toBe('a•••@x.org');
    expect(maskEmail(undefined)).toBe('');
    for (const flags of [{}, { [FEATURE_FLAG.ADMIN_APPEARANCE_V1]: true }]) {
      const to = ADMIN_SECTIONS.flatMap(([, , links]) => links.filter((l) => isOpen(l, flags)).map((l) => l.to));
      expect(new Set(to).size).toBe(to.length);
      expect(to).toContain('/admin/configuracoes');
    }
  });
});
