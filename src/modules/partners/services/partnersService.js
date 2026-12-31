/**
 * Parceiros (`partners`, só a administração lê) e banners (`partners/{id}/banners`; o público lê os ativos).
 * Cada vista e cada clique vira um documento em `events`, sem nada que identifique a pessoa.
 */
import {
  addDoc, collection, collectionGroup, deleteDoc, doc, getCountFromServer, getDocs, orderBy, query, serverTimestamp, updateDoc,
  where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { createAuditLog } from '@/core/services/auditService';
import { dayOf, parseBanner, parsePartner } from '../domain/banner';

const bannersOf = (partnerId) => collection(db, 'partners', partnerId, 'banners');
const eventsOf = (partnerId, bannerId) => collection(db, 'partners', partnerId, 'banners', bannerId, 'events');
const toBanner = (d) => ({ id: d.id, partnerId: d.ref.parent.parent.id, ...d.data() });
const monthOf = () => dayOf().slice(0, 7);

/** Parceiros em ordem alfabética, cada um com os próprios banners. */
export async function listPartners() {
  const [partners, banners] = await Promise.all([getDocs(collection(db, 'partners')), getDocs(collectionGroup(db, 'banners'))]);
  const all = banners.docs.map(toBanner);
  return partners.docs
    .map((d) => ({ id: d.id, ...d.data(), banners: all.filter((b) => b.partnerId === d.id) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** Para o público: uma consulta só, que serve todas as posições. O índice de grupo é (status, position). */
export async function listActiveBanners() {
  const snap = await getDocs(query(collectionGroup(db, 'banners'), where('status', '==', 'active'), orderBy('position')));
  return snap.docs.map(toBanner);
}

export async function savePartner(partnerId, input, actor) {
  const partner = { ...parsePartner(input), updatedAt: serverTimestamp() };
  if (partnerId) await updateDoc(doc(db, 'partners', partnerId), partner);
  else await addDoc(collection(db, 'partners'), { ...partner, createdAt: serverTimestamp(), createdBy: actor.uid });
  await createAuditLog({ action: partnerId ? 'partner_updated' : 'partner_created', actor, details: { name: partner.name } });
}

/** Tira o parceiro e os banners. As contagens ficam órfãs no banco: não identificam ninguém e nada as lê. */
export async function deletePartner(partner, actor) {
  const banners = await getDocs(bannersOf(partner.id));
  const batch = writeBatch(db);
  banners.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'partners', partner.id));
  await batch.commit();
  await createAuditLog({ action: 'partner_deleted', actor, details: { name: partner.name, banners: banners.size } });
}

export async function saveBanner(partnerId, bannerId, input, actor) {
  const banner = { ...parseBanner(input), updatedAt: serverTimestamp() };
  if (bannerId) await updateDoc(doc(bannersOf(partnerId), bannerId), banner);
  else await addDoc(bannersOf(partnerId), { ...banner, createdAt: serverTimestamp(), createdBy: actor.uid });
  await createAuditLog({
    action: bannerId ? 'partner_banner_updated' : 'partner_banner_created', actor, details: { banner: banner.alt, status: banner.status },
  });
}

export async function deleteBanner(banner, actor) {
  await deleteDoc(doc(bannersOf(banner.partnerId), banner.id));
  await createAuditLog({ action: 'partner_banner_deleted', actor, details: { banner: banner.alt } });
}

/** `type`: 'view' ou 'click'. Robôs não contam, e falhar não atrapalha quem navega. */
export async function trackBanner(banner, type) {
  if (/bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)) return;
  try {
    await addDoc(eventsOf(banner.partnerId, banner.id), {
      type, position: banner.position, month: monthOf(), timestamp: serverTimestamp(),
    });
  } catch (err) {
    logger.warn('contagem do banner falhou:', err);
  }
}

/** Vistas e cliques do mês e de sempre. Igualdade em campos simples: não pede índice composto. */
export async function countBanner(partnerId, bannerId) {
  const count = async (...filters) => (await getCountFromServer(query(eventsOf(partnerId, bannerId), ...filters))).data().count;
  const month = where('month', '==', monthOf());
  const [views, clicks, monthViews, monthClicks] = await Promise.all([
    count(where('type', '==', 'view')), count(where('type', '==', 'click')),
    count(where('type', '==', 'view'), month), count(where('type', '==', 'click'), month),
  ]);
  return { views, clicks, monthViews, monthClicks };
}
