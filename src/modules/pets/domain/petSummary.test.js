import { describe, expect, it } from 'vitest';
import { isAdoptable, petCare, petFacts, petHomeNeeds, petPublicPhotos } from './petSummary';

describe('petSummary', () => {
  it('só diz com quem o pet convive quando o responsável respondeu', () => {
    expect(petHomeNeeds({ good_with_kids: null })).toEqual([]);
    expect(petHomeNeeds({ good_with_kids: true, good_with_cats: false }).map((n) => n.text))
      .toEqual(['Convive bem com crianças', 'Não convive bem com gatos']);
  });

  it('cuidado não marcado é "não informado", não "não"', () => {
    expect(petCare({ vaccinated: 'yes', neutered: true }).map((c) => c.text))
      .toEqual(['Vacinação em dia', 'Castrado', 'Vermifugação não informada']);
  });

  it('idade aparente vale mais que a faixa', () => {
    expect(petFacts({ age_group: 'adult', apparent_age_years: '4' })).toEqual([{ label: 'Idade', value: 'Cerca de 4 anos' }]);
    expect(petFacts({ age_group: 'adult', apparent_age_years: '' })).toEqual([{ label: 'Idade', value: 'Adulto' }]);
  });

  it('foto de resgate só entra se for pública', () => {
    expect(petPublicPhotos({ photos: ['a'], rescue_photos: [{ url: 'b', visibility: 'public' }, { url: 'c', visibility: 'private' }] }))
      .toEqual(['a', 'b']);
  });

  it('pedido em análise ainda aceita outro; adotado e indisponível não', () => {
    expect(['available', 'in_process', 'adopted', 'unavailable'].map((status) => isAdoptable({ status })))
      .toEqual([true, true, false, false]);
  });
});
