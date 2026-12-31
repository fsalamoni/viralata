/**
 * Extrato bancário (OFX ou CSV) → movimentos para virar lançamentos.
 *
 * Reaproveitado do pickleball. Função pura: quem grava é o service.
 *
 * LGPD: `bank_text` (o texto do banco) costuma trazer nome e CPF de quem doou,
 * e `shelter_ledger` é de leitura pública. Ele serve só para conferência na
 * tela e NUNCA vai para o lançamento.
 */

const SALDO = /^\s*saldo\b/i;

const normalize = (s) => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();

function parseBrlCents(txt) {
  let s = String(txt ?? '').replace(/R\$|\s/g, '');
  if (s.includes(',') && s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(/,/g, ''); // 1,234.56
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : NaN;
}

/** Valor com sinal, em centavos: "-1.234,56", "(150,00)", "150,00 D", "-150.00". NaN se não entendeu. */
export function parseSignedCents(txt) {
  let s = String(txt ?? '').replace(/\s+/g, ' ').trim();
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (/d$/i.test(s)) negative = true;
  s = s.replace(/\s?[cd]$/i, '').replace(/R\$/g, '').trim();
  if (/^[-−–]|-$/.test(s)) { negative = true; s = s.replace(/^[-−–]\s*|\s*-$/g, ''); }
  const cents = parseBrlCents(s.replace(/^\+/, ''));
  return negative ? -cents : cents;
}

/** DD/MM/AAAA, DD/MM/AA, DD-MM-AAAA, AAAA-MM-DD ou AAAAMMDD (OFX) → AAAA-MM-DD, ou '' se não existe. */
export function parseBankDate(txt) {
  const s = String(txt ?? '').trim();
  const iso = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  const br = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/);
  const [y, m, d] = iso
    ? [iso[1], iso[2], iso[3]].map(Number)
    : br ? [br[3].length === 2 ? `20${br[3]}` : br[3], br[2], br[1]].map(Number) : [];
  if (!y) return '';
  const date = new Date(Date.UTC(y, m - 1, d));
  // 31/02 tem o formato certo e não existe: Date normaliza, a comparação acusa.
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : '';
}

function movement({ line, date, cents, text, ref }) {
  return {
    line,
    type: cents < 0 ? 'expense' : 'revenue',
    date,
    value: Math.abs(cents) / 100,
    bank_text: String(text || '').replace(/\s+/g, ' ').trim(),
    ref,
  };
}

const tag = (block, name) => (block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'))?.[1] || '').trim();

function parseOfx(text) {
  const blocks = text.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]);
  const account = tag(text, 'ACCTID');
  const rows = [];
  const errors = [];
  blocks.forEach((b, i) => {
    const date = parseBankDate(tag(b, 'DTPOSTED'));
    const cents = parseSignedCents(tag(b, 'TRNAMT'));
    const desc = [...new Set([tag(b, 'NAME'), tag(b, 'MEMO')])].filter(Boolean).join(' - ');
    if (!date || Number.isNaN(cents)) { errors.push(`Movimento ${i + 1}: data ou valor não entendidos.`); return; }
    if (cents === 0 || SALDO.test(desc)) return;
    const fitid = tag(b, 'FITID');
    // Há banco que repete o FITID entre dias: data e valor entram na identidade.
    rows.push(movement({ line: i + 1, date, cents, text: desc, ref: `ofx|${account}|${fitid || `${desc}|${i}`}|${date}|${cents}` }));
  });
  if (!blocks.length) errors.push('Nenhum movimento encontrado no arquivo OFX.');
  return { rows, errors };
}

const COLUMNS = {
  date: ['data', 'date', 'dt', 'data lancamento', 'data do lancamento', 'data movimento', 'data da transacao', 'data mov.'],
  text: ['descricao', 'historico', 'lancamento', 'memo', 'detalhes', 'descricao do lancamento', 'transacao', 'title'],
  amount: ['valor', 'amount', 'valor (r$)', 'valor r$', 'quantia'],
  credit: ['credito', 'entrada', 'creditos', 'credito (r$)', 'entradas'],
  debit: ['debito', 'saida', 'debitos', 'debito (r$)', 'saidas'],
  doc: ['documento', 'doc', 'numero do documento', 'n documento', 'identificador', 'id'],
};

function splitCsvLine(line, sep) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (quoted && c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
    else if (c === '"') quoted = !quoted;
    else if (c === sep && !quoted) { out.push(cur.trim()); cur = ''; }
    else cur += c;
  }
  return [...out, cur.trim()];
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let header = -1;
  let sep = ';';
  let idx = {};
  // O banco às vezes põe linhas da conta antes do cabeçalho.
  for (let i = 0; i < Math.min(lines.length, 20) && header < 0; i += 1) {
    const s = [';', '\t', ','].reduce((a, b) => (lines[i].split(b).length > lines[i].split(a).length ? b : a));
    const cols = splitCsvLine(lines[i], s).map(normalize);
    const found = Object.fromEntries(
      Object.entries(COLUMNS).map(([key, names]) => [key, cols.findIndex((c) => names.includes(c))]),
    );
    if (found.date >= 0 && (found.amount >= 0 || found.credit >= 0 || found.debit >= 0)) {
      header = i; sep = s; idx = found;
    }
  }
  if (header < 0) {
    return { rows: [], errors: ['Não achei o cabeçalho do extrato: a planilha precisa das colunas "data" e "valor" (ou "crédito" e "débito").'] };
  }
  const rows = [];
  const errors = [];
  const seen = new Map();
  lines.slice(header + 1).forEach((raw, i) => {
    if (!raw.trim()) return;
    const cols = splitCsvLine(raw, sep);
    const get = (key) => (idx[key] >= 0 ? cols[idx[key]] || '' : '');
    const desc = get('text');
    if (SALDO.test(desc) || SALDO.test(get('date'))) return;
    const date = parseBankDate(get('date'));
    const side = (key) => (get(key) ? Math.abs(parseSignedCents(get(key))) : 0);
    const cents = idx.amount >= 0 ? parseSignedCents(get('amount')) : side('credit') - side('debit');
    if (!date || Number.isNaN(cents)) { errors.push(`Linha ${header + i + 2}: data ou valor não entendidos.`); return; }
    if (cents === 0) return;
    // A ORDEM da repetição entra na identidade: duas tarifas iguais no mesmo
    // dia são dois movimentos.
    const base = `csv|${get('doc')}|${date}|${cents}|${normalize(desc)}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    rows.push(movement({ line: header + i + 2, date, cents, text: desc, ref: `${base}|${n}` }));
  });
  return { rows, errors };
}

/** Bytes → texto. Banco brasileiro costuma exportar em Windows-1252: UTF-8 inválido cai nele. */
export function decodeBankFile(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

/** Lê o extrato pelo conteúdo: OFX se tiver as marcas do formato; senão, planilha. */
export function parseBankStatement(text) {
  const s = String(text || '');
  return /<OFX>|OFXHEADER/i.test(s) ? parseOfx(s) : parseCsv(s);
}

/** Identidade do movimento = id do documento: reimportar o extrato não duplica. */
export async function bankEntryId(clubId, ref) {
  const bytes = new TextEncoder().encode(`${clubId}|${ref}`);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return `bank_${Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}
