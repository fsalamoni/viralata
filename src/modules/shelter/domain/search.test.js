import { describe, it, expect } from 'vitest';
import { normalizeText, tokenize, buildSearchKeywords, filterByText } from './search';

describe('texto de busca', () => {
  it('ignora acento e maiúsculas', () => {
    expect(normalizeText('São João ÇÃO')).toBe('sao joao cao');
    expect(normalizeText(null)).toBe('');
    expect(tokenize('Vira-lata, 2 anos')).toEqual(['vira', 'lata', '2', 'anos']);
  });

  it('gera prefixos para o cadastro do animal, com limite', () => {
    const keywords = buildSearchKeywords({ name: 'Rebeca', breed: null });
    expect(keywords).toEqual(['reb', 'rebe', 'rebec', 'rebeca']);
    expect(buildSearchKeywords({ d: Array.from({ length: 300 }, (_, i) => `palavra${i}`).join(' ') }).length).toBeLessThanOrEqual(100);
  });

  it('acha por todas as palavras, em qualquer ordem', () => {
    const items = [{ t: 'Mel cachorro São Paulo' }, { t: 'Mingau gato São Paulo' }];
    const find = (q) => filterByText(items, q, (i) => i.t).length;
    expect(find('sao paulo')).toBe(2);
    expect(find('paulo CACHORRO')).toBe(1);
    expect(find('mel gato')).toBe(0);
    expect(find('  ')).toBe(2);
  });
});
