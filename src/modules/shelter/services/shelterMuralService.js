/**
 * Publicações do mural do abrigo (`club_posts`): criar, editar, mudar a situação,
 * fixar, excluir e ocultar comentários. Curtir, comentar e listar ficam em
 * `clubFeedService`. Quem pode: administração ou permissão `feed` (rules).
 */
import {
  collection, doc, getDocs, setDoc, updateDoc, query, where, serverTimestamp, arrayUnion, arrayRemove, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { CLUB_COLLECTIONS as COL } from '@/modules/organizations/domain/constants';
import {
  POST_STATUS, derivePostStatus, normalizeMuralPostInput, statusFields,
} from '@/modules/shelter/domain/engagement/mural';

function requireUser(user) {
  if (!user?.uid) throw new Error('Entre na sua conta para cuidar do mural.');
}

function clean(input, now) {
  const { hasContent, ...fields } = normalizeMuralPostInput(input, now);
  if (!hasContent) throw new Error('Escreva um título, uma mensagem ou ponha uma foto.');
  return fields;
}

export async function createMuralPost(clubId, input, user, profile, now = Date.now()) {
  requireUser(user);
  const fields = clean(input, now);
  const ref = doc(collection(db, COL.posts));
  await setDoc(ref, {
    id: ref.id,
    club_id: clubId,
    author_id: user.uid,
    author_name: profile?.platform_name || profile?.full_name || user.displayName || 'Equipe do abrigo',
    author_photo: profile?.photo_url || user.photoURL || '',
    ...fields,
    likes_count: 0,
    comments_count: 0,
    created_at_ms: now,
    created_at: serverTimestamp(),
  });
  await createAuditLog({ action: 'club_mural_post_created', actor: user, details: { club_id: clubId, post_id: ref.id, status: fields.status } });
  return ref.id;
}

export async function updateMuralPost(post, input, user, now = Date.now()) {
  requireUser(user);
  const fields = clean(input, now);
  const wasPublic = derivePostStatus(post, now) === POST_STATUS.PUBLISHED;
  await updateDoc(doc(db, COL.posts, post.id), {
    ...fields,
    ...(fields.status === POST_STATUS.PUBLISHED && statusFields(post, fields.status, now)),
    // Mexer no rascunho não é "editado": ninguém viu a versão anterior.
    ...(wasPublic && { edited: true }),
    updated_at: serverTimestamp(),
  });
  await createAuditLog({ action: 'club_mural_post_updated', actor: user, details: { post_id: post.id, status: fields.status } });
}

/** Publica agora, arquiva ou devolve à página. */
export async function setPostStatus(post, status, user, now = Date.now()) {
  requireUser(user);
  await updateDoc(doc(db, COL.posts, post.id), { ...statusFields(post, status, now), updated_at: serverTimestamp() });
  await createAuditLog({ action: 'club_mural_post_status_changed', actor: user, details: { post_id: post.id, status } });
}

export async function setPostPinned(post, pinned, user, now = Date.now()) {
  requireUser(user);
  await updateDoc(doc(db, COL.posts, post.id), { pinned, pinned_at: pinned ? now : null, updated_at: serverTimestamp() });
  await createAuditLog({ action: pinned ? 'club_mural_post_pinned' : 'club_mural_post_unpinned', actor: user, details: { post_id: post.id } });
}

/**
 * Exclui a publicação e os comentários dela. As curtidas só guardam ids e as
 * rules só deixam cada pessoa apagar a sua: sem a publicação, não aparecem.
 */
export async function deleteMuralPost(post, user) {
  requireUser(user);
  const comments = await getDocs(query(collection(db, COL.postComments), where('post_id', '==', post.id)));
  // ponytail: um lote do Firestore leva 500 escritas; quebrar em lotes se um mural passar disso.
  const batch = writeBatch(db);
  comments.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, COL.posts, post.id));
  await batch.commit();
  await createAuditLog({ action: 'club_post_deleted', actor: user, details: { club_id: post.club_id, post_id: post.id } });
}

export async function setCommentHidden(postId, commentId, hidden, user) {
  requireUser(user);
  await updateDoc(doc(db, COL.posts, postId), {
    'moderation.hidden_comment_ids': hidden ? arrayUnion(commentId) : arrayRemove(commentId),
    updated_at: serverTimestamp(),
  });
  await createAuditLog({ action: hidden ? 'club_mural_comment_hidden' : 'club_mural_comment_unhidden', actor: user, details: { post_id: postId, comment_id: commentId } });
}
