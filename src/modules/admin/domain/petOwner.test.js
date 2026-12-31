import { describe, expect, it } from 'vitest';
import { findPetOwner } from './petOwner';

const users = [{ id: 'u1', full_name: 'Ana' }];
const clubs = [{ id: 'c1', name: 'Abrigo Sol' }];

describe('findPetOwner', () => {
  it('acha a pessoa ou o abrigo', () => {
    expect(findPetOwner({ owner_type: 'user', owner_id: 'u1' }, users, clubs)).toEqual({ ownerName: 'Ana', orphan: false });
    expect(findPetOwner({ owner_type: 'organization', owner_id: 'c1' }, users, clubs)).toEqual({ ownerName: 'Abrigo Sol', orphan: false });
  });

  it('só chama de sem responsável o pet de pessoa que não tem mais conta', () => {
    expect(findPetOwner({ owner_type: 'user', owner_id: 'saiu' }, users, clubs).orphan).toBe(true);
    expect(findPetOwner({ owner_type: 'organization', owner_id: 'saiu' }, users, clubs).orphan).toBe(false);
  });

  it('não acusa ninguém enquanto a lista de usuários carrega', () => {
    expect(findPetOwner({ owner_type: 'user', owner_id: 'u1' }, undefined, undefined).orphan).toBe(false);
  });
});
