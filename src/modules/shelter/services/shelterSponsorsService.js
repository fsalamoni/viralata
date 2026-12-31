/**
 * Parceiros e patrocínios do abrigo (flag SHELTER_SPONSORS_V1).
 *   clubs/{id}/sponsors/{id}         acordo completo, só da equipe financeira
 *   clubs/{id}/public_sponsors/{id}  nome, logo e site de quem aceitou aparecer
 */
import {
  collection, doc, getDocs, limit, query, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { publicSponsor, renewedEnd, sponsorSchema } from '../domain/finance/sponsors';
import { todayISO } from '../domain/operational/routines';

const col = (clubId) => collection(db, 'clubs', clubId, 'sponsors');
const publicCol = (clubId) => collection(db, 'clubs', clubId, 'public_sponsors');
const read = async (ref) => (await getDocs(query(ref, limit(300)))).docs.map((d) => ({ ...d.data(), id: d.id }));

export const listSponsors = (clubId) => read(col(clubId));
export const listPublicSponsors = (clubId) => read(publicCol(clubId));

/** Acordo e vitrine mudam juntos. */
async function save(clubId, current, input, ended, user, action) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  const parsed = sponsorSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  const ref = current ? doc(col(clubId), current.id) : doc(col(clubId));
  const now = Date.now();
  const batch = writeBatch(db);
  batch.set(ref, {
    ...parsed.data,
    ended,
    club_id: clubId,
    updated_by: user.uid,
    updated_at_ms: now,
    created_at_ms: current?.created_at_ms ?? now,
  });
  const publicRef = doc(publicCol(clubId), ref.id);
  if (parsed.data.is_public && !ended) batch.set(publicRef, publicSponsor(parsed.data));
  else batch.delete(publicRef);
  await batch.commit();
  await createAuditLog({ action, actor: user, details: { club_id: clubId, name: parsed.data.name } }).catch(() => {});
}

/** Salvar o formulário reabre uma parceria encerrada. */
export const saveSponsor = (clubId, current, input, user) => save(clubId, current, input, false, user, 'shelter_sponsor_saved');
export const endSponsor = (clubId, s, user) => save(clubId, s, s, true, user, 'shelter_sponsor_ended');
export const renewSponsor = (clubId, s, user) => save(clubId, s, { ...s, ends_on: renewedEnd(s, todayISO()) }, false, user, 'shelter_sponsor_renewed');
