/** Texto em planilha: aspas dobradas e nada de fórmula (=, +, -, @) executável. */
export function csvCell(value) {
  if (typeof value === 'number') return `"${String(value).replace('.', ',')}"`;
  const s = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
}

/** Baixa uma planilha que o Excel em português abre certo: `;` entre as colunas e acentos preservados. */
export function downloadCsv(filename, rows) {
  const text = rows.map((row) => row.map(csvCell).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}
