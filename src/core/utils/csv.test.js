import { expect, it } from 'vitest';
import { csvCell } from './csv';

it('planilha não executa fórmula vinda de texto, e número usa vírgula', () => {
  expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  expect(csvCell('Ração')).toBe('"Ração"');
  expect(csvCell(-12.5)).toBe('"-12,5"');
  expect(csvCell(null)).toBe('""');
});
