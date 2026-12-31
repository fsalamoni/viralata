/**
 * @fileoverview Espelho público das feiras (TASK-939): projeta
 * clubs/{clubId}/exhibitions em exhibitions_public, lida sem conta. Lista
 * fechada de campos: nada interno do abrigo sai daqui.
 *
 * Testável sem firebase-admin — recebe os docs já lidos.
 */

'use strict';

const EXHIBITION_PUBLIC_STATUSES = ['scheduled', 'active', 'completed'];

function str(v, max = 2000) {
  return typeof v === 'string' && v ? v.slice(0, max) : null;
}

function shelterFields(club) {
  return {
    shelter_name: str(club?.name, 200) || 'Abrigo',
    shelter_city: str(club?.city, 120) || '',
    shelter_state: str(club?.state, 2) || '',
    shelter_logo_url: str(club?.logo_url, 1000),
  };
}

/**
 * @param {{id:string, clubId:string, exhibition:object|null, club:object|null}} p
 * @returns {object|null} doc público, ou null se não deve ser espelhado (apaga)
 */
function buildExhibitionPublicDoc({ id, clubId, exhibition, club }) {
  if (!exhibition) return null;
  if (!EXHIBITION_PUBLIC_STATUSES.includes(exhibition.status)) return null;
  const petIds = Array.isArray(exhibition.pet_ids) ? exhibition.pet_ids : [];
  const external = Array.isArray(exhibition.external_pets) ? exhibition.external_pets : [];
  return {
    id,
    shelter_club_id: clubId,
    title: str(exhibition.title, 200) || 'Vitrine',
    description: str(exhibition.description, 2000),
    location: str(exhibition.venue?.address, 300) || str(exhibition.location, 300),
    datetime_start: str(exhibition.datetime_start, 40),
    datetime_end: str(exhibition.datetime_end, 40),
    status: exhibition.status,
    cover_url: str(exhibition.cover_url, 1000),
    // Só o id: a página lê o pet na hora, e quem já foi adotado sai da lista.
    pet_ids: petIds.filter((p) => typeof p === 'string').slice(0, 60),
    internal_pets_count: petIds.length,
    external_pets_count: external.length,
    requires_volunteers: exhibition.requires_volunteers === true,
    ...shelterFields(club),
    mirrored_at: new Date().toISOString(),
  };
}

module.exports = { buildExhibitionPublicDoc };
