/**
 * Cores do abrigo (`clubs.theme`), em `H S% L%`, sem `hsl()`: ex. `"17 72% 40%"`.
 * Valem só nas páginas do abrigo e só no tema claro (`.club-theme` em `index.css`);
 * a capa vale nos dois temas. Campo ausente ou inválido usa a cor da plataforma.
 */
export const CLUB_THEME_FIELDS = Object.freeze([
  { key: 'primary', label: 'Cor principal', hint: 'Botões e links.', defaultHsl: '17 72% 40%', section: 'principal' },
  { key: 'highlight', label: 'Cor de destaque', hint: 'Selos e avisos.', defaultHsl: '40 88% 54%', section: 'principal' },
  { key: 'accent', label: 'Cor de apoio', hint: 'Etiquetas e detalhes.', defaultHsl: '86 30% 32%', section: 'principal' },
  { key: 'background', label: 'Fundo da página', hint: 'Atrás de tudo. Use tons claros.', defaultHsl: '38 45% 97%', section: 'superfície' },
  { key: 'card', label: 'Fundo das caixas', hint: 'Onde ficam os textos. Use tons claros.', defaultHsl: '30 45% 99%', section: 'superfície' },
  { key: 'cover_from', label: 'Capa, cor da esquerda', hint: 'Onde o degradê começa.', defaultHsl: '20 90% 50%', section: 'card' },
  { key: 'cover_to', label: 'Capa, cor da direita', hint: 'Onde o degradê termina.', defaultHsl: '350 80% 55%', section: 'card' },
  { key: 'cover_name', label: 'Nome do abrigo', hint: 'Sobre a capa, no computador.', defaultHsl: '0 0% 100%', section: 'card' },
]);

export const CLUB_THEME_SECTIONS = Object.freeze([
  { key: 'principal', title: 'Cores principais' },
  { key: 'superfície', title: 'Fundos' },
  { key: 'card', title: 'Capa do abrigo' },
]);

export const DEFAULT_CLUB_THEME = Object.freeze(
  Object.fromEntries(CLUB_THEME_FIELDS.map((f) => [f.key, f.defaultHsl])),
);

/** Texto do tema claro (`:root` em `index.css`) que precisa ser lido sobre as cores do abrigo. */
const INK = '20 25% 13%';
const MUTED_INK = '20 12% 37%';
const ON_PRIMARY = '40 45% 98%';
const ON_ACCENT = '40 30% 96%';
const ON_HIGHLIGHT = '30 60% 18%';
const DESTRUCTIVE = '9 62% 46%';

const parts = (hsl) => String(hsl).match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];

function luminance([h, s, l]) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n) => {
    const k = (n + h / 30) % 12;
    const v = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

/** Contraste WCAG entre duas cores `H S% L%` (1 a 21). */
export function contrast(a, b) {
  const [hi, lo] = [luminance(parts(a)), luminance(parts(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Clareia (`step` 1) ou escurece (`step` -1) a cor até ela ter contraste de leitura com todas as outras. */
function readable(hsl, others, step, min = 4.6) {
  const [h, s, l] = parts(hsl);
  let color = hsl;
  for (let light = l; light >= 0 && light <= 100; light += step) {
    if (light !== l) color = `${h} ${s}% ${light}%`;
    if (others.every((o) => contrast(color, o) >= min)) break;
  }
  return color;
}

/** Aceita só números, `%` e separadores, com matiz, saturação e luz. O resto vira `fallback`. */
export function sanitizeHslString(raw, fallback) {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 64);
  if (!/^[\d\s.%,-]+$/.test(trimmed) || parts(trimmed).length < 3) return fallback;
  return trimmed;
}

/** Só os campos conhecidos, com a cor da plataforma no lugar do que falta ou é inválido. */
export function normalizeClubThemeInput(input) {
  return Object.fromEntries(CLUB_THEME_FIELDS.map((f) => [f.key, sanitizeHslString(input?.[f.key], f.defaultHsl)]));
}

export const effectiveClubTheme = (club) => normalizeClubThemeInput(club?.theme);

/**
 * `style` do elemento com a classe `club-theme`. O tom é ajustado quando a cor escolhida
 * deixaria o texto ilegível: amarelo claro em botão de letra branca, por exemplo.
 */
export function buildClubThemeStyle(theme) {
  const t = normalizeClubThemeInput(theme);
  // 5,2 deixa sobra para o texto sobre um fundo tingido (`bg-primary/10`).
  const background = readable(t.background, [INK, MUTED_INK], 1, 5.2);
  const card = readable(t.card, [INK, MUTED_INK], 1, 5.2);
  return {
    '--club-background': background,
    '--club-card': card,
    '--club-primary': readable(t.primary, [ON_PRIMARY, background, card], -1, 5.2),
    '--club-destructive': readable(DESTRUCTIVE, [background, card], -1, 5.2),
    '--club-accent': readable(t.accent, [ON_ACCENT, background, card], -1),
    '--club-highlight': readable(t.highlight, [ON_HIGHLIGHT], 1),
    '--cover-from': t.cover_from,
    '--cover-to': t.cover_to,
    '--cover-name': t.cover_name,
    '--cover-gradient': `linear-gradient(135deg, hsl(${t.cover_from}) 0%, hsl(${t.cover_to}) 100%)`,
  };
}
