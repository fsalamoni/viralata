/**
 * @fileoverview Serviço de Denúncias de Maus-Tratos — Viralata
 */
import {
  collection, addDoc, getDocs, query, where, orderBy, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { compressImageFile, uploadFile } from '@/core/services/storageService';
import { createAuditLog } from '@/core/services/auditService';

const COLLECTION = 'abuse_reports';

export async function createAbuseReport({ description, latitude, longitude, address, photoFiles }, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  let photo_urls = [];
  if (photoFiles?.length) {
    photo_urls = await Promise.all(
      photoFiles.map(async (f) => {
        // `uploads/` é público. `reports/` só abre para quem enviou e pelo link guardado na denúncia.
        const { file } = await compressImageFile(f, { maxDim: 2400, quality: 0.85 });
        return (await uploadFile(file, { uid: actor.uid, folder: 'photos', root: 'reports' })).url;
      })
    );
  }
  const ref = await addDoc(collection(db, COLLECTION), {
    reporter_uid: actor.uid,
    reporter_name: actor.displayName || '',
    description,
    latitude: latitude || null,
    longitude: longitude || null,
    address: address || '',
    photo_urls,
    status: 'pending',
    created_at: serverTimestamp(),
  });
  await createAuditLog({ action: 'abuse_report_created', actor, details: { report_id: ref.id } });
  return ref.id;
}

/**
 * Denúncia de um conteúdo (anúncio, publicação, tópico ou comentário). Cai na
 * mesma fila de /admin/denuncias. O trecho fica guardado para a análise mesmo
 * que o conteúdo seja apagado depois.
 */
export async function createContentReport({ type, targetId, targetName, excerpt, path, reason, details }, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para denunciar.');
  const ref = await addDoc(collection(db, COLLECTION), {
    type,
    target_id: targetId,
    target_name: targetName || '',
    target_path: path || '',
    excerpt: String(excerpt || '').slice(0, 500),
    reporter_uid: actor.uid,
    reporter_name: actor.displayName || '',
    description: [reason, details?.trim()].filter(Boolean).join('\n'),
    photo_urls: [],
    status: 'pending',
    created_at: serverTimestamp(),
  });
  await createAuditLog({ action: `${type}_report_created`, actor, details: { report_id: ref.id, target_id: targetId } });
  return ref.id;
}

export async function getMyReports(userId) {
  if (!db || !userId) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTION), where('reporter_uid', '==', userId), orderBy('created_at', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getAllReports() {
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COLLECTION), orderBy('created_at', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function updateReportStatus(reportId, status, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  const { doc, updateDoc } = await import('firebase/firestore');
  await updateDoc(doc(db, COLLECTION, reportId), {
    status,
    updated_at: serverTimestamp(),
    updated_by: actor?.uid || null,
  });
  await createAuditLog({ action: `abuse_report_status_changed`, actor, details: { report_id: reportId, new_status: status } });
}
