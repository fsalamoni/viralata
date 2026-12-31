import { describe, expect, it } from 'vitest';
import { campaignPercent, campaignWhen, isReceiptWaiting, sortCampaigns } from './donations';

describe('campanhas de doação', () => {
  it('deixa as abertas na frente, sem mudar a ordem entre elas', () => {
    const list = [{ id: 'a', status: 'concluded' }, { id: 'b', status: 'active' }, { id: 'c' }];
    expect(sortCampaigns(list).map((c) => c.id)).toEqual(['b', 'c', 'a']);
  });

  it('diz o prazo em palavras', () => {
    const when = (c) => campaignWhen(c, '2027-01-10');
    expect(when({ deadline: '2027-01-10' })).toBe('Até 10/01/2027');
    expect(when({ deadline: '2027-01-09' })).toBe('O prazo terminou em 09/01/2027');
    expect(when({ status: 'concluded', deadline: '2027-02-01' })).toBe('Encerrada');
    expect(when({})).toBe('');
  });

  it('calcula quanto falta sem dividir por zero', () => {
    expect(campaignPercent({ raised: 50, goal: 200 })).toBe(25);
    expect(campaignPercent({ goal: 0 })).toBe(0);
  });

  it('comprovante antigo marcado como visualizado ainda espera resposta', () => {
    expect(['pending', 'reviewed', 'confirmed', 'rejected'].filter((status) => isReceiptWaiting({ status }))).toEqual(['pending', 'reviewed']);
  });
});
