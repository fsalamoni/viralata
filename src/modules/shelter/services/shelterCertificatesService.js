/**
 * Certidões e licenças do abrigo (flag SHELTER_CERTIFICATES_V1), em
 * clubs/{clubId}/certificates. Só a equipe financeira lê e grava.
 */
import {
  collection, deleteDoc, doc, getDocs, setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { uploadFile } from '@/core/services/storageService';
import { certificateName, certificateSchema } from '../domain/documents/certificates';

const col = (clubId) => collection(db, 'clubs', clubId, 'certificates');
const audit = (action, actor, details) => createAuditLog({ action, actor, details }).catch(() => {});

function requireUser(user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
}

export async function listCertificates(clubId) {
  return (await getDocs(col(clubId))).docs.map((d) => ({ ...d.data(), id: d.id }));
}

export async function saveCertificate(clubId, current, input, file, user) {
  requireUser(user);
  const parsed = certificateSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  const body = { ...parsed.data, updated_by: user.uid, updated_at_ms: Date.now() };
  if (file) {
    // Mesma pasta fechada dos comprovantes (storage.rules): a equipe abre pelo link guardado aqui.
    const up = await uploadFile(file, { uid: user.uid, folder: clubId, root: 'shelter_receipts' });
    body.file = { url: up.url, path: up.path, name: up.name };
  }
  if (current) await updateDoc(doc(col(clubId), current.id), body);
  else await setDoc(doc(col(clubId)), { ...body, club_id: clubId, created_by: user.uid, created_at_ms: Date.now() });
  await audit('shelter_certificate_saved', user, { club_id: clubId, name: certificateName(body) });
}

export async function deleteCertificate(clubId, cert, user) {
  requireUser(user);
  await deleteDoc(doc(col(clubId), cert.id));
  await audit('shelter_certificate_deleted', user, { club_id: clubId, name: certificateName(cert) });
}
