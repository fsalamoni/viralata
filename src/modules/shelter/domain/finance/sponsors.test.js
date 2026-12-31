import { describe, expect, it } from 'vitest';
import {
  publicSponsor, renewedEnd, sponsorSchema, sponsorsSummary, sponsorState, termText,
} from './sponsors';

const T = '2026-12-31';
const s = (o = {}) => ({ id: 'a', name: 'Pet Feliz', kind: 'goods', offer: '20 kg de ração', ends_on: '', ...o });

describe('parceiros do abrigo', () => {
  it('estado pelo prazo', () => {
    expect(sponsorState(s(), T)).toBe('active');
    expect(sponsorState(s({ ends_on: T }), T)).toBe('expiring');
    expect(sponsorState(s({ ends_on: '2027-01-30' }), T)).toBe('expiring');
    expect(sponsorState(s({ ends_on: '2027-01-31' }), T)).toBe('active');
    expect(sponsorState(s({ ends_on: '2026-12-30' }), T)).toBe('expired');
    expect(sponsorState(s({ ends_on: '2027-06-01', ended: true }), T)).toBe('ended');
    expect(termText(s({ ends_on: T }), T)).toBe('Termina hoje');
  });

  it('renova por um ano sem perder os dias que faltam', () => {
    expect(renewedEnd(s({ ends_on: '2027-01-15' }), T)).toBe('2028-01-15');
    expect(renewedEnd(s({ ends_on: '2026-10-01' }), T)).toBe('2027-12-31');
    expect(renewedEnd(s(), '2028-02-29')).toBe('2029-02-28');
  });

  it('o que pede atenção vem primeiro e encerradas ficam à parte', () => {
    const r = sponsorsSummary([
      s({ id: '1' }), s({ id: '2', ends_on: '2027-01-10' }), s({ id: '3', ends_on: '2026-01-10' }), s({ id: '4', ended: true }),
    ], T);
    expect(r.current.map((x) => x.id)).toEqual(['3', '2', '1']);
    expect(r.ended.map((x) => x.id)).toEqual(['4']);
  });

  it('completa o site e recusa outros protocolos', () => {
    expect(sponsorSchema.parse(s({ site_url: 'petfeliz.com.br' })).site_url).toBe('https://petfeliz.com.br');
    expect(sponsorSchema.parse(s({ site_url: 'Https://petfeliz.com.br' })).site_url).toBe('https://petfeliz.com.br');
    expect(sponsorSchema.safeParse(s({ site_url: 'javascript:alert(1)' })).success).toBe(false);
    expect(sponsorSchema.safeParse(s({ starts_on: '2026-05-01', ends_on: '2026-04-01' })).success).toBe(false);
  });

  it('o público não recebe acordo nem contato', () => {
    expect(Object.keys(publicSponsor(s({ contact: '11 99999', counterpart: 'post' }))).sort())
      .toEqual(['ends_on', 'logo_url', 'name', 'site_url']);
  });
});
