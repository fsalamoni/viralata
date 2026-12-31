import { describe, expect, it } from 'vitest';
import { reportCode, reportMapUrl, reportTitle } from './report';

describe('report', () => {
  it('encurta o código e dá título a cada tipo', () => {
    expect(reportCode('aB3dEfGh1234')).toBe('AB3DEFGH');
    expect(reportTitle({ type: 'pet', target_name: 'Mel' })).toBe('Anúncio de Mel');
    expect(reportTitle({ type: 'post' })).toBe('Publicação de sem nome');
    expect(reportTitle({ description: 'x' })).toBe('Maus-tratos');
  });

  it('só monta o mapa com as duas coordenadas', () => {
    expect(reportMapUrl({ latitude: -30.03, longitude: -51.2 })).toContain('-30.03,-51.2');
    expect(reportMapUrl({ latitude: null, longitude: null })).toBeNull();
  });
});
