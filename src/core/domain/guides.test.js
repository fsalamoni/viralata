import { describe, expect, it } from 'vitest';
import { GUIDES, ROLE_HELP_SECTIONS, myGuides } from './guides';
import { applyViewAs } from '@/core/lib/viewAs';
import { HELP_SECTIONS } from '@/pages/Help';

describe('guia de cada função', () => {
  it('só aponta para assuntos que a Ajuda tem', () => {
    const ids = [...HELP_SECTIONS, ...ROLE_HELP_SECTIONS].map((s) => s.id);
    for (const g of GUIDES) expect(ids).toEqual(expect.arrayContaining(g.sections));
  });

  it('passo sem o lugar da pessoa fica sem link, e com ele abre no lugar certo', () => {
    const links = (ids) => GUIDES.flatMap((g) => g.steps.map((s) => s.to?.(ids))).filter(Boolean);
    expect(links({}).join()).not.toContain('undefined');
    expect(links({ clubId: 'c1', communityId: 'm1' })).toEqual(expect.arrayContaining(['/organizacoes/c1/admin?tab=tasks', '/comunidade/m1/gestao?tab=convites']));
  });

  it('mostra as funções que a pessoa tem', () => {
    expect(myGuides()).toEqual([]);
    expect(myGuides({ adopts: true, clubs: [{ my_role: 'member' }, { my_role: 'admin' }], communities: [{ my_role: 'member' }] }).map((g) => g.id))
      .toEqual(['adotar', 'equipe', 'abrigo', 'comunidade']);
  });
});

describe('ver como', () => {
  const admin = { user: { uid: 'a' }, userProfile: { role: 'platform_admin', full_name: 'Ana' }, isAuthenticated: true, isPlatformAdmin: true };

  it('só vale para a administração e nunca aumenta o acesso', () => {
    const person = { ...admin, isPlatformAdmin: false };
    expect(applyViewAs(person, 'visitante')).toBe(person);
    for (const key of ['visitante', 'adotante', 'equipe']) expect(applyViewAs(admin, key).isPlatformAdmin).toBe(false);
  });

  it('visitante fica sem conta; adotante e equipe diferem na adoção', () => {
    expect(applyViewAs(admin, 'visitante')).toMatchObject({ user: null, userProfile: null, isAuthenticated: false });
    expect(applyViewAs(admin, 'adotante').userProfile).toMatchObject({ role: 'user', adoption_enabled: true, full_name: 'Ana' });
    expect(applyViewAs(admin, 'equipe').userProfile.adoption_enabled).toBe(false);
  });
});
