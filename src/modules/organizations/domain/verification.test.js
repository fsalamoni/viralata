import { describe, expect, it } from 'vitest';
import { isVerified, refusalSchema, verificationSchema, verifiedIdentity } from './verification';

const club = { id: 'c1', name: ' Patinhas ', cnpj: '11.222.333/0001-81' };
const record = { club_id: 'c1', ...verifiedIdentity(club) };

describe('selo de abrigo verificado', () => {
  it('vale enquanto nome e CNPJ são os conferidos', () => {
    expect(isVerified(club, record)).toBe(true);
    expect(isVerified({ ...club, description: 'nova' }, record)).toBe(true);
    expect(isVerified({ ...club, name: 'Outro abrigo' }, record)).toBe(false);
    expect(isVerified({ ...club, cnpj: '' }, record)).toBe(false);
  });

  it('não vale sem registro nem com registro de outro abrigo', () => {
    expect(isVerified(club, undefined)).toBe(false);
    expect(isVerified(undefined, undefined)).toBe(false);
    expect(isVerified({ ...club, id: 'c2' }, record)).toBe(false);
  });

  it('abrigo sem CNPJ pode ser verificado', () => {
    const informal = { id: 'c3', name: 'Lar da Rua' };
    expect(isVerified(informal, { club_id: 'c3', ...verifiedIdentity(informal) })).toBe(true);
  });

  it('pedido e recusa exigem texto', () => {
    expect(verificationSchema.safeParse({ responsible: 'Ana Lima', proof: 'oi' }).success).toBe(false);
    expect(refusalSchema.safeParse('não').success).toBe(false);
  });
});
