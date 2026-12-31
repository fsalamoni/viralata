/** Páginas públicas prontas para o Google e o WhatsApp (pageMetaCore.cjs). */
'use strict';

const { onRequest } = require('firebase-functions/v2/https');
const { logger } = require('firebase-functions');
const { getFirestore } = require('firebase-admin/firestore');
const { metaForPath, injectMeta, buildSitemap, siteOf } = require('./pageMetaCore.cjs');

let lastHtml = null;
async function loadIndex(host, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`${siteOf(host)}/index.html`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`index.html respondeu ${res.status}`);
    lastHtml = await res.text();
  } catch (err) {
    if (!lastHtml) throw err;
    logger.warn('pageMeta: usando o último index.html', { err: String(err) });
  }
  return lastHtml;
}

exports.pageMeta = onRequest(
  { region: 'southamerica-east1', invoker: 'public', maxInstances: 10 },
  async (req, res) => {
    const db = getFirestore('viralata');
    if (req.path === '/sitemap-pets.xml') {
      try {
        const xml = await buildSitemap(db);
        res.set('Cache-Control', 'public, max-age=3600, s-maxage=21600').type('application/xml').send(xml);
      } catch (err) {
        logger.error('pageMeta: mapa do site', { err: String(err) });
        res.status(503).send('');
      }
      return;
    }
    try {
      const [html, meta] = await Promise.all([
        loadIndex(req.get('x-forwarded-host')),
        metaForPath(db, req.path, req.query).catch((err) => {
          logger.error('pageMeta: dados', { err: String(err) });
          return null;
        }),
      ]);
      // O Hosting limpa esta cópia a cada publicação.
      res.set('Cache-Control', 'public, max-age=0, s-maxage=300').type('html').send(injectMeta(html, meta));
    } catch (err) {
      logger.error('pageMeta: index.html', { err: String(err) });
      res.set('Cache-Control', 'no-store').redirect(302, '/');
    }
  },
);
