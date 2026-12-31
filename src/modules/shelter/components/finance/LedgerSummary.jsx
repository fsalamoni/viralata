/**
 * Receitas, despesas e saldo do abrigo num período. Usado no painel (aba
 * Prestação de contas) e na página pública, que mostra só isto.
 */
import { useMemo, useState } from 'react';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { cn } from '@/core/lib/utils';
import {
  SHELTER_FINANCE_PERIOD as PERIOD,
  SHELTER_FINANCE_PERIOD_LABELS,
  SHELTER_LEDGER_TYPE as TYPE,
} from '../../services/shelterLedgerService';

export const brl = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/** Trecho de meses do período, de 0 a 11. */
function monthSpan({ period, month, semester }) {
  if (period === PERIOD.MONTHLY) return [month, month];
  if (period === PERIOD.SEMIANNUAL) return semester === 2 ? [6, 11] : [0, 5];
  return [0, 11];
}

function inPeriod(date, choice) {
  if (choice.period === PERIOD.FULL) return true;
  const [year, month] = String(date || '').split('-').map(Number);
  const [first, last] = monthSpan(choice);
  return year === choice.year && month - 1 >= first && month - 1 <= last;
}

function periodLabel({ period, year, month, semester }) {
  if (period === PERIOD.FULL) return 'Todo o histórico';
  if (period === PERIOD.MONTHLY) return `${MONTHS[month]} de ${year}`;
  if (period === PERIOD.SEMIANNUAL) return `${semester}º semestre de ${year}`;
  return `Ano de ${year}`;
}

/** O período escolhido e os lançamentos dele. */
export function useLedgerPeriod(entries) {
  const now = new Date();
  const [choice, setChoice] = useState({
    period: PERIOD.ANNUAL, year: now.getFullYear(), month: now.getMonth(), semester: now.getMonth() < 6 ? 1 : 2,
  });
  const filtered = useMemo(() => entries.filter((e) => inPeriod(e.date, choice)), [entries, choice]);
  return { choice, setChoice, filtered, label: periodLabel(choice) };
}

export function PeriodPicker({ entries, choice, setChoice }) {
  const current = new Date().getFullYear();
  const earliest = Math.min(current, ...entries.map((e) => Number(String(e.date || '').slice(0, 4))).filter(Boolean));
  const years = Array.from({ length: current - earliest + 1 }, (_, i) => current - i);
  const pick = (key, number = true) => (value) => setChoice((prev) => ({ ...prev, [key]: number ? Number(value) : value }));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={choice.period} onValueChange={pick('period', false)}>
        <SelectTrigger className="h-10 w-36" aria-label="Período"><SelectValue /></SelectTrigger>
        <SelectContent>
          {Object.values(PERIOD).map((p) => <SelectItem key={p} value={p}>{SHELTER_FINANCE_PERIOD_LABELS[p]}</SelectItem>)}
        </SelectContent>
      </Select>
      {choice.period === PERIOD.MONTHLY && (
        <Select value={String(choice.month)} onValueChange={pick('month')}>
          <SelectTrigger className="h-10 w-36" aria-label="Mês"><SelectValue /></SelectTrigger>
          <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i)}>{m}</SelectItem>)}</SelectContent>
        </Select>
      )}
      {choice.period === PERIOD.SEMIANNUAL && (
        <Select value={String(choice.semester)} onValueChange={pick('semester')}>
          <SelectTrigger className="h-10 w-36" aria-label="Semestre"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="1">1º semestre</SelectItem>
            <SelectItem value="2">2º semestre</SelectItem>
          </SelectContent>
        </Select>
      )}
      {choice.period !== PERIOD.FULL && (
        <Select value={String(choice.year)} onValueChange={pick('year')}>
          <SelectTrigger className="h-10 w-24" aria-label="Ano"><SelectValue /></SelectTrigger>
          <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
        </Select>
      )}
    </div>
  );
}

const sum = (list) => list.reduce((total, e) => total + Number(e.value || 0), 0);

function byCategory(list) {
  const total = sum(list);
  const map = new Map();
  list.forEach((e) => map.set(e.category, (map.get(e.category) || 0) + Number(e.value || 0)));
  return [...map]
    .map(([label, value]) => ({ label, value, pct: total > 0 ? Math.max(0, Math.round((value / total) * 100)) : 0 }))
    .sort((a, b) => b.value - a.value);
}

function CategoryList({ title, rows, bar }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <h3 className="mb-4 text-sm font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum lançamento no período.</p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="min-w-0 break-words">{row.label}</span>
                <strong className="shrink-0 tabular-nums">{brl(row.value)}</strong>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className={cn('h-full rounded-full', bar)} style={{ width: `${row.pct}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** `entries`: só os do período. */
export function LedgerSummary({ entries }) {
  const revenue = entries.filter((e) => e.type === TYPE.REVENUE);
  const expense = entries.filter((e) => e.type === TYPE.EXPENSE);
  const balance = sum(revenue) - sum(expense);
  const totals = [
    ['Receitas', sum(revenue), 'text-success'],
    ['Despesas', sum(expense), 'text-destructive'],
    ['Saldo', balance, balance < 0 ? 'text-destructive' : 'text-foreground'],
  ];
  return (
    <div className="space-y-4">
      <dl className="divide-y divide-border rounded-2xl border border-border bg-card sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {totals.map(([label, value, tone]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 px-4 py-3 sm:block sm:p-6">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className={cn('text-lg font-extrabold tabular-nums sm:mt-1 sm:text-2xl', tone)}>{brl(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <CategoryList title="Receitas por categoria" rows={byCategory(revenue)} bar="bg-success" />
        <CategoryList title="Despesas por categoria" rows={byCategory(expense)} bar="bg-destructive" />
      </div>
    </div>
  );
}

function monthlySeries(entries) {
  const map = new Map();
  entries.forEach((e) => {
    const ym = String(e.date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) return;
    const bucket = map.get(ym) || { ym, [TYPE.REVENUE]: 0, [TYPE.EXPENSE]: 0 };
    if (e.type in bucket) bucket[e.type] += Number(e.value || 0);
    map.set(ym, bucket);
  });
  return [...map.values()].sort((a, b) => a.ym.localeCompare(b.ym)).slice(-12);
}

/** Barras dos últimos 12 meses com movimento. Some enquanto houver só um mês. */
export function LedgerMonths({ entries }) {
  const series = useMemo(() => monthlySeries(entries), [entries]);
  if (series.length < 2) return null;
  const max = Math.max(1, ...series.flatMap((d) => [d[TYPE.REVENUE], d[TYPE.EXPENSE]]));
  const height = (value) => `${Math.max(value > 0 ? 2 : 0, (value / max) * 100)}%`;
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <h3 className="text-sm font-semibold">Mês a mês</h3>
      <p className="mb-4 mt-1 flex flex-wrap gap-4 text-xs text-muted-foreground" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-success" /> Receitas</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-destructive" /> Despesas</span>
      </p>
      <ul className="flex gap-1 sm:gap-3">
        {series.map((d) => (
          <li key={d.ym} className="min-w-0 flex-1 text-center">
            <div className="flex h-32 items-end justify-center gap-0.5 border-b border-border" aria-hidden="true">
              <div className="w-1/2 max-w-5 rounded-t bg-success" style={{ height: height(d[TYPE.REVENUE]) }} />
              <div className="w-1/2 max-w-5 rounded-t bg-destructive" style={{ height: height(d[TYPE.EXPENSE]) }} />
            </div>
            <span className="mt-1 block text-xs leading-tight text-muted-foreground">
              {MONTHS[Number(d.ym.slice(5)) - 1].slice(0, 3)} <span className="block">{d.ym.slice(0, 4)}</span>
            </span>
            <span className="sr-only">{`receitas ${brl(d[TYPE.REVENUE])}, despesas ${brl(d[TYPE.EXPENSE])}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
