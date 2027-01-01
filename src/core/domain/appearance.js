/**
 * Aparência da plataforma escolhida pela administração (flag `admin_appearance_v1`).
 *
 * Fica em `platform_settings/global.appearance` e guarda só o que foi mudado: o que
 * falta usa o padrão do código. Nada daqui entra na página sem passar por
 * `normalizeAppearance`, e toda cor que atrapalharia a leitura é ajustada.
 */
import { contrast, readable } from '@/core/lib/color';
import { SITE_TEXT_LIMIT } from './siteTexts';

/** Os mesmos valores de `index.css`. O teste confere. */
export const THEME = Object.freeze({
  light: {
    primary: '17 72% 40%', accent: '86 30% 32%', highlight: '40 88% 54%', background: '38 45% 97%', card: '30 45% 99%',
  },
  dark: {
    primary: '16 68% 54%', accent: '84 30% 62%', highlight: '42 88% 55%', background: '20 22% 9%', card: '20 20% 12%',
  },
});
const PANEL = '16 60% 30%';

/** Textos que precisam ser lidos sobre (ou com) as cores escolhidas, e as cores de estado. */
const INK = {
  light: { text: ['20 25% 13%', '20 12% 37%'], primary: '40 45% 98%', accent: '40 30% 96%', highlight: '30 60% 18%', success: '150 42% 28%', destructive: '9 62% 46%' },
  dark: { text: ['40 30% 96%', '30 14% 72%'], primary: '20 28% 12%', accent: '84 40% 10%', highlight: '30 40% 16%', success: '150 38% 60%', destructive: '6 78% 68%' },
};
const WHITE = '0 0% 100%';

export const COLOR_FIELDS = Object.freeze([
  { key: 'primary', label: 'Cor principal', hint: 'Botões, links e ícones.' },
  { key: 'accent', label: 'Cor de apoio', hint: 'Etiquetas e detalhes.' },
  { key: 'highlight', label: 'Cor de destaque', hint: 'Selos e avisos.' },
  { key: 'background', label: 'Fundo da página', hint: 'Atrás de tudo.' },
  { key: 'card', label: 'Fundo das caixas', hint: 'Onde ficam os textos.' },
]);

export const ROUND_OPTIONS = Object.freeze([['0.3', 'Retos'], ['1', 'Padrão'], ['1.4', 'Bem redondos']]);

/** Só fontes que o site já carrega ou que todo aparelho tem. */
export const FONT_OPTIONS = Object.freeze([
  ['sora', 'Sora (padrão)', null],
  ['manrope', 'Manrope, igual aos textos', "'Manrope', ui-sans-serif, system-ui, sans-serif"],
  ['serif', 'Com serifa, estilo jornal', "Georgia, 'Times New Roman', serif"],
]);

/** Seções da página inicial, na ordem padrão. A abertura é sempre a primeira. */
export const HOME_SECTIONS = Object.freeze([
  ['pets', 'Pets esperando por um lar'],
  ['entries', 'O que mais dá para fazer'],
  ['fairs', 'Próximas feiras de adoção'],
  ['steps', 'Como funciona a adoção'],
]);
const HOME_KEYS = HOME_SECTIONS.map(([key]) => key);

export const IMAGE_FIELDS = Object.freeze([
  { key: 'logo', label: 'Logo', hint: 'No alto de todas as páginas, no lugar da patinha. Prefira quadrado.' },
  { key: 'home', label: 'Foto da página inicial', hint: 'Ao lado da frase de abertura. Prefira uma foto deitada.' },
]);

export const EMPTY_APPEARANCE = Object.freeze({ colors: { light: {}, dark: {} }, images: {}, home: { order: HOME_KEYS, hidden: [] }, texts: {} });

const HSL = /^\d{1,3} \d{1,3}% \d{1,3}%$/;
const URL_OK = /^https?:\/\/[^\s"'()<>\\]+$/;
const obj = (v) => (v && typeof v === 'object' ? v : {});
const pick = (source, keys, ok) => Object.fromEntries(keys.filter((k) => typeof obj(source)[k] === 'string' && ok.test(source[k])).map((k) => [k, source[k]]));

/** Só campos conhecidos e válidos. O que sobra é seguro para entrar na página. */
export function normalizeAppearance(raw) {
  const { colors, images, home, texts, round, font } = obj(raw);
  const keys = COLOR_FIELDS.map((f) => f.key);
  const list = (v) => (Array.isArray(v) ? [...new Set(v)].filter((k) => HOME_KEYS.includes(k)) : []);
  const order = list(obj(home).order);
  return {
    colors: {
      light: pick(obj(colors).light, keys, HSL),
      dark: pick(obj(colors).dark, keys, HSL),
      ...pick(colors, ['panel'], HSL),
    },
    ...(ROUND_OPTIONS.some(([v]) => v === round && v !== '1') ? { round } : {}),
    ...(FONT_OPTIONS.some(([v, , css]) => v === font && css) ? { font } : {}),
    images: pick(images, IMAGE_FIELDS.map((f) => f.key), URL_OK),
    home: { order: [...order, ...HOME_KEYS.filter((k) => !order.includes(k))], hidden: list(obj(home).hidden) },
    texts: Object.fromEntries(Object.entries(SITE_TEXT_LIMIT)
      .filter(([k]) => typeof obj(texts)[k] === 'string' && texts[k].trim())
      .map(([k, max]) => [k, texts[k].trim().slice(0, max)])),
  };
}

/**
 * As cores como vão aparecer no tema `mode`: escolhidas, ou o padrão, com o tom
 * ajustado até o texto ter contraste. Sem cor própria no escuro, o escuro parte da
 * cor escolhida para o claro (menos os fundos).
 */
export function themeTones(appearance, mode) {
  const { light, dark } = appearance.colors;
  const own = mode === 'dark' ? dark : light;
  const ink = INK[mode];
  const towardInk = mode === 'dark' ? 1 : -1;
  const from = (key) => own[key] || (mode === 'dark' && light[key]) || THEME[mode][key];
  // 5,2 deixa sobra para o texto sobre um fundo tingido (`bg-primary/10`).
  const surface = (key) => (own[key] ? readable(own[key], ink.text, -towardInk, 5.2) : THEME[mode][key]);
  const background = surface('background');
  const card = surface('card');
  const legible = (hsl, others, min) => (others.every((o) => contrast(hsl, o) >= min) ? hsl : readable(hsl, others, towardInk, min));
  return {
    background,
    card,
    primary: legible(from('primary'), [ink.primary, background, card], 4.6),
    accent: legible(from('accent'), [ink.accent, background, card], 4.6),
    // Destaque é fundo de selo: precisa de contraste com o texto dele, não com a página.
    highlight: readable(from('highlight'), [ink.highlight], 1),
    success: legible(ink.success, [background, card], 4.6),
    destructive: legible(ink.destructive, [background, card], 4.6),
  };
}

const withLight = (hsl, s, l) => `${hsl.split(' ')[0]} ${Math.min(s, parseInt(hsl.split(' ')[1], 10))}% ${l}%`;

/** As três cores da faixa escura, com a letra branca sempre legível. */
export function panelTones(hsl = PANEL) {
  const from = readable(hsl, [WHITE], -1, 7);
  return hsl === PANEL ? [PANEL, '20 35% 18%', '20 25% 11%'] : [from, withLight(from, 35, 18), withLight(from, 25, 11)];
}

const rule = (selector, vars) => (Object.keys(vars).length ? `${selector}{${Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';')}}` : '');

/** CSS que troca as variáveis de `index.css`. Vazio quando nada foi mudado. */
export function appearanceCss(appearance) {
  const modes = ['light', 'dark'].map((mode) => {
    const own = appearance.colors[mode];
    if (!Object.keys(own).length && !(mode === 'dark' && Object.keys(appearance.colors.light).length)) return {};
    const tones = themeTones(appearance, mode);
    const vars = { ...tones, ring: tones.primary, popover: tones.card };
    if (own.background) {
      // Os tons neutros acompanham a cor do fundo, senão sobra creme em volta.
      const neutral = (l) => withLight(tones.background, 20, l);
      Object.assign(vars, mode === 'dark'
        ? { secondary: neutral(18), muted: neutral(19), border: neutral(24), input: neutral(24) }
        : { secondary: neutral(91), muted: neutral(92), border: neutral(88), input: neutral(89) });
    }
    return vars;
  });
  const shared = {};
  if (appearance.colors.panel) ['panel-from', 'panel-mid', 'panel-to'].forEach((k, i) => { shared[k] = panelTones(appearance.colors.panel)[i]; });
  if (appearance.colors.light.highlight) shared['panel-glow'] = appearance.colors.light.highlight;
  if (appearance.round) shared.round = appearance.round;
  const font = FONT_OPTIONS.find(([v]) => v === appearance.font)?.[2];
  return [
    rule('html:root', { ...modes[0], ...shared }),
    rule('html.dark:root', modes[1]),
    font ? `html :is(h1,h2,h3,h4,h5,h6){font-family:${font}}` : '',
  ].join('');
}

/** O que mudou entre duas aparências, em palavras: "2 cores, 1 texto". Vazio quando são iguais. */
export function describeChanges(before, after) {
  const count = (a = {}, b = {}) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).length;
  const say = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : '');
  const colors = count(before.colors.light, after.colors.light) + count(before.colors.dark, after.colors.dark)
    + Number(before.colors.panel !== after.colors.panel);
  const list = [
    say(colors, 'cor', 'cores'),
    say(Number(before.round !== after.round) + Number(before.font !== after.font), 'ajuste de forma', 'ajustes de forma'),
    say(count(before.images, after.images), 'imagem', 'imagens'),
    JSON.stringify(before.home) !== JSON.stringify(after.home) ? 'página inicial' : '',
    say(count(before.texts, after.texts), 'texto', 'textos'),
  ];
  return list.filter(Boolean).join(', ');
}
