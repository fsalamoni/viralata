import { describe, it, expect } from 'vitest';
import {
  buildAnnualReport, buildReversal, compareBudget, csvCell, oldLedgerToImport, reportHtml,
} from './accountability';
import {
  bankEntryId, decodeBankFile, parseBankDate, parseBankStatement, parseSignedCents,
} from './bankStatement';

const entry = (id, type, value, extra = {}) => ({
  id, type, value, category: 'Ração', date: '2025-03-10', ...extra,
});

describe('valores e datas do banco', () => {
  it.each([
    ['-1.234,56', -123456], ['(150,00)', -15000], ['150,00 D', -15000], ['150,00 C', 15000],
    ['R$ 9,90', 990], ['-150.00', -15000], ['1,234.56', 123456], ['1.500', 150000], ['10-', -1000],
  ])('%s', (txt, cents) => expect(parseSignedCents(txt)).toBe(cents));

  it('não inventa valor', () => {
    expect(parseSignedCents('abc')).toBeNaN();
    expect(parseSignedCents('')).toBeNaN();
  });

  it.each([
    ['20250310120000[-3:BRT]', '2025-03-10'], ['10/03/2025', '2025-03-10'], ['10/03/25', '2025-03-10'],
    ['2025-03-10', '2025-03-10'], ['31/02/2025', ''], ['ontem', ''],
  ])('%s', (txt, iso) => expect(parseBankDate(txt)).toBe(iso));
});

describe('extrato', () => {
  it('lê OFX, separa receita de despesa e ignora saldo', () => {
    const { rows, errors } = parseBankStatement(`OFXHEADER:100
<OFX><ACCTID>123
<STMTTRN><DTPOSTED>20250310<TRNAMT>100.00<FITID>A1<MEMO>PIX RECEBIDO MARIA</STMTTRN>
<STMTTRN><DTPOSTED>20250311<TRNAMT>-45.90<FITID>A2<MEMO>RACAO</STMTTRN>
<STMTTRN><DTPOSTED>20250311<TRNAMT>54.10<FITID>A3<MEMO>SALDO DO DIA</STMTTRN></OFX>`);
    expect(errors).toEqual([]);
    expect(rows.map((r) => [r.type, r.value, r.date])).toEqual([
      ['revenue', 100, '2025-03-10'], ['expense', 45.9, '2025-03-11'],
    ]);
  });

  it('lê CSV com linhas antes do cabeçalho e aspas', () => {
    const { rows } = parseBankStatement('Conta;123\nData;Histórico;Valor\n10/03/2025;"PIX; Ana";1.000,50\n11/03/2025;Tarifa;-9,90\n11/03/2025;Tarifa;-9,90\n');
    expect(rows.map((r) => r.value)).toEqual([1000.5, 9.9, 9.9]);
    expect(new Set(rows.map((r) => r.ref)).size).toBe(3); // tarifas iguais são dois movimentos
  });

  it('lê crédito e débito em colunas separadas', () => {
    const { rows } = parseBankStatement('Data,Crédito,Débito\n10/03/2025,"10,00",\n11/03/2025,,"5,00"\n');
    expect(rows.map((r) => r.type)).toEqual(['revenue', 'expense']);
  });

  it('avisa a linha que não entendeu, sem descartar em silêncio', () => {
    const { rows, errors } = parseBankStatement('data;valor\n10/03/2025;abc\n');
    expect(rows).toEqual([]);
    expect(errors[0]).toContain('Linha 2');
    expect(parseBankStatement('qualquer coisa').errors).toHaveLength(1);
  });

  it('decodifica Windows-1252', () => {
    expect(decodeBankFile(new Uint8Array([0x72, 0x61, 0xe7, 0xe3, 0x6f]))).toBe('ração');
  });

  it('mesmo movimento, mesmo id; o id não expõe o texto do banco', async () => {
    const id = await bankEntryId('c1', 'csv|Maria');
    expect(id).toBe(await bankEntryId('c1', 'csv|Maria'));
    expect(id).not.toBe(await bankEntryId('c2', 'csv|Maria'));
    expect(id).toMatch(/^bank_[0-9a-f]{32}$/);
  });
});

describe('estorno', () => {
  it('anula o valor na mesma categoria e aponta o original', () => {
    expect(buildReversal(entry('a', 'expense', 50), { date: '2025-03-10', reason: 'valor errado' }))
      .toMatchObject({ type: 'expense', category: 'Ração', value: -50, reversal_of: 'a' });
  });
  it('exige motivo e não estorna estorno', () => {
    expect(() => buildReversal(entry('a', 'expense', 50), { date: 'x', reason: ' ' })).toThrow();
    expect(() => buildReversal(entry('b', 'expense', -50, { reversal_of: 'a' }), { date: 'x', reason: 'abc' })).toThrow();
  });
});

describe('orçamento e relatório', () => {
  const entries = [
    entry('r1', 'revenue', 0.1, { category: 'Bazar' }),
    entry('r2', 'revenue', 0.2, { category: 'Bazar' }),
    entry('d1', 'expense', 30),
    entry('d2', 'expense', 50),
    entry('rev_d2', 'expense', -50, { reversal_of: 'd2' }),
    entry('x', 'expense', 999, { date: '2024-12-31' }),
  ];

  it('soma em centavos e mostra previsto sem realizado', () => {
    const { revenue, expense } = compareBudget(entries.slice(0, 2), { revenue: { Bazar: 5 }, expense: { Vacinas: 10 } });
    expect(revenue).toEqual([{ label: 'Bazar', planned: 5, actual: 0.3 }]);
    expect(expense).toEqual([{ label: 'Vacinas', planned: 10, actual: 0 }]);
  });

  it('fecha só o ano pedido e não cobra comprovante do que foi estornado', () => {
    const report = buildAnnualReport({ year: 2025, entries, receiptIds: new Set(['d1']) });
    expect(report).toMatchObject({
      revenue_total: 0.3, expense_total: 30, balance: -29.7,
      entries_count: 5, expenses_count: 1, expenses_with_receipt: 1,
    });
  });

  it('o relatório impresso escapa HTML digitado', () => {
    const html = reportHtml({ ...buildAnnualReport({ year: 2025, entries }), notes: '<script>x</script>' }, '<b>ONG</b>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>ONG</b>');
  });

  it('planilha não executa fórmula vinda de texto', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('Ração')).toBe('"Ração"');
  });
});

describe('oldLedgerToImport', () => {
  const old = [
    { id: 'a', type: 'revenue', category: 'Doações', value: '100', date: '2025-03-01', note: 'feira' },
    { id: 'b', type: 'expense', category: '', value: 40, date: '2025-04-01' },
    { id: 'fechado', type: 'expense', category: 'Ração', value: 10, date: '2024-04-01' },
    { id: 'sem-data', type: 'expense', category: 'Ração', value: 10 },
    { id: 'zero', type: 'expense', category: 'Ração', value: 0, date: '2025-04-01' },
  ];

  it('traz o que falta, com número fixo, e deixa de fora o que as regras recusariam', () => {
    const rows = oldLedgerToImport(old, [], new Set(['2024']));
    expect(rows.map((r) => [r.id, r.category, r.value])).toEqual([['old_a', 'Doações', 100], ['old_b', 'Outros', 40]]);
    expect(rows[0]).toMatchObject({ type: 'revenue', date: '2025-03-01', note: 'feira', source: 'old_ledger' });
  });

  it('não traz de novo o que já veio', () => {
    expect(oldLedgerToImport(old, [{ id: 'old_a' }, { id: 'old_b' }], new Set(['2024']))).toEqual([]);
  });
});
