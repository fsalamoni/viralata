/**
 * Título, descrição e foto das páginas públicas (pet, abrigo, produto, doação,
 * documento, feira, comunidade e evento) para o Google e para a prévia de link
 * do WhatsApp, que não executam o app. Devolve o mesmo index.html do
 * site com as etiquetas trocadas, e o mapa do site com pets e abrigos.
 *
 * Só usa dados públicos (o que a página mostra sem login). Se algo falhar, a
 * página abre com as etiquetas padrão.
 */
'use strict';

const { SITE_URL } = require('./sendPushNotificationCore.cjs');
const { parseAt } = require('./dailyReminders');

const SPECIES = { dog: 'Cachorro', cat: 'Gato', rabbit: 'Coelho', bird: 'Pássaro' };
const SITEMAP_LIMIT = 5000;

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (text, max = 160) => {
  const line = String(text || '').replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
};
const httpsUrl = (value) => (typeof value === 'string' && /^https:\/\//.test(value) ? value : null);
/** Mesma regra de `isClubPubliclyVisible` no app. */
const isPublicClub = (club) => !['review', 'suspended'].includes(club.directory_status);

function petMeta(id, pet) {
  const name = pet.name || pet.title || 'Pet';
  const place = pet.city ? ` em ${pet.city}` : '';
  const available = !pet.status || pet.status === 'available';
  const first = Array.isArray(pet.photos) ? pet.photos[0] : null;
  return {
    title: `${name}${available ? ` para adoção${place}` : ''} · Viralata`,
    description: short(`${SPECIES[pet.species] || 'Pet'}${available ? ' para adoção' : ''}${place}. ${pet.description || 'Conheça no Viralata.'}`),
    image: httpsUrl(first?.url || first || pet.photo_url),
    path: `/pet/${id}`,
    index: available,
  };
}

function clubMeta(id, club) {
  if (!isPublicClub(club)) return null;
  const name = club.name || 'Abrigo';
  return {
    title: `${name} · Viralata`,
    description: short(club.description || `Conheça ${name} e os animais para adoção.`),
    image: httpsUrl(club.logo_url),
    path: `/organizacoes/${id}`,
    index: true,
  };
}

/** "sáb., 10/01, 09:00", no horário de Brasília. */
function whenText(value) {
  const at = parseAt(value);
  return at ? at.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  }) : '';
}
const joined = (...parts) => parts.filter(Boolean).join(', ');

function fairMeta(id, fair) {
  const by = fair.shelter_name ? ` Organizada por ${fair.shelter_name}.` : '';
  return {
    title: `${fair.title || 'Feira de adoção'} · Viralata`,
    description: short(`Feira de adoção: ${joined(whenText(fair.datetime_start), fair.location)}.${by}`),
    image: httpsUrl(fair.cover_url) || httpsUrl(fair.shelter_logo_url),
    path: `/vitrines/${id}`,
    index: fair.status !== 'completed',
  };
}

/** Mesma regra de `isCommunityPubliclyVisible` no app. */
const isPublicCommunity = (community) => Boolean(community) && community.visibility !== 'hidden';

function communityMeta(id, community) {
  if (!isPublicCommunity(community)) return null;
  const name = community.name || 'Comunidade';
  return {
    title: `${name} · Viralata`,
    description: short(community.description || `Comunidade ${name} na Viralata.`),
    image: httpsUrl(community.cover_url),
    path: `/comunidade/${id}`,
    index: true,
  };
}

function eventMeta(id, event, communityId, community) {
  if (event.community_id !== communityId || !isPublicCommunity(community)) return null;
  return {
    title: `${event.title || 'Evento'} · Viralata`,
    description: short(`${joined(whenText(event.starts_at), event.location)}. ${event.description || `Evento da comunidade ${community.name || ''}`}`),
    image: httpsUrl(community.cover_url),
    path: `/comunidade/${communityId}/eventos/${id}`,
    index: true,
  };
}

function documentMeta(id, document, clubId, club) {
  if (document.published !== true || !club || !isPublicClub(club)) return null;
  return {
    title: `${document.title} · ${club.name || 'Abrigo'}`,
    description: short(document.body),
    image: httpsUrl(club.logo_url),
    path: `/organizacoes/${clubId}/documentos/${id}`,
    index: true,
  };
}

function productMeta(id, product, clubId, club) {
  if (product.status !== 'active') return null;
  return {
    title: `${product.name} · ${club.name || 'Loja do abrigo'}`,
    description: short(product.description || `À venda na loja de ${club.name || 'um abrigo'}. A compra ajuda os animais.`),
    image: httpsUrl((product.images || []).find((m) => m?.type !== 'video')?.url) || httpsUrl(club.logo_url),
    path: `/organizacoes/${clubId}?tab=store&produto=${id}`,
    index: true,
  };
}

const ID = '([A-Za-z0-9_-]{1,128})';
const isId = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const route = (pattern) => new RegExp(`^${pattern.replaceAll(':id', ID)}/?$`);

async function read(db, collection, id) {
  const snap = await db.collection(collection).doc(id).get();
  return snap.exists ? snap.data() : null;
}
const simple = (collection, build) => async (db, [id]) => {
  const data = await read(db, collection, id);
  return data && build(id, data);
};

async function clubPage(db, [id], query) {
  const club = await read(db, 'clubs', id);
  const meta = club && clubMeta(id, club);
  if (!meta) return null;
  if (query.tab === 'store' && isId(query.produto)) {
    const product = await read(db, `clubs/${id}/store_products`, query.produto);
    return (product && productMeta(query.produto, product, id, club)) || meta;
  }
  if (query.tab === 'donations') {
    return {
      ...meta,
      title: `Ajude ${club.name || 'este abrigo'} · Viralata`,
      description: short(`Veja as campanhas e como doar para ${club.name || 'este abrigo'}.`),
      path: `/organizacoes/${id}?tab=donations`,
    };
  }
  return meta;
}

/** Página com dono: lê o item e quem o publica. */
const owned = (itemCollection, ownerCollection, build) => async (db, [ownerId, id]) => {
  const [item, owner] = await Promise.all([read(db, itemCollection(ownerId), id), read(db, ownerCollection, ownerId)]);
  return item && build(id, item, ownerId, owner);
};

const PAGES = [
  [route('/pet/:id'), simple('pets', petMeta)],
  [route('/organizacoes/:id'), clubPage],
  [route('/organizacoes/:id/documentos/:id'), owned((clubId) => `clubs/${clubId}/documents`, 'clubs', documentMeta)],
  [route('/vitrines/:id'), simple('exhibitions_public', fairMeta)],
  [route('/comunidade/:id'), simple('communities', communityMeta)],
  [route('/comunidade/:id/eventos/:id'), owned(() => 'community_events', 'communities', eventMeta)],
];

/** Etiquetas da página, ou null para manter as padrão. */
async function metaForPath(db, path, query = {}) {
  for (const [pattern, build] of PAGES) {
    const match = pattern.exec(path);
    if (match) return build(db, match.slice(1), query);
  }
  return null;
}

function injectMeta(html, meta) {
  if (!meta) return html;
  const url = `${SITE_URL}${meta.path}`;
  const image = meta.image || `${SITE_URL}/pwa-512.png`;
  const tag = (attr, key, content) => `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`;
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    tag('name', 'description', meta.description),
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    tag('property', 'og:site_name', 'Viralata'),
    tag('property', 'og:locale', 'pt_BR'),
    tag('property', 'og:type', 'website'),
    tag('property', 'og:title', meta.title),
    tag('property', 'og:description', meta.description),
    tag('property', 'og:image', image),
    tag('property', 'og:url', url),
    tag('name', 'twitter:card', meta.image ? 'summary_large_image' : 'summary'),
    ...(meta.index ? [] : [tag('name', 'robots', 'noindex')]),
  ];
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(?:name|property)="(?:description|og:[^"]*|twitter:[^"]*)"[^>]*>/gi, '')
    .replace('</head>', () => `${tags.join('\n')}\n</head>`);
}

async function buildSitemap(db) {
  const [pets, clubs] = await Promise.all([
    db.collection('pets').where('status', '==', 'available').select().limit(SITEMAP_LIMIT).get(),
    db.collection('clubs').select('directory_status').limit(SITEMAP_LIMIT).get(),
  ]);
  const paths = [
    ...pets.docs.map((d) => `/pet/${d.id}`),
    ...clubs.docs.filter((d) => isPublicClub(d.data())).map((d) => `/organizacoes/${d.id}`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${SITE_URL}${escapeHtml(p)}</loc></url>`).join('\n')}
</urlset>
`;
}

/** Endereço do próprio site ou de um preview dele; qualquer outro vira produção. */
function siteOf(host) {
  return /^viralata(--[a-z0-9-]+)?\.web\.app$/.test(host || '') ? `https://${host}` : SITE_URL;
}

module.exports = { metaForPath, injectMeta, buildSitemap, siteOf };
