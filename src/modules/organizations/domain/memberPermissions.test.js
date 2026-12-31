import { describe, it, expect } from 'vitest';
import { CLUB_PERMISSION, CLUB_PERMISSION_KEYS } from './constants.js';
import { MEMBER_PERMISSIONS, accessSummary, sortTeam } from './memberPermissions.js';
import { effectiveClubPermissions } from './permissions.js';

const club = { created_by: 'dona' };
const summary = (member) => accessSummary({
  owner: member.user_id === club.created_by,
  admin: member.role === 'admin',
  permissions: effectiveClubPermissions(club, member),
});

it('dá para liberar todas as permissões, menos cuidar da equipe, que é de quem administra', () => {
  expect(MEMBER_PERMISSIONS.map((p) => p.key).sort())
    .toEqual(CLUB_PERMISSION_KEYS.filter((k) => k !== CLUB_PERMISSION.TEAM).sort());
});

describe('accessSummary', () => {
  it('responsável e administrador podem tudo', () => {
    expect(summary({ user_id: 'dona', role: 'admin' })).toBe('Responsável pelo abrigo, pode tudo');
    expect(summary({ user_id: 'a', role: 'admin' })).toBe('Administra o abrigo, pode tudo');
  });

  it('membro mostra só o que foi liberado', () => {
    expect(summary({ user_id: 'b', role: 'member' })).toBe('Sem acesso ao painel');
    expect(summary({ user_id: 'b', role: 'member', permissions: { feed: true, animals: true } }))
      .toBe('Cuida de: animais, mural e conversas');
  });

  it('administrador com acesso limitado mostra o limite', () => {
    expect(summary({ user_id: 'c', role: 'admin', permissions: { finance: true } })).toBe('Cuida de: contas');
  });
});

it('sortTeam: responsável, administradores e membros, cada grupo por nome', () => {
  const people = [['z', 'member', 'Zeca'], ['b', 'admin', 'Bia'], ['a', 'member', 'Ágata'], ['dona', 'admin', 'Vera']];
  const team = sortTeam(club, people.map(([user_id, role, user_name]) => ({ user_id, role, user_name })));
  expect(team.map((m) => m.user_name)).toEqual(['Vera', 'Bia', 'Ágata', 'Zeca']);
});
