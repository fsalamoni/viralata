/**
 * CNPJ, inclusive o alfanumérico (Receita, 2026): 12 posições de letras ou
 * números + 2 dígitos verificadores. Letra vale o código ASCII menos 48.
 * Portado de fsalamoni/caocipp (cpfCnpjValido).
 */
export const cleanCnpj = (v) => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 14);

const digit = (s, weights) => {
  const r = weights.reduce((sum, w, i) => sum + (s.charCodeAt(i) - 48) * w, 0) % 11;
  return r < 2 ? 0 : 11 - r;
};

export function isValidCnpj(value) {
  const c = String(value || '').toUpperCase().replace(/[\s./-]/g, '');
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
  const weights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return digit(c, weights.slice(1)) === Number(c[12]) && digit(c, weights) === Number(c[13]);
}

/** Máscara progressiva 00.000.000/0000-00. */
export function formatCnpj(value) {
  const c = cleanCnpj(value);
  return [c.slice(0, 2), c.slice(2, 5), c.slice(5, 8)].filter(Boolean).join('.')
    + (c.length > 8 ? `/${c.slice(8, 12)}` : '')
    + (c.length > 12 ? `-${c.slice(12)}` : '');
}
