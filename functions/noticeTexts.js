/**
 * Textos dos avisos que saem do servidor. Os originais ficam em noticeTexts.json,
 * o mesmo arquivo que o site usa; a administração troca em Aparência e textos
 * (`platform_settings/global.appearance.texts`, flag `admin_appearance_v1`).
 */
'use strict';

const groups = require('./noticeTexts.json');

const DEFAULTS = Object.fromEntries(groups.flatMap(([, items]) => items.map(([key, , title, message]) => [key, [title, message]])));

/** Textos publicados. Falha ou recurso desligado: `{}`, e valem os originais. */
async function publishedTexts(db) {
  try {
    const snap = await db.collection('platform_settings').doc('global').get();
    const data = (snap.exists && snap.data()) || {};
    return (data.feature_flags?.admin_appearance_v1 === true && data.appearance?.texts) || {};
  } catch {
    return {};
  }
}

/** Título e texto do aviso, com as palavras entre chaves trocadas pelos valores. */
function notice(texts, key, values = {}) {
  const [title, message] = ['titulo', 'texto'].map((part, i) => {
    const own = texts[`aviso.${key}.${part}`];
    const text = typeof own === 'string' && own.trim() ? own : DEFAULTS[key][i];
    return text.replace(/\{(\w+)\}/g, (_, field) => values[field] ?? '');
  });
  return { title: title.slice(0, 140), message: message.slice(0, 300) };
}

module.exports = { publishedTexts, notice };
