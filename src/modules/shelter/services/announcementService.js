/**
 * Comunicados do abrigo (flag SHELTER_ANNOUNCEMENTS_V1).
 *   clubs/{id}/announcements/{id}  o que foi enviado, para quais públicos e a quantos
 * O aviso em si vai para `notifications`, o sino que todo mundo já usa.
 */
import {
  addDoc, collection, getDocs, limit, orderBy, query,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { notifyUsers } from '@/core/services/notificationService';
import { listClubMembers } from '@/modules/organizations/services/clubService';
import { announcementSchema, recipientsOf } from '../domain/operational/announcements';
import { listApplications } from './adoptionService';
import { listFosterPlacements } from './fosterService';
import { listGodparents } from './shelterGodparentsService';
import { listShelterVolunteers } from './volunteerProfileService';

const col = (clubId) => collection(db, 'clubs', clubId, 'announcements');
// ponytail: teto por público; acima disso o envio pede uma função no servidor.
const MAX = 1000;

/** { publico: [uid] } de quem tem vínculo com o abrigo e conta no app. */
export async function listAudiencePeople(clubId) {
  const [members, volunteers, fosters, adoptions, godparents] = await Promise.all([
    listClubMembers(clubId),
    listShelterVolunteers(clubId, { maxResults: MAX }),
    listFosterPlacements(clubId, { maxResults: MAX }),
    listApplications(clubId, { status: 'adoption_completed', maxResults: MAX }),
    listGodparents(clubId),
  ]);
  const ids = (list, field, keep = () => true) => list.filter(keep).map((x) => x[field]).filter(Boolean);
  return {
    members: ids(members, 'user_id'),
    volunteers: ids(volunteers, 'volunteer_uid', (v) => v.status === 'active'),
    fosters: ids(fosters, 'foster_uid', (f) => ['active', 'extended'].includes(f.status)),
    adopters: ids(adoptions, 'applicant_uid'),
    godparents: ids(godparents, 'user_uid', (g) => g.status === 'active'),
  };
}

export async function listAnnouncements(clubId) {
  const snap = await getDocs(query(col(clubId), orderBy('created_at_ms', 'desc'), limit(30)));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

/** Registra e envia. Devolve quantas pessoas receberam. */
export async function sendAnnouncement(clubId, clubName, input, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  const value = parsed.data;
  const recipients = recipientsOf(await listAudiencePeople(clubId), value.audiences, user.uid);
  if (recipients.length === 0) throw new Error('Ainda não há ninguém com conta no app nesse público.');
  await addDoc(col(clubId), {
    ...value, club_id: clubId, recipients: recipients.length, created_by: user.uid, created_at_ms: Date.now(),
  });
  const delivered = await notifyUsers(recipients, {
    title: `${clubName}: ${value.title}`,
    message: value.message,
    link: `/organizacoes/${clubId}`,
    actor: user,
  });
  await createAuditLog({
    action: 'shelter_announcement_sent',
    actor: user,
    details: { club_id: clubId, audiences: value.audiences.join(','), recipients: delivered },
  }).catch(() => {});
  if (delivered < recipients.length) {
    throw new Error(`O comunicado chegou a ${delivered} de ${recipients.length} pessoas. Confira a conexão antes de repetir.`);
  }
  return delivered;
}
