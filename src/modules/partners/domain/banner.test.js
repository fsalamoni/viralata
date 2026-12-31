import { describe, expect, it } from 'vitest';
import { bannerSituation, dayOf, parseBanner, parsePartner, pickBanner } from './banner';

const banner = (over = {}) => ({ id: 'a', status: 'active', position: 'feed_inline', startDate: null, endDate: null, ...over });

describe('situação do banner', () => {
  it('vale do primeiro ao último dia, inclusive', () => {
    const b = banner({ startDate: '2026-12-10', endDate: '2026-12-20' });
    expect(['2026-12-09', '2026-12-10', '2026-12-20', '2026-12-21'].map((day) => bannerSituation(b, day)))
      .toEqual(['scheduled', 'active', 'active', 'ended']);
  });

  it('sem datas fica no ar; pausado vence as datas', () => {
    expect(bannerSituation(banner())).toBe('active');
    expect(bannerSituation(banner({ status: 'paused', endDate: '2020-01-01' }))).toBe('paused');
  });

  it('o dia é o local, mesmo tarde da noite', () => {
    expect(dayOf(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
  });
});

describe('sorteio', () => {
  const list = [banner(), banner({ id: 'b' }), banner({ id: 'c', position: 'pet_detail_inline' }), banner({ id: 'd', endDate: '2020-01-01' })];

  it('só entra o que está no ar naquela posição, sem repetir o último', () => {
    expect(pickBanner(list, 'feed_inline', 'a', () => 0.99).id).toBe('b');
    expect(pickBanner(list, 'pet_detail_inline', 'c').id).toBe('c');
    expect(pickBanner(list, 'community_detail_inline')).toBeNull();
  });
});

describe('formulários', () => {
  const ok = { imageUrl: 'https://x/y.jpg', alt: 'Banho com desconto', linkUrl: 'https://loja.com.br', position: 'feed_inline' };

  it('datas vazias viram null, para poder tirar o prazo', () => {
    expect(parseBanner({ ...ok, startDate: '', endDate: '' })).toMatchObject({ startDate: null, endDate: null, status: 'active' });
  });

  it('recusa o que não dá para mostrar', () => {
    for (const bad of [{ imageUrl: '' }, { alt: ' ' }, { linkUrl: 'javascript:alert(1)' }, { position: 'home' }, { startDate: '2026-02-02', endDate: '2026-02-01' }]) {
      expect(() => parseBanner({ ...ok, ...bad })).toThrow();
    }
    expect(() => parsePartner({ name: ' ' })).toThrow();
  });
});
