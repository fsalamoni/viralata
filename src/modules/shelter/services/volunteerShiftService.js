/**
 * Escalas de feira vistas pelo voluntário: listar as abertas nos abrigos em
 * que ele está inscrito e entrar. Sair é apagar a participação
 * (`deleteParticipation`), que devolve a vaga.
 *
 * Entrar grava a participação `{shiftId}_{uid}` e soma uma vaga preenchida na
 * escala, no mesmo batch. As regras do Firestore só aceitam os dois juntos,
 * então ninguém ocupa vaga sem aparecer na lista nem entra duas vezes.
 */
import {
  collection, doc, increment, serverTimestamp, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { listExhibitions, listShifts } from '@/modules/shelter/services/exhibitionService';
import { listParticipations } from '@/modules/shelter/services/volunteerParticipationService';
import { listUserVolunteerRosters } from '@/modules/shelter/services/volunteerProfileService';
import { createVolunteerParticipationSchema } from '@/modules/shelter/domain/operational/volunteerProfile';

const RECENT_MS = 7 * 24 * 60 * 60 * 1000;

export const shiftParticipationId = (shiftId, uid) => `${shiftId}_${uid}`;

function refs({ shelter_club_id: clubId, exhibition_id: exhibitionId, id: shiftId }, uid) {
  const club = doc(db, 'clubs', clubId);
  return {
    shift: doc(club, 'exhibitions', exhibitionId, 'shifts', shiftId),
    participation: doc(
      collection(club, 'volunteer_participations'),
      shiftParticipationId(shiftId, uid),
    ),
  };
}

/** Escalas futuras dos abrigos informados, da mais próxima para a mais distante. */
export async function listUpcomingShifts(clubIds, now = new Date()) {
  if (!db || !clubIds?.length) return [];
  // Uma feira de vários dias pode já ter começado e ainda ter escala aberta.
  const fromDate = new Date(now.getTime() - RECENT_MS).toISOString();
  const perClub = await Promise.all(clubIds.map(async (clubId) => {
    const exhibitions = await listExhibitions(clubId, { fromDate });
    const upcoming = exhibitions.filter((e) => ['scheduled', 'active'].includes(e.status));
    const shifts = await Promise.all(upcoming.map(async (e) => (
      (await listShifts(clubId, e.id)).map((s) => ({ ...s, exhibition_title: e.title }))
    )));
    return shifts.flat();
  }));
  return perClub.flat()
    .filter((s) => new Date(s.start_at) >= now)
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
}

export async function joinShift(shift, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para participar.');
  if ((shift.slots_filled || 0) >= shift.slots_total) throw new Error('Esta escala já está completa.');

  const participation = createVolunteerParticipationSchema.parse({
    shelter_club_id: shift.shelter_club_id,
    volunteer_uid: actor.uid,
    volunteer_name: actor.name || 'Voluntário',
    event_type: 'exhibition',
    exhibition_id: shift.exhibition_id,
    shift_id: shift.id,
    event_label: shift.exhibition_title || 'Feira de adoção',
    event_date: shift.start_at,
    role: shift.role,
  });
  const r = refs(shift, actor.uid);
  const batch = writeBatch(db);
  batch.set(r.participation, {
    ...participation,
    hours_logged: 0,
    created_by: actor.uid,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  batch.update(r.shift, { slots_filled: increment(1), updated_at: serverTimestamp() });
  await batch.commit();
}

/** Participações da pessoa em todos os abrigos, da mais recente para a mais antiga. */
export async function listMyParticipations(uid) {
  if (!db || !uid) return [];
  const rosters = await listUserVolunteerRosters(uid);
  const lists = await Promise.all(
    rosters.map((r) => listParticipations(r.shelter_club_id, { volunteerUid: uid, maxResults: 1000 })),
  );
  return lists.flat().sort((a, b) => b.event_date.localeCompare(a.event_date));
}
