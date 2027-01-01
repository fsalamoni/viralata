/** Cores em `H S% L%` (o formato das variáveis de `index.css`): contraste, ajuste de leitura e conversão. */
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
export function readable(hsl, others, step, min = 4.6) {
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

/**
 * Converte um valor HSL em string (`"H S% L%"`) para um hex `#RRGGBB`
 * aceitável pelo `<input type="color">`.
 */
export function hslStringToHex(hsl) {
  if (typeof hsl !== 'string') return '#cccccc';
  const parts = hsl.trim().split(/\s+/).slice(0, 3);
  if (parts.length < 3) return '#cccccc';
  const h = parseFloat(parts[0]);
  let s = parseFloat(parts[1].replace('%', ''));
  let l = parseFloat(parts[2].replace('%', ''));
  if (!Number.isFinite(h) || !Number.isFinite(s) || !Number.isFinite(l)) return '#cccccc';
  s = Math.min(100, Math.max(0, s)) / 100;
  l = Math.min(100, Math.max(0, l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0; let g = 0; let b = 0;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  const toHex = (v) => {
    const i = Math.round((v + m) * 255);
    return Math.max(0, Math.min(255, i)).toString(16).padStart(2, '0');
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Inverso: hex `#RRGGBB` → string HSL `"H S% L%"` (formato aceito pelos vars CSS). */
export function hexToHslString(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: h = ((b - r) / d + 2); break;
      case b: h = ((r - g) / d + 4); break;
      default: break;
    }
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}
