import { describe, it, expect } from 'vitest';
import { buildPixPayload, crc16, normalizePixKey } from './pix';
import { formatCnpj, isValidCnpj } from './cnpjUtils';

describe('normalizePixKey', () => {
  it.each([
    [' Doe@ONG.org ', 'doe@ong.org'],
    ['529.982.247-25', '52998224725'],
    ['11.222.333/0001-81', '11222333000181'],
    ['12.ABC.345/01DE-35', '12ABC34501DE35'],
    ['(51) 99999-8888', '+5551999998888'],
    ['+55 51 99999-8888', '+5551999998888'],
    ['5551999998888', '+5551999998888'],
    ['123E4567-E12B-12D1-A456-426655440000', '123e4567-e12b-12d1-a456-426655440000'],
  ])('%s → %s', (input, out) => expect(normalizePixKey(input)).toBe(out));

  it.each(['529.982.247-26', 'Pix da ONG', '123', '', null, '+1 202 555 0100'])(
    'sem certeza não gera QR: %s', (input) => expect(normalizePixKey(input)).toBeNull(),
  );

  it('11 dígitos que servem para CPF e celular ficam sem QR', () => {
    // CPF válido cujo 3º dígito é 9: impossível saber qual dos dois é.
    expect(normalizePixKey('11987654374')).toBeNull();
    expect(normalizePixKey('(11) 98765-4374')).toBe('+5511987654374');
  });
});

describe('buildPixPayload', () => {
  it('confere com o exemplo do manual do BCB', () => {
    expect(buildPixPayload({ key: '123e4567-e12b-12d1-a456-426655440000', name: 'Fulano de Tal', city: 'BRASILIA' })).toBe(
      '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D',
    );
  });

  it('inclui o valor, tira acentos e fecha com CRC válido', () => {
    const p = buildPixPayload({ key: 'pix@ong.org', name: 'Associação São Chico dos Animais', city: 'São José dos Campos', amountCents: 12990 });
    expect(p).toContain('5406129.90');
    expect(p).toContain('5924Associacao Sao Chico dos6015Sao Jose dos Ca');
    expect(crc16(p.slice(0, -4))).toBe(p.slice(-4));
  });
});

describe('CNPJ', () => {
  it('valida o numérico e o alfanumérico, e formata os dois', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
    expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true);
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false);
    expect(isValidCnpj('00.000.000/0000-00')).toBe(false);
    expect(formatCnpj('12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(formatCnpj('112223')).toBe('11.222.3');
    expect(formatCnpj('')).toBe('');
  });
});
