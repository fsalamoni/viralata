import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast } from '@/core/lib/color';
import {
  COLOR_FIELDS, EMPTY_APPEARANCE, THEME, appearanceCss, describeChanges, normalizeAppearance, panelTones, themeTones,
} from './appearance';
import { SITE_TEXTS, SITE_TEXT_DEFAULT } from './siteTexts';

const css = readFileSync('src/index.css', 'utf8');
const TEXT = { light: ['20 25% 13%', '20 12% 37%'], dark: ['40 30% 96%', '30 14% 72%'] };
const ON = { light: { primary: '40 45% 98%', accent: '40 30% 96%', highlight: '30 60% 18%' }, dark: { primary: '20 28% 12%', accent: '84 40% 10%', highlight: '30 40% 16%' } };

describe('aparência', () => {
  it('sem nada mudado, não gera CSS e as cores são as de index.css', () => {
    expect(normalizeAppearance(undefined)).toEqual(EMPTY_APPEARANCE);
    expect(appearanceCss(EMPTY_APPEARANCE)).toBe('');
    const blocks = { light: css.slice(css.indexOf(':root'), css.indexOf('.dark {')), dark: css.slice(css.indexOf('.dark {')) };
    for (const mode of ['light', 'dark']) {
      for (const { key } of COLOR_FIELDS) {
        expect(blocks[mode]).toContain(`--${key}: ${THEME[mode][key]};`);
        expect(themeTones(EMPTY_APPEARANCE, mode)[key]).toBe(THEME[mode][key]);
      }
    }
    panelTones().forEach((tone) => expect(css).toContain(tone));
  });

  it('descarta o que é desconhecido ou perigoso', () => {
    const clean = normalizeAppearance({
      colors: { light: { primary: '1 1% 1%}body{display:none', card: '200 50% 95%', other: '1 1% 1%' }, panel: 'red' },
      images: { logo: 'javascript:alert(1)', home: 'https://x.y/a.png' },
      home: { order: ['steps', 'nope', 'steps'], hidden: ['pets', 'nope'] },
      round: '99', font: 'comic', extra: 1,
      texts: { 'pets.titulo': ` ${'a'.repeat(500)}`, 'home.titulo': '   ', nope: 'x' },
    });
    expect(clean).toEqual({
      colors: { light: { card: '200 50% 95%' }, dark: {} },
      images: { home: 'https://x.y/a.png' },
      home: { order: ['steps', 'pets', 'entries', 'fairs'], hidden: ['pets'] },
      texts: { 'pets.titulo': 'a'.repeat(60) },
    });
  });

  it('qualquer cor escolhida continua legível nos dois temas', () => {
    const picks = [0, 60, 120, 200, 300].flatMap((h) => [5, 50, 95].map((l) => `${h} 90% ${l}%`));
    for (const pick of picks) {
      const all = Object.fromEntries(COLOR_FIELDS.map(({ key }) => [key, pick]));
      for (const colors of [{ light: all, dark: all }, { light: { primary: pick, accent: pick, highlight: pick }, dark: {} }]) {
        const appearance = normalizeAppearance({ colors });
        for (const mode of ['light', 'dark']) {
          const t = themeTones(appearance, mode);
          for (const ground of [t.background, t.card]) {
            for (const text of [...TEXT[mode], t.primary, t.accent, t.success, t.destructive]) {
              expect(contrast(text, ground), `${mode} ${pick} ${text} em ${ground}`).toBeGreaterThanOrEqual(4.5);
            }
          }
          for (const key of ['primary', 'accent', 'highlight']) expect(contrast(t[key], ON[mode][key]), `${mode} ${key} ${pick}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      panelTones(pick).forEach((tone) => expect(contrast(tone, '0 0% 100%')).toBeGreaterThanOrEqual(4.5));
    }
  });

  it('o escuro aproveita a cor do claro, e só o que mudou entra no CSS', () => {
    const blue = normalizeAppearance({ colors: { light: { primary: '210 80% 40%' } }, round: '0.3', font: 'serif' });
    const out = appearanceCss(blue);
    expect(out).toMatch(/html:root\{[^}]*--primary:210 80% 40%[^}]*--round:0\.3\}/);
    expect(out).toMatch(/html\.dark:root\{[^}]*--primary:210 80%/);
    expect(out).toContain('Georgia');
    expect(out).not.toContain('--border');
  });

  it('conta em palavras o que mudou', () => {
    const next = normalizeAppearance({ colors: { light: { primary: '210 80% 40%' }, panel: '210 60% 30%' }, home: { hidden: ['pets'] }, texts: { 'pets.titulo': 'Oi' } });
    expect(describeChanges(EMPTY_APPEARANCE, next)).toBe('2 cores, página inicial, 1 texto');
    expect(describeChanges(next, next)).toBe('');
  });

  it('todo texto tem chave única, padrão que cabe no limite, e é usado em alguma tela', () => {
    const items = SITE_TEXTS.flatMap(([, , list]) => list);
    expect(new Set(items.map(([key]) => key)).size).toBe(items.length);
    for (const [key, , text, max] of items) expect(text.length, key).toBeLessThanOrEqual(max);
    const used = Object.values(import.meta.glob(['/src/pages/**/*.jsx', '/src/components/**/*.jsx', '/src/modules/**/pages/*.jsx'], { query: '?raw', import: 'default', eager: true })).join('\n');
    for (const key of Object.keys(SITE_TEXT_DEFAULT)) if (!/^(aviso\.|home\.passo|funcao\.)/.test(key)) expect(used, key).toContain(`t('${key}'`);
  });
});
