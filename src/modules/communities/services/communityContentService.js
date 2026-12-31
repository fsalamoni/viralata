/** O que as pessoas escrevem na comunidade: mural (com comentários) e conversas. */
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, limit, orderBy, query,
  runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { authorFields } from '@/core/utils/person';
import {
  commentInputSchema, parseOrThrow, postInputSchema, threadInputSchema, threadMessageInputSchema,
} from '@/modules/communities/domain/schemas';

const POSTS = 'community_posts';
const LIKES = 'community_post_likes';
const COMMENTS = 'community_post_comments';
const THREADS = 'community_forum_threads';
const MESSAGES = 'community_forum_messages';

const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const list = async (...constraints) => rows(await getDocs(query(...constraints)));

/** Apaga em lotes pequenos: cada exclusão faz as regras consultarem outros documentos. */
async function eraseAll(refs) {
  for (let i = 0; i < refs.length; i += 100) {
    const batch = writeBatch(db);
    refs.slice(i, i + 100).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

const refsOf = async (col, field, value) => (await getDocs(query(collection(db, col), where(field, '==', value)))).docs.map((d) => d.ref);

/** Grava `child` e muda o contador de `parent` no mesmo lote. */
async function addTo(parent, counter, col, child, touch = {}) {
  const ref = doc(collection(db, col));
  const batch = writeBatch(db);
  batch.set(ref, { ...child, created_at: serverTimestamp() });
  batch.update(parent, { [counter]: increment(1), ...touch });
  await batch.commit();
  return ref.id;
}

async function removeFrom(parent, counter, ref) {
  const batch = writeBatch(db);
  batch.delete(ref);
  batch.update(parent, { [counter]: increment(-1) });
  await batch.commit();
}

/* ── Mural ─────────────────────────────────────────────────────────────── */

// ponytail: as 100 mais novas (aqui e nas conversas). Paginar quando uma comunidade passar disso.
export const listCommunityPosts = (communityId) => list(
  collection(db, POSTS), where('community_id', '==', communityId), orderBy('created_at', 'desc'), limit(100),
);

/** As mais novas de todas as comunidades, para o mural aberto. */
export const listLatestCommunityPosts = (max = 50) => list(collection(db, POSTS), orderBy('created_at', 'desc'), limit(max));

/** `{ id?, text, attachments }`: com id, altera o texto e as fotos; sem id, publica. */
export async function savePost(communityId, { id, ...data }, user, profile) {
  const fields = parseOrThrow(postInputSchema, data);
  if (id) {
    await updateDoc(doc(db, POSTS, id), { ...fields, edited: true, updated_at: serverTimestamp() });
    return id;
  }
  const ref = await addDoc(collection(db, POSTS), {
    community_id: communityId,
    ...fields,
    ...authorFields(user, profile),
    likes_count: 0,
    comments_count: 0,
    created_at: serverTimestamp(),
  });
  await createAuditLog({ action: 'community_post_created', actor: user, details: { community_id: communityId, post_id: ref.id } });
  return ref.id;
}

/** Os comentários vão antes: sem a publicação, ninguém mais conseguiria apagá-los. */
export async function deletePost(postId, user) {
  await eraseAll(await refsOf(COMMENTS, 'post_id', postId));
  await deleteDoc(doc(db, POSTS, postId));
  await createAuditLog({ action: 'community_post_deleted', actor: user, details: { post_id: postId } });
}

export async function togglePostLike(postId, userId) {
  const likeRef = doc(db, LIKES, `${postId}_${userId}`);
  const postRef = doc(db, POSTS, postId);
  await runTransaction(db, async (tx) => {
    const liked = (await tx.get(likeRef)).exists();
    if (liked) tx.delete(likeRef);
    else tx.set(likeRef, { post_id: postId, user_id: userId, created_at: serverTimestamp() });
    tx.update(postRef, { likes_count: increment(liked ? -1 : 1) });
  });
}

/** Publicações que a pessoa curtiu, em qualquer comunidade. */
export async function listMyLikedPostIds(userId) {
  return (await list(collection(db, LIKES), where('user_id', '==', userId))).map((like) => like.post_id);
}

export const listPostComments = (postId) => list(
  collection(db, COMMENTS), where('post_id', '==', postId), orderBy('created_at', 'asc'),
);

export function addPostComment(postId, text, user, profile) {
  const fields = parseOrThrow(commentInputSchema, { text });
  return addTo(doc(db, POSTS, postId), 'comments_count', COMMENTS, { post_id: postId, ...fields, ...authorFields(user, profile) });
}

export const deletePostComment = (postId, commentId) => removeFrom(doc(db, POSTS, postId), 'comments_count', doc(db, COMMENTS, commentId));

/* ── Conversas ─────────────────────────────────────────────────────────── */

export const listThreads = (communityId) => list(
  collection(db, THREADS), where('community_id', '==', communityId), orderBy('updated_at', 'desc'), limit(100),
);

export async function getThread(threadId) {
  const snap = await getDoc(doc(db, THREADS, threadId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** `{ title, text, attachments, poll }`: `poll` é `{ options }` ou nulo. */
export async function createThread(communityId, data, user, profile) {
  const fields = parseOrThrow(threadInputSchema, data);
  const ref = await addDoc(collection(db, THREADS), {
    community_id: communityId,
    ...fields,
    ...authorFields(user, profile),
    messages_count: 0,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  return ref.id;
}

export async function deleteThread(threadId) {
  await eraseAll(await refsOf(MESSAGES, 'thread_id', threadId));
  await deleteDoc(doc(db, THREADS, threadId));
}

export const listReplies = (threadId) => list(
  collection(db, MESSAGES), where('thread_id', '==', threadId), orderBy('created_at', 'asc'),
);

/** A resposta leva a conversa para o topo da lista. */
export function addReply(threadId, data, user, profile) {
  const fields = parseOrThrow(threadMessageInputSchema, data);
  return addTo(
    doc(db, THREADS, threadId), 'messages_count', MESSAGES,
    { thread_id: threadId, ...fields, ...authorFields(user, profile) }, { updated_at: serverTimestamp() },
  );
}

export const deleteReply = (threadId, replyId) => removeFrom(doc(db, THREADS, threadId), 'messages_count', doc(db, MESSAGES, replyId));

/** Votos da enquete: `[{ id: uid, option }]`. */
export const listPollVotes = (threadId) => list(collection(db, THREADS, threadId, 'poll_votes'));

export const votePoll = (threadId, option, userId) => setDoc(
  doc(db, THREADS, threadId, 'poll_votes', userId), { option, updated_at: serverTimestamp() },
);

/* ── Tudo da comunidade ────────────────────────────────────────────────── */

/** Antes de excluir a comunidade: mural, conversas, eventos e participantes. */
export async function deleteCommunityContent(communityId) {
  for (const [col, childCol, field] of [[POSTS, COMMENTS, 'post_id'], [THREADS, MESSAGES, 'thread_id']]) {
    const parents = await refsOf(col, 'community_id', communityId);
    for (const ref of parents) await eraseAll(await refsOf(childCol, field, ref.id));
    await eraseAll(parents);
  }
  await eraseAll(await refsOf('community_events', 'community_id', communityId));
  await eraseAll(await refsOf('community_members', 'community_id', communityId));
}
