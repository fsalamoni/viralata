import { describe, it, expect } from 'vitest';
import { getReturnTo, safeInternalPath } from './returnTo';

describe('returnTo', () => {
  it('preserva caminho, busca e âncora da página de origem', () => {
    const from = { pathname: '/organizacoes/x/admin', search: '?tab=team', hash: '#a' };
    expect(getReturnTo({ state: { from } })).toBe('/organizacoes/x/admin?tab=team#a');
    expect(getReturnTo({ state: { from: '/quero-adotar/p1' } })).toBe('/quero-adotar/p1');
  });

  it('usa ?redirect= quando não há origem no estado', () => {
    expect(getReturnTo({ search: '?redirect=%2Fquero-adotar%2Fp1' })).toBe('/quero-adotar/p1');
  });

  it('cai no padrão sem destino e não volta para telas de entrada', () => {
    expect(getReturnTo({})).toBe('/feed');
    expect(getReturnTo({ state: { from: '/login?x=1' } })).toBe('/feed');
    expect(getReturnTo({ state: { from: '/onboarding' } }, '/perfil')).toBe('/perfil');
  });

  it.each(['//evil.com', '/\\evil.com', 'https://evil.com', '/\t/evil.com', 'evil'])(
    'recusa destino externo: %s',
    (path) => expect(safeInternalPath(path)).toBeNull(),
  );
});
