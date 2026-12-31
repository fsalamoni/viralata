/**
 * Chaves do servidor: `platform_config/feature_flags`. Sem o documento ou sem o
 * campo `true`, a rotina fica desligada. São separadas das flags do app
 * (`platform_settings/global`), que estão todas ligadas em produção: tudo o que
 * envia mensagem ou altera dados nasce desligado aqui.
 *
 * Chaves em uso: shelter_fcm_v1 (aviso no celular), email_v1,
 * community_notices_v1, volunteer_snapshot_v1 e reminder_* (dailyReminders.js).
 */
'use strict';

async function getServerFlags(db) {
  const snap = await db.collection('platform_config').doc('feature_flags').get();
  return (snap.exists && snap.data()) || {};
}

module.exports = { getServerFlags };
