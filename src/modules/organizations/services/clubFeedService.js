/**
 * Leitura do mural e o que o público faz nele: curtir e comentar.
 * Publicar, editar e excluir ficam em `shelterMuralService`.
 */

import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
  orderBy,
  limit,
  increment,
  runTransaction,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { personName } from '@/core/utils/person';
import { logger } from '@/core/lib/logger';
import { CLUB_COLLECTIONS } from '../domain/constants.js';
import { normalizeCommentInput } from '../domain/validators.js';

const COL = CLUB_COLLECTIONS;

function likeId(postId, userId) {
  return `${postId}_${userId}`;
}

/* ============================== Posts ============================== */

export async function listClubPosts(clubId) {
  if (!db || !clubId) return [];
  const snap = await getDocs(query(collection(db, COL.posts), where('club_id', '==', clubId)));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.created_at_ms || 0) - (a.created_at_ms || 0));
}

/** As mais novas de todos os abrigos, para o mural aberto. */
export async function listLatestClubPosts(max = 50) {
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COL.posts), orderBy('created_at_ms', 'desc'), limit(max)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/* ============================== Likes ============================== */

/** Retorna um Set com os IDs dos posts que o usuário curtiu nesta ONG. */
export async function listMyLikedPostIds(clubId, userId) {
  if (!db || !clubId || !userId) return [];
  // Pega todos os likes do user (sem filtro por club) — coleções são
  // particionadas por ONG, então o caller pode ter curtido em qualquer uma.
  const snap = await getDocs(query(collection(db, COL.postLikes), where('user_id', '==', userId)));
  return snap.docs
    .map((d) => d.data().post_id)
    .filter(Boolean);
}

/** Curte / descurte um post (idempotente). Usa transação para manter
 *  `likes_count` consistente. */
export async function toggleClubPostLike(post, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  if (!post) throw new Error('Post inválido.');
  if (!post.allow_likes) throw new Error('Este post não permite curtidas.');

  const likeRef = doc(db, COL.postLikes, likeId(post.id, user.uid));
  const postRef = doc(db, COL.posts, post.id);

  return runTransaction(db, async (tx) => {
    const likeSnap = await tx.get(likeRef);
    if (likeSnap.exists()) {
      tx.delete(likeRef);
      tx.update(postRef, { likes_count: increment(-1) });
      return { liked: false };
    }
    tx.set(likeRef, {
      id: likeRef.id,
      post_id: post.id,
      club_id: post.club_id,
      user_id: user.uid,
      created_at: serverTimestamp(),
    });
    tx.update(postRef, { likes_count: increment(1) });
    return { liked: true };
  });
}

/* ============================== Comments ============================== */

export async function listClubPostComments(postId) {
  if (!db || !postId) return [];
  try {
    const snap = await getDocs(
      query(collection(db, COL.postComments), where('post_id', '==', postId), orderBy('created_at_ms', 'asc')),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    logger.info('listClubPostComments: fallback sem orderBy', { postId, err: err?.code });
    const snap = await getDocs(query(collection(db, COL.postComments), where('post_id', '==', postId)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.created_at_ms || 0) - (b.created_at_ms || 0));
  }
}

export async function addClubPostComment(post, text, user, profile) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  if (!post?.allow_comments) throw new Error('Este post não permite comentários.');
  const { text: clean } = normalizeCommentInput({ text });
  const ref = doc(collection(db, COL.postComments));
  await setDoc(ref, {
    id: ref.id,
    post_id: post.id,
    club_id: post.club_id,
    author_id: user.uid,
    author_name: personName(user, profile, 'Membro'),
    author_photo: profile?.photo_url || user.photoURL || '',
    text: clean,
    created_at_ms: Date.now(),
    created_at: serverTimestamp(),
  });
  await updateDoc(doc(db, COL.posts, post.id), { comments_count: increment(1) });
  return ref.id;
}

export async function deleteClubPostComment(postId, commentId, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  // Apaga o comentário e decrementa o contador do post.
  const postRef = doc(db, COL.posts, postId);
  const cmtRef = doc(db, COL.postComments, commentId);
  await runTransaction(db, async (tx) => {
    const cmt = await tx.get(cmtRef);
    if (!cmt.exists()) return;
    tx.delete(cmtRef);
    tx.update(postRef, { comments_count: increment(-1) });
  });
}
