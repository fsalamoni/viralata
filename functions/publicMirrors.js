/**
 * @fileoverview Espelho público das feiras (TASK-939), lido sem conta em
 * /vitrines/:id e /eventos:
 *   clubs/{clubId}/exhibitions/{id}  →  exhibitions_public/{id}
 *
 * Segurança: só o Admin SDK escreve (firestore.rules: read true / write false).
 * Campos projetados pela allowlist em publicMirrorsCore.js (zero PII).
 *
 * Backfill one-shot: scripts/backfill-public-mirrors.mjs
 */

'use strict';

const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { getFirestore } = require('firebase-admin/firestore');
const { initializeApp, getApps } = require('firebase-admin/app');
const { logger } = require('firebase-functions');
const { buildExhibitionPublicDoc } = require('./publicMirrorsCore');

const DATABASE_ID = 'viralata';
const REGION = 'southamerica-east1';

if (!global.__viralataInitialized && getApps().length === 0) {
  initializeApp();
  global.__viralataInitialized = true;
}
const db = getFirestore(DATABASE_ID);

async function readDoc(path) {
  const snap = await db.doc(path).get();
  return snap.exists ? snap.data() : null;
}

async function upsertOrDelete(path, doc) {
  if (doc) {
    await db.doc(path).set(doc, { merge: false });
    logger.info(`${path} mirrored`);
  } else {
    await db.doc(path).delete().catch(() => {});
    logger.info(`${path} removed`);
  }
}

exports.onExhibitionWriteMirror = onDocumentWritten(
  { document: 'clubs/{clubId}/exhibitions/{exhibitionId}', database: DATABASE_ID, region: REGION },
  async (event) => {
    const { clubId, exhibitionId } = event.params;
    const exhibition = event.data?.after.data() ?? null;
    try {
      const club = exhibition ? await readDoc(`clubs/${clubId}`) : null;
      const doc = buildExhibitionPublicDoc({ id: exhibitionId, clubId, exhibition, club });
      await upsertOrDelete(`exhibitions_public/${exhibitionId}`, doc);
    } catch (err) {
      logger.error('onExhibitionWriteMirror error:', err);
    }
  },
);
