/** Responsável por um pet. Sem responsável = de pessoa (não de abrigo) que já não tem conta. */
export function findPetOwner(pet, users, clubs) {
  const isClub = pet.owner_type === 'organization';
  const list = isClub ? clubs : users;
  const owner = list?.find((o) => o.id === pet.owner_id);
  return {
    ownerName: owner && (isClub ? owner.name : owner.full_name || owner.platform_name || owner.email),
    // Enquanto a lista não chegou não dá para afirmar que falta alguém.
    orphan: !isClub && Boolean(list) && !owner,
  };
}
