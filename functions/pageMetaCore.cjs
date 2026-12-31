/**
 * Título, descrição e foto de cada pet e abrigo para o Google e para a prévia
 * de link do WhatsApp, que não executam o app. Devolve o mesmo index.html do
 * site com as etiquetas trocadas, e o mapa do site com pets e abrigos.
 *
 * Só usa dados públicos (o que a página mostra sem login). Se algo falhar, a
 * página abre com as etiquetas padrão.
 */
'use strict';

const { SITE_URL } = require('./sendPushNotificationCore.cjs');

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

const PAGES = {
  pet: ['pets', petMeta],
  organizacoes: ['clubs', clubMeta],
};

/** Etiquetas da página, ou null para manter as padrão. */
async function metaForPath(db, path) {
  const [, page, id] = /^\/([a-z]+)\/([A-Za-z0-9_-]{1,128})\/?$/.exec(path) || [];
  if (!Object.hasOwn(PAGES, page || '')) return null;
  const [collection, build] = PAGES[page];
  const snap = await db.collection(collection).doc(id).get();
  return snap.exists ? build(id, snap.data()) : null;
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
