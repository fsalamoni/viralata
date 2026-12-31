import { describe, it, expect, vi } from 'vitest';

vi.mock('@/core/config/firebase', () => ({ db: {} }));
const { toPublicProfile } = await import('./publicProfileService');

describe('perfil público', () => {
  it('leva só nome, foto e cidade', () => {
    const publicProfile = toPublicProfile('u1', {
      full_name: 'Ana Souza', email: 'ana@exemplo.test', phone: '11999990000', city: 'Santos', state: 'SP',
      housing_type: 'apartment', budget_level: 'low', favorites: ['p1'], role: 'user',
    });
    expect(publicProfile).toEqual({ uid: 'u1', platform_name: 'Ana Souza', photo_url: '', city: 'Santos', state: 'SP' });
  });
});
