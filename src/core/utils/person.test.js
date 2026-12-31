import { describe, expect, it } from 'vitest';
import { authorFields, personName } from './person.js';

describe('nome de pessoa', () => {
  it('nunca usa o e-mail, que ficaria público junto do que a pessoa escreveu', () => {
    const user = { uid: 'u1', email: 'ana@exemplo.com' };
    expect(personName(user)).toBe('Participante');
    expect(JSON.stringify(authorFields(user, { full_name: '' }))).not.toContain('exemplo.com');
  });

  it('prefere o nome do perfil ao da conta', () => {
    expect(personName({ displayName: 'Conta' }, { platform_name: 'Ana' })).toBe('Ana');
    expect(personName({ displayName: 'Conta' }, null)).toBe('Conta');
    expect(personName(null, null, 'Equipe')).toBe('Equipe');
  });
});
