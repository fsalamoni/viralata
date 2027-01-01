import { describe, expect, it } from 'vitest';
import { MEMBER_PERMISSIONS } from '@/modules/organizations/domain/memberPermissions';
import { DEFAULT_ROLES, normalizeRoles, presetOf, withPreset } from './roles';

describe('cargos-modelo', () => {
  it('os padrões são válidos, diferentes entre si e cobrem todas as permissões da equipe', () => {
    expect(normalizeRoles(undefined)).toEqual(DEFAULT_ROLES);
    expect(normalizeRoles(DEFAULT_ROLES)).toEqual(DEFAULT_ROLES);
    expect(new Set(DEFAULT_ROLES.presets.map((p) => p.permissions.join())).size).toBe(DEFAULT_ROLES.presets.length);
    expect([...new Set(DEFAULT_ROLES.presets.flatMap((p) => p.permissions))].sort()).toEqual(MEMBER_PERMISSIONS.map((p) => p.key).sort());
  });

  it('nenhum cargo dá poder sobre a equipe, e o que está quebrado não entra', () => {
    const { presets, open } = normalizeRoles({
      presets: [
        { id: 'a', label: ' Chefe ', permissions: ['team', 'admin', 'animals'] },
        { id: 'a', label: 'Repetido', permissions: ['feed'] },
        { id: 'b', label: '', permissions: ['feed'] },
        { id: 'c', label: 'Nada', permissions: ['team'] },
        null,
      ],
      open: { clubs: false },
    });
    expect(presets).toEqual([{ id: 'a', label: 'Chefe', description: '', permissions: ['animals'] }]);
    expect(open).toEqual({ clubs: false, communities: true });
    expect(normalizeRoles({ presets: [] }).presets).toEqual([]);
  });

  it('dar um cargo troca só as permissões de cargo, e o cargo é reconhecido depois', () => {
    const money = DEFAULT_ROLES.presets.find((p) => p.id === 'financeiro');
    const next = withPreset(money, { animals: true, team: true });
    expect(next).toEqual({ animals: false, volunteers: false, feed: false, donations: true, finance: true, team: true });
    expect(presetOf(DEFAULT_ROLES.presets, next)).toBe(money);
    expect(presetOf(DEFAULT_ROLES.presets, { ...next, animals: true })).toBeUndefined();
  });
});
