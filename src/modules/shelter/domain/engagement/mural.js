/**
 * Mural do abrigo (`club_posts`), sem Firestore: situação, data, ordem e filtro
 * das publicações. Publicação sem `status` é antiga e conta como publicada.
 */
import { normalizePostInput } from '@/modules/organizations/domain/validators';
import { normalizeText } from '@/modules/shelter/domain/search';

export const POST_STATUS = Object.freeze({
  DRAFT: 'draft', // rascunho: não aparece na página do abrigo
  SCHEDULED: 'scheduled', // passa a aparecer sozinha quando `scheduled_for` chega
  PUBLISHED: 'published',
  ARCHIVED: 'archived', // saiu da página, continua guardada no painel
});

const createdMs = (post) => Number(post?.created_at_ms) || 0;

/** Situação da publicação em `now`: a agendada vira publicada na hora marcada. */
export function derivePostStatus(post, now = Date.now()) {
  const status = post?.status || POST_STATUS.PUBLISHED;
  if (status !== POST_STATUS.SCHEDULED) return status;
  const at = Number(post.scheduled_for) || 0;
  return at && at <= now ? POST_STATUS.PUBLISHED : POST_STATUS.SCHEDULED;
}

/** Dia em que a publicação foi (ou vai) ao ar, e não o dia em que foi escrita. */
export function postDateMs(post) {
  const at = post?.status === POST_STATUS.SCHEDULED ? post.scheduled_for : post?.published_at_ms;
  return Number(at) || createdMs(post);
}

/** Campos ao mudar de situação. Quem já esteve no ar mantém a data; rascunho e agendada ganham a de agora. */
export function statusFields(post, status, now = Date.now()) {
  const was = derivePostStatus(post, now);
  const wasPublic = was === POST_STATUS.PUBLISHED || was === POST_STATUS.ARCHIVED;
  return { status, scheduled_for: null, published_at_ms: wasPublic ? postDateMs(post) : now };
}

/** Prepara o que veio do formulário. Data à frente agenda; sem data, publica. */
export function normalizeMuralPostInput(input = {}, now = Date.now()) {
  const at = Number(input.scheduled_for) || null;
  const known = Object.values(POST_STATUS).includes(input.status) ? input.status : POST_STATUS.PUBLISHED;
  let status = known;
  if (known === POST_STATUS.PUBLISHED || known === POST_STATUS.SCHEDULED) {
    status = at > now ? POST_STATUS.SCHEDULED : POST_STATUS.PUBLISHED;
  }
  const keepsDate = status === POST_STATUS.SCHEDULED || status === POST_STATUS.DRAFT;
  return { ...normalizePostInput(input), status, scheduled_for: keepsDate ? at : null };
}

/** Fixadas primeiro (a última fixada no topo), depois as mais novas. */
export function sortMuralPosts(posts) {
  return [...(posts || [])].sort((a, b) => (b.pinned === true) - (a.pinned === true)
    || (a.pinned ? (Number(b.pinned_at) || postDateMs(b)) - (Number(a.pinned_at) || postDateMs(a)) : 0)
    || postDateMs(b) - postDateMs(a));
}

/** Lista do painel: `status` da situação atual ou 'all', e busca sem acento. */
export function filterMuralPosts(posts, { status = 'all', search = '' } = {}, now = Date.now()) {
  const term = normalizeText(search);
  return (posts || []).filter((post) => (status === 'all' || derivePostStatus(post, now) === status)
    && (!term || normalizeText([post.title, post.content, ...(post.tags || [])].filter(Boolean).join(' ')).includes(term)));
}

/** O que a página do abrigo mostra. */
export const publicMuralPosts = (posts, now = Date.now()) => sortMuralPosts(
  filterMuralPosts(posts, { status: POST_STATUS.PUBLISHED }, now),
);

/** Comentários que a equipe ocultou: só quem cuida do mural continua vendo. */
export const hiddenCommentIds = (post) => post?.moderation?.hidden_comment_ids || [];
