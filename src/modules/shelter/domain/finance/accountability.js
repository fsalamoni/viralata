/**
 * Prestação de contas completa do abrigo (flag SHELTER_ACCOUNTABILITY_V1):
 * estorno, orçamento anual e relatório anual fechado. Funções puras.
 *
 * Somas em centavos: 0,1 + 0,2 em ponto flutuante não fecha a conta.
 */

export const OPINION = Object.freeze({
  APPROVED: 'approved',
  WITH_NOTES: 'approved_with_notes',
  REJECTED: 'rejected',
});

export const OPINION_LABELS = Object.freeze({
  [OPINION.APPROVED]: 'Contas aprovadas',
  [OPINION.WITH_NOTES]: 'Contas aprovadas com ressalvas',
  [OPINION.REJECTED]: 'Contas rejeitadas',
});

export const ACCOUNTABILITY_LIMITS = Object.freeze({ OPINION_MAX: 2000, NOTES_MAX: 2000 });

const cents = (value) => Math.round(Number(value || 0) * 100);

export const entryYear = (entry) => String(entry?.date || '').slice(0, 4);

export const reversalId = (entryId) => `rev_${entryId}`;

/** Lançamento que anula outro: mesma categoria, valor negativo. O original fica. */
export function buildReversal(entry, { date, reason }) {
  if (entry.reversal_of) throw new Error('Um estorno não pode ser estornado.');
  const note = String(reason || '').trim();
  if (note.length < 3) throw new Error('Informe o motivo do estorno.');
  return {
    type: entry.type,
    category: entry.category,
    value: -Number(entry.value),
    date,
    note: `Estorno: ${note}`.slice(0, 300),
    reversal_of: entry.id,
  };
}

/** Realizado e previsto por categoria, do maior para o menor. */
export function compareBudget(entries, budget = {}) {
  const side = (type) => {
    const map = new Map();
    const row = (label) => {
      if (!map.has(label)) map.set(label, { label, planned: 0, actual: 0 });
      return map.get(label);
    };
    Object.entries(budget?.[type] || {}).forEach(([label, value]) => { row(label).planned = cents(value); });
    entries.filter((e) => e.type === type).forEach((e) => { row(e.category || 'Sem categoria').actual += cents(e.value); });
    return Array.from(map.values())
      .filter((r) => r.planned || r.actual)
      .sort((a, b) => b.actual - a.actual || b.planned - a.planned)
      .map((r) => ({ label: r.label, planned: r.planned / 100, actual: r.actual / 100 }));
  };
  return { revenue: side('revenue'), expense: side('expense') };
}

/** O retrato do ano que fica gravado no fechamento. */
export function buildAnnualReport({ year, entries, budget, receiptIds = new Set(), notes = '' }) {
  const inYear = entries.filter((e) => entryYear(e) === String(year));
  const total = (type) => inYear.filter((e) => e.type === type).reduce((sum, e) => sum + cents(e.value), 0);
  const revenue = total('revenue');
  const expense = total('expense');
  const { revenue: revenueRows, expense: expenseRows } = compareBudget(inYear, budget);
  // Estornado e estorno se anulam: não faz sentido cobrar comprovante deles.
  const reversed = new Set(inYear.map((e) => e.reversal_of).filter(Boolean));
  const valid = inYear.filter((e) => e.type === 'expense' && !e.reversal_of && !reversed.has(e.id));
  return {
    year: String(year),
    revenue_total: revenue / 100,
    expense_total: expense / 100,
    balance: (revenue - expense) / 100,
    revenue_rows: revenueRows,
    expense_rows: expenseRows,
    entries_count: inYear.length,
    expenses_count: valid.length,
    expenses_with_receipt: valid.filter((e) => receiptIds.has(e.id)).length,
    notes: String(notes || '').trim().slice(0, ACCOUNTABILITY_LIMITS.NOTES_MAX),
  };
}

/** Texto em planilha: aspas dobradas e nada de fórmula (=, +, -, @) executável. */
export function csvCell(value) {
  const s = String(value ?? '');
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

/** Página de impressão do relatório (o navegador salva em PDF). */
export function reportHtml(report, clubName) {
  const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const day = (ms) => (ms ? new Date(ms).toLocaleDateString('pt-BR') : '');
  const e = escapeHtml;
  const table = (title, rows) => `<h2>${title}</h2><table><tr><th>Categoria</th><th>Previsto</th><th>Realizado</th></tr>${
    (rows || []).map((r) => `<tr><td>${e(r.label)}</td><td>${r.planned ? brl(r.planned) : '-'}</td><td>${brl(r.actual)}</td></tr>`).join('')
  }</table>`;
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Prestação de contas ${e(report.year)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;max-width:720px;margin:32px auto;padding:0 16px;color:#222}
table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ccc;padding:6px;text-align:right}
th:first-child,td:first-child{text-align:left}p{white-space:pre-wrap}</style>
<h1>Prestação de contas ${e(report.year)}</h1><p>${e(clubName)}</p>
<p>Receitas: <b>${brl(report.revenue_total)}</b>\nDespesas: <b>${brl(report.expense_total)}</b>\nSaldo do ano: <b>${brl(report.balance)}</b></p>
${table('Receitas', report.revenue_rows)}${table('Despesas', report.expense_rows)}
<p>${e(report.entries_count)} lançamentos. Despesas com comprovante: ${e(report.expenses_with_receipt)} de ${e(report.expenses_count)}.</p>
${report.notes ? `<h2>Observações</h2><p>${e(report.notes)}</p>` : ''}
<p>Fechado por ${e(report.closed_by_name)} em ${day(report.closed_at_ms)}.</p>
${report.opinion ? `<h2>Parecer</h2><p><b>${e(OPINION_LABELS[report.opinion])}</b>\n${e(report.opinion_text)}\n${e(report.opinion_by_name)}, ${day(report.opinion_at_ms)}</p>` : ''}
</html>`;
}

/**
 * Lançamentos da prestação antiga que ainda não vieram para esta. O id fixo
 * evita trazer duas vezes. Sem data válida ou de ano fechado, ficam de fora: as
 * regras do banco recusariam.
 */
export function oldLedgerToImport(old, entries, closedYears) {
  const here = new Set(entries.map((e) => e.id));
  return old
    .filter((e) => !here.has(`old_${e.id}`) && Number(e.value) > 0
      && /^\d{4}-\d{2}-\d{2}$/.test(e.date || '') && !closedYears.has(entryYear(e)))
    .map((e) => ({
      id: `old_${e.id}`, type: e.type, category: e.category || 'Outros', value: Number(e.value), date: e.date, note: e.note, source: 'old_ledger',
    }));
}
