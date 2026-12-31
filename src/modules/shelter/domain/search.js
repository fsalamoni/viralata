/**
 * @fileoverview Texto de busca: comparação sem acento e sem maiúsculas.
 */

/**
 * Tabela de normalização (lowercase + remoção de acentos). Cobre
 * letras latinas (com e sem acento) e cedilha. Caso especial:
 * "ç"/"Ç" → "c"/"c".
 */
const NORMALIZE_LOOKUP = {
  'á': 'a', 'à': 'a', 'ã': 'a', 'â': 'a', 'ä': 'a',
  'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e',
  'í': 'i', 'ì': 'i', 'î': 'i', 'ï': 'i',
  'ó': 'o', 'ò': 'o', 'õ': 'o', 'ô': 'o', 'ö': 'o',
  'ú': 'u', 'ù': 'u', 'û': 'u', 'ü': 'u',
  'ý': 'y', 'ÿ': 'y',
  'ñ': 'n',
  'ç': 'c',
  'Á': 'a', 'À': 'a', 'Ã': 'a', 'Â': 'a', 'Ä': 'a',
  'É': 'e', 'È': 'e', 'Ê': 'e', 'Ë': 'e',
  'Í': 'i', 'Ì': 'i', 'Î': 'i', 'Ï': 'i',
  'Ó': 'o', 'Ò': 'o', 'Õ': 'o', 'Ô': 'o', 'Ö': 'o',
  'Ú': 'u', 'Ù': 'u', 'Û': 'u', 'Ü': 'u',
  'Ý': 'y',
  'Ñ': 'n',
  'Ç': 'c',
};

/**
 * Normaliza texto: lowercase + remoção de acentos. Não remove
 * pontuação/espaços — isso é tarefa de `tokenize`.
 *
 * @param {string} text
 * @returns {string}
 */
export function normalizeText(text) {
  if (text == null) return '';
  if (typeof text !== 'string') return String(text);
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const mapped = NORMALIZE_LOOKUP[ch];
    out += mapped != null ? mapped : ch;
  }
  return out.toLowerCase();
}

/**
 * Tokeniza texto normalizado. Split em não-alphanumeric. Remove
 * tokens vazios e descarta tokens de 1 char (a menos que sejam
 * dígitos). Útil para `rankResults` (token match).
 *
 * @param {string} text
 * @returns {string[]}
 */
export function tokenize(text) {
  if (!text) return [];
  const normalized = normalizeText(text);
  return normalized
    .split(/[^a-z0-9]+/g)
    .filter((t) => t && (t.length > 1 || /^\d+$/.test(t)));
}

/**
 * TASK-075: gera o array `search_keywords` gravado no doc (pets e,
 * futuramente, outras entities). Tokens normalizados (sem acento,
 * lowercase) + prefixos de 3..N chars do nome, permitindo
 * `array-contains` no Firestore para busca por prefixo server-side.
 * Bounded a 100 keywords para não estourar o limite de índice.
 *
 * @param {object} fields - mapa campo→valor (ex.: {name, breed, description})
 * @returns {string[]} keywords únicos, ordenados
 */
export function buildSearchKeywords(fields = {}) {
  const keywords = new Set();
  const values = Object.values(fields).filter((v) => typeof v === 'string' && v);
  for (const value of values) {
    for (const token of tokenize(value)) {
      if (token.length < 2) continue;
      keywords.add(token);
      // Prefixos do token (3..len-1) — busca incremental
      for (let i = 3; i < token.length && keywords.size < 100; i += 1) {
        keywords.add(token.slice(0, i));
      }
      if (keywords.size >= 100) break;
    }
    if (keywords.size >= 100) break;
  }
  return Array.from(keywords).sort();
}

/**
 * Itens cujo texto contém todas as palavras digitadas, em qualquer ordem.
 *
 * @template T
 * @param {T[]} items
 * @param {string} query
 * @param {(item: T) => string} toText
 * @returns {T[]}
 */
export function filterByText(items, query, toText) {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((item) => {
    const text = normalizeText(toText(item));
    return words.every((word) => text.includes(word));
  });
}
