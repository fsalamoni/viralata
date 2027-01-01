import { describe, expect, it } from 'vitest';
import { byRole, communityRole, shelterRole } from './myArea';

describe('minha área', () => {
  it('diz o papel no abrigo e o que ele permite', () => {
    const owner = shelterRole({ id: 'a', name: 'Sol', created_by: 'u', my_role: 'admin' }, 'u');
    expect(owner.summary).toBe('Responsável pelo abrigo, pode tudo');
    expect(owner.can).toHaveLength(5);
    const finance = shelterRole({ id: 'b', name: 'Lua', my_role: 'member', my_permissions: { finance: true } }, 'u');
    expect(finance).toMatchObject({ manages: true, summary: 'Cuida de: contas' });
    expect(finance.can.map((c) => c.label)).toEqual(['Contas']);
    const plain = shelterRole({ id: 'c', name: 'Mar', my_role: 'member' }, 'u');
    expect(plain).toMatchObject({ manages: false, can: [] });
  });

  it('separa quem administra, quem tem tarefa e quem participa da comunidade', () => {
    const role = (c) => communityRole({ id: 'x', name: 'X', ...c }, 'u').summary;
    expect(role({ owner_id: 'u', my_role: 'admin' })).toBe('Você criou e administra');
    expect(role({ owner_id: 'z', my_role: 'admin' })).toBe('Você administra');
    expect(role({ owner_id: 'z', my_role: 'member', my_permissions: { events: true } })).toBe('Você participa e pode marcar e editar eventos');
    expect(role({ owner_id: 'z', my_role: 'member' })).toBe('Você participa');
    expect([{ name: 'A', manages: false }, { name: 'B', manages: true }].sort(byRole)[0].name).toBe('B');
  });
});
