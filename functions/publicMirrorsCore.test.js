import { describe, it, expect } from 'vitest';
import { buildExhibitionPublicDoc } from './publicMirrorsCore.js';

const club = { name: 'Abrigo Feliz', city: 'Campinas', state: 'SP', logo_url: 'https://x/logo.png', cnpj: '00' };

describe('publicMirrorsCore — exhibitions_public', () => {
  it('espelha vitrine agendada com campos públicos + abrigo', () => {
    const doc = buildExhibitionPublicDoc({
      id: 'ex1',
      clubId: 'c1',
      club,
      exhibition: {
        title: 'Feira de adoção',
        status: 'scheduled',
        venue: { address: 'Praça X, 10', lat: -22, lng: -47 },
        datetime_start: '2026-11-01T12:00:00.000Z',
        datetime_end: '2026-11-01T16:00:00.000Z',
        pet_ids: ['p1', 'p2'],
        external_pets: [{ pet_id: 'e1' }],
        organizer_uid: 'u-secret',
        notes: 'interno',
      },
    });
    expect(doc).toMatchObject({
      id: 'ex1',
      shelter_club_id: 'c1',
      title: 'Feira de adoção',
      location: 'Praça X, 10',
      status: 'scheduled',
      pet_ids: ['p1', 'p2'],
      internal_pets_count: 2,
      external_pets_count: 1,
      shelter_name: 'Abrigo Feliz',
      shelter_city: 'Campinas',
      shelter_state: 'SP',
    });
    expect(doc).not.toHaveProperty('organizer_uid');
    expect(doc).not.toHaveProperty('notes');
    expect(doc).not.toHaveProperty('cnpj');
  });

  it('vitrine cancelada ou apagada → null (remove do espelho)', () => {
    expect(buildExhibitionPublicDoc({ id: 'a', clubId: 'c', club, exhibition: { status: 'cancelled' } })).toBeNull();
    expect(buildExhibitionPublicDoc({ id: 'a', clubId: 'c', club, exhibition: null })).toBeNull();
  });
});
