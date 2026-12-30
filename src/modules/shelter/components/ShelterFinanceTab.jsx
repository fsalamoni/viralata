/**
 * ShelterFinanceTab.jsx — TASK-791
 *
 * Aba "Prestação de Contas" do painel do abrigo.
 *
 * Funcionalidades:
 *  - 4 janelas de agregação: Integral, Mensal, Semestral, Anual
 *  - Cards de totais: receitas, despesas, saldo
 *  - Gráfico de evolução temporal (mensal)
 *  - Quebra por categoria (receitas e despesas)
 *  - Lista de lançamentos do período
 *  - Categorias customizáveis (apenas para quem pode gerenciar)
 *  - Exportação CSV pública (LGPD Art. 18 V — transparência)
 *
 * Gated pela feature flag SHELTER_FINANCE.
 */

import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus, Trash2, Edit2, Settings, X, Check, Download, Paperclip, Undo2, Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { useConfirm } from '@/components/ui/confirm-provider';
import { cn } from '@/core/lib/utils';
import { safeHttpUrl } from '@/core/lib/externalUrl';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '../domain/constants';
import { csvCell, entryYear } from '../domain/finance/accountability';
import {
  useAttachReceipt, useBudget, useFinanceReports, useReceipts,
} from '../hooks/useShelterAccountability';
import {
  AnnualReportCard, BankImportDialog, BudgetCard, ReverseDialog,
} from './finance/AccountabilityPanels';
import {
  useShelterLedger,
  useCreateShelterLedgerEntry,
  useDeleteShelterLedgerEntry,
  useShelterLedgerCategories,
  useCreateShelterLedgerCategory,
  useUpdateShelterLedgerCategory,
  useDeleteShelterLedgerCategory,
} from '../hooks/useShelterLedger';
import {
  SHELTER_LEDGER_TYPE,
  SHELTER_LEDGER_CATEGORY_PRESETS,
  SHELTER_FINANCE_PERIOD,
  SHELTER_FINANCE_PERIOD_LABELS,
  SHELTER_FINANCE_LIMITS,
} from '../services/shelterLedgerService';

const brl = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function toLocalISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const MONTH_LABELS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

function periodRange(period, { year, month, semester }) {
  if (period === SHELTER_FINANCE_PERIOD.FULL) {
    return { since: '0000-00-00', until: '9999-12-31' };
  }
  let start; let end;
  if (period === SHELTER_FINANCE_PERIOD.MONTHLY) {
    start = new Date(year, month, 1);
    end = new Date(year, month + 1, 1);
  } else if (period === SHELTER_FINANCE_PERIOD.SEMIANNUAL) {
    const startMonth = semester === 2 ? 6 : 0;
    start = new Date(year, startMonth, 1);
    end = new Date(year, startMonth + 6, 1);
  } else {
    start = new Date(year, 0, 1);
    end = new Date(year + 1, 0, 1);
  }
  return { since: toLocalISODate(start), until: toLocalISODate(end) };
}

function periodLabel(period, { year, month, semester }) {
  if (period === SHELTER_FINANCE_PERIOD.FULL) return 'Todo o histórico';
  if (period === SHELTER_FINANCE_PERIOD.MONTHLY) return `${MONTH_LABELS[month]} de ${year}`;
  if (period === SHELTER_FINANCE_PERIOD.SEMIANNUAL) return `${semester}º semestre de ${year}`;
  return `Ano de ${year}`;
}

function categoryBreakdown(entries, total) {
  const byCategory = new Map();
  entries.forEach((entry) => {
    byCategory.set(entry.category, (byCategory.get(entry.category) || 0) + Number(entry.value || 0));
  });
  return Array.from(byCategory.entries())
    .map(([label, value]) => ({ label, value, pct: total > 0 ? Math.round((value / total) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);
}

const EMPTY_FORM = {
  type: SHELTER_LEDGER_TYPE.REVENUE,
  category: '',
  value: '',
  date: toLocalISODate(new Date()),
  note: '',
};

/* ============================== CSV Export ============================== */

function exportCSV(entries, clubName) {
  const header = ['Data', 'Tipo', 'Categoria', 'Valor (R$)', 'Observação'];
  const rows = entries.map((e) => [
    e.date || '',
    e.type === SHELTER_LEDGER_TYPE.REVENUE ? 'Receita' : 'Despesa',
    e.category || '',
    Number(e.value || 0).toFixed(2),
    e.note || '',
  ]);
  const csv = [header, ...rows]
    .map((row) => row.map((cell, i) => (i === 3 ? `"${cell}"` : csvCell(cell))).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `prestacao-contas-${clubName || 'abrigo'}-${toLocalISODate(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ============================== Main tab ============================== */

export function ShelterFinanceTab({ clubId, clubName = '', canManage = false, isAdmin = false }) {
  const { data: entries = [], isLoading, isError, refetch } = useShelterLedger(clubId);
  const confirm = useConfirm();
  const accountability = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_ACCOUNTABILITY_V1);
  const { data: receipts = [] } = useReceipts(clubId, accountability && canManage);
  const reportsQuery = useFinanceReports(clubId, accountability);
  const reports = reportsQuery.data || [];
  const attachReceipt = useAttachReceipt(clubId);
  const [importOpen, setImportOpen] = useState(false);
  const [reversing, setReversing] = useState(null);
  const [receiptFile, setReceiptFile] = useState(null);
  const createEntry = useCreateShelterLedgerEntry(clubId);
  const deleteEntry = useDeleteShelterLedgerEntry(clubId);
  const { data: customCategories = [] } = useShelterLedgerCategories(clubId);
  const now = new Date();
  const currentYear = now.getFullYear();
  const [period, setPeriod] = useState(SHELTER_FINANCE_PERIOD.MONTHLY);
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(now.getMonth());
  const [semester, setSemester] = useState(now.getMonth() < 6 ? 1 : 2);
  const [createOpen, setCreateOpen] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const { data: budget, isError: budgetError } = useBudget(clubId, year, accountability);

  const receiptByEntry = new Map(receipts.map((r) => [r.id, r]));
  const reversedIds = new Set(entries.map((e) => e.reversal_of).filter(Boolean));
  const closedYears = new Set(reports.map((r) => r.id));

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const yearOptions = useMemo(() => {
    let earliest = currentYear;
    entries.forEach((entry) => {
      const y = Number(String(entry.date || '').slice(0, 4));
      if (y && y < earliest) earliest = y;
    });
    const list = [];
    for (let y = currentYear; y >= (earliest || currentYear - 5); y -= 1) list.push(y);
    return list;
  }, [entries, currentYear]);

  const { since, until } = useMemo(
    () => periodRange(period, { year, month, semester }),
    [period, year, month, semester],
  );

  const filtered = useMemo(() => entries.filter((entry) => {
    const d = String(entry.date || '');
    return d >= since && d < until;
  }), [entries, since, until]);

  const revenueEntries = filtered.filter((e) => e.type === SHELTER_LEDGER_TYPE.REVENUE);
  const expenseEntries = filtered.filter((e) => e.type === SHELTER_LEDGER_TYPE.EXPENSE);
  const revenueTotal = revenueEntries.reduce((sum, e) => sum + Number(e.value || 0), 0);
  const expenseTotal = expenseEntries.reduce((sum, e) => sum + Number(e.value || 0), 0);
  const balance = revenueTotal - expenseTotal;
  const revenueByCategory = categoryBreakdown(revenueEntries, revenueTotal);
  const expenseByCategory = categoryBreakdown(expenseEntries, expenseTotal);

  const availableCategories = useMemo(() => {
    const map = new Map();
    Object.values(SHELTER_LEDGER_TYPE).forEach((type) => {
      (SHELTER_LEDGER_CATEGORY_PRESETS[type] || []).forEach((label) => {
        if (!map.has(`${type}::${label}`)) {
          map.set(`${type}::${label}`, { type, label, is_preset: true });
        }
      });
    });
    customCategories.forEach((c) => {
      if (!c.type || !c.label) return;
      map.set(`${c.type}::${c.label}`, {
        type: c.type, label: c.label, is_preset: false, id: c.id,
      });
    });
    return Array.from(map.values());
  }, [customCategories]);

  const categoryOptions = useMemo(
    () => availableCategories.filter((c) => c.type === form.type).map((c) => c.label),
    [availableCategories, form.type],
  );

  const categoriesByType = Object.fromEntries(Object.values(SHELTER_LEDGER_TYPE).map((type) => [
    type, availableCategories.filter((c) => c.type === type).map((c) => c.label),
  ]));

  const handleAttach = async (entryId, file) => {
    if (!file) return;
    try {
      await attachReceipt.mutateAsync({ entryId, file });
      toast.success('Comprovante anexado.');
    } catch (err) {
      toast.error(`O comprovante não foi anexado. ${err.message || ''}`);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (closedYears.has(entryYear(form))) {
      toast.error(`O ano de ${entryYear(form)} está fechado.`);
      return;
    }
    try {
      const entryId = await createEntry.mutateAsync(form);
      toast.success('Lançamento registrado.');
      const file = receiptFile;
      setForm({ ...EMPTY_FORM, type: form.type });
      setReceiptFile(null);
      setCreateOpen(false);
      await handleAttach(entryId, file);
    } catch (err) {
      toast.error(err.message || 'Não foi possível registrar.');
    }
  };

  const handleDelete = async (entry) => {
    if (!(await confirm({
      title: 'Excluir lançamento?',
      description: `${entry.category}, ${brl(entry.value)}. Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
    }))) return;
    try {
      await deleteEntry.mutateAsync(entry.id);
      toast.success('Lançamento removido.');
    } catch (err) {
      toast.error(err.code === 'permission-denied'
        ? 'Só a administração do abrigo pode excluir, e apenas em ano aberto.'
        : err.message || 'Não foi possível remover.');
    }
  };

  const handleExport = () => {
    try {
      exportCSV(entries, clubName);
      toast.success('Planilha exportada.');
    } catch (err) {
      toast.error('Não foi possível exportar.');
    }
  };

  if (isLoading) {
    return <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>;
  }

  if (isError || reportsQuery.isError || budgetError) {
    return (
      <EmptyState
        icon={X}
        title="Não foi possível carregar a prestação de contas"
        description="Verifique a conexão e tente de novo. Nada foi perdido."
        action={<Button onClick={() => { refetch(); reportsQuery.refetch(); }}>Tentar de novo</Button>}
        className="py-8"
      />
    );
  }

  return (
    <div className="space-y-7">
      {/* Período + ações */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {Object.values(SHELTER_FINANCE_PERIOD).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={cn(
                'rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors',
                period === p
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:bg-secondary/60',
              )}
            >
              {SHELTER_FINANCE_PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={handleExport} title="Exportar CSV (LGPD Art. 18 V — transparência)">
            <Download className="mr-1.5 h-4 w-4" /> Exportar CSV
          </Button>
          {canManage && (
            <>
              <Button size="sm" variant="outline" onClick={() => setShowCategories(true)}>
                <Settings className="mr-1.5 h-4 w-4" /> Categorias
              </Button>
              {accountability && (
                <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                  <Upload className="mr-1.5 h-4 w-4" /> Importar extrato
                </Button>
              )}
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" /> Novo lançamento
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Seletores de período */}
      {period !== SHELTER_FINANCE_PERIOD.FULL && (
        <div className="flex flex-wrap items-center gap-2">
          {period === SHELTER_FINANCE_PERIOD.MONTHLY && (
            <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
              <SelectTrigger className="h-9 w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MONTH_LABELS.map((label, i) => (
                  <SelectItem key={label} value={String(i)}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {period === SHELTER_FINANCE_PERIOD.SEMIANNUAL && (
            <Select value={String(semester)} onValueChange={(v) => setSemester(Number(v))}>
              <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1º semestre</SelectItem>
                <SelectItem value="2">2º semestre</SelectItem>
              </SelectContent>
            </Select>
          )}
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="h-9 w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="text-xs font-medium text-muted-foreground">
            {periodLabel(period, { year, month, semester })}
          </span>
        </div>
      )}

      {/* Cards de totais */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <section className="arena-section-card rounded-2xl border-[hsl(150_38%_36%/0.25)] bg-[hsl(150_38%_36%/0.08)]">
          <div className="arena-section-card-body space-y-2 p-6 sm:p-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-[hsl(150_38%_26%)]">Receitas</div>
            <div className="text-2xl font-extrabold text-[hsl(150_38%_24%)] sm:text-3xl">{brl(revenueTotal)}</div>
          </div>
        </section>
        <section className="arena-section-card rounded-2xl border-[hsl(9_62%_46%/0.22)] bg-[hsl(9_62%_46%/0.07)]">
          <div className="arena-section-card-body space-y-2 p-6 sm:p-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-[hsl(9_62%_38%)]">Despesas</div>
            <div className="text-2xl font-extrabold text-[hsl(9_62%_36%)] sm:text-3xl">{brl(expenseTotal)}</div>
          </div>
        </section>
        <section className="arena-section-card rounded-2xl">
          <div className="arena-section-card-body space-y-2 p-6 sm:p-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Saldo</div>
            <div className={cn(
              'text-2xl font-extrabold sm:text-3xl',
              balance >= 0 ? 'text-[hsl(150_38%_24%)]' : 'text-[hsl(9_62%_36%)]',
            )}>
              {brl(balance)}
            </div>
          </div>
        </section>
      </div>

      {/* Gráfico */}
      <ShelterTimelineChart entries={entries} />

      {/* Categorias */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ShelterCategoryList
          title="Receitas por categoria"
          rows={revenueByCategory}
          barClassName="bg-[hsl(150_38%_40%)]"
        />
        <ShelterCategoryList
          title="Despesas por categoria"
          rows={expenseByCategory}
          barClassName="bg-[hsl(9_62%_50%)]"
        />
      </div>

      {accountability && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <BudgetCard
            clubId={clubId}
            year={year}
            budget={budget}
            entries={entries}
            categories={categoriesByType}
            canManage={canManage}
            closed={closedYears.has(String(year))}
          />
          <AnnualReportCard
            clubId={clubId}
            clubName={clubName}
            year={year}
            report={reports.find((r) => r.id === String(year))}
            canManage={canManage}
            canClose={isAdmin}
          />
        </div>
      )}

      {/* Lista de lançamentos */}
      {filtered.length > 0 ? (
        <section className="arena-section-card rounded-2xl">
          <div className="arena-section-card-header">
            <h3 className="arena-section-card-title">
              Lançamentos do período
            </h3>
            <p className="arena-section-card-description">
              {filtered.length} lançamento{filtered.length === 1 ? '' : 's'} — {periodLabel(period, { year, month, semester })}
            </p>
          </div>
          <div className="arena-section-card-body divide-y p-0">
            {filtered.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 p-3">
                <span className={cn(
                  'h-2 w-2 shrink-0 rounded-full',
                  entry.type === SHELTER_LEDGER_TYPE.REVENUE
                    ? 'bg-[hsl(150_38%_40%)]'
                    : 'bg-[hsl(9_62%_50%)]',
                )} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {entry.category}
                    {entry.note ? ` — ${entry.note}` : ''}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {entry.date}
                    {reversedIds.has(entry.id) && ' · Estornado'}
                  </div>
                </div>
                {accountability && canManage && (
                  <EntryReceipt
                    receipt={receiptByEntry.get(entry.id)}
                    canAttach={!entry.reversal_of && !closedYears.has(entryYear(entry))}
                    pending={attachReceipt.isPending}
                    onFile={(file) => handleAttach(entry.id, file)}
                  />
                )}
                <span className={cn(
                  'shrink-0 text-sm font-semibold',
                  entry.type === SHELTER_LEDGER_TYPE.REVENUE
                    ? 'text-[hsl(150_38%_24%)]'
                    : 'text-[hsl(9_62%_36%)]',
                )}>
                  {(entry.type === SHELTER_LEDGER_TYPE.REVENUE) === (Number(entry.value) >= 0) ? '+' : '-'}
                  {brl(Math.abs(entry.value))}
                </span>
                {accountability && canManage && !entry.reversal_of && !reversedIds.has(entry.id) && (
                  <button
                    type="button"
                    onClick={() => setReversing(entry)}
                    className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
                    title="Estornar lançamento"
                    aria-label="Estornar lançamento"
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>
                )}
                {!accountability && isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(entry)}
                    className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
                    title="Remover lançamento"
                    aria-label="Remover lançamento"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <EmptyState
          icon={Settings}
          title="Nenhum lançamento no período"
          description="Registre receitas e despesas para acompanhar as finanças do abrigo."
          className="py-8"
        />
      )}

      {/* Dialog novo lançamento */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo lançamento</DialogTitle>
            <DialogDescription>Registre uma receita ou despesa do abrigo.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select
                  value={form.type}
                  onValueChange={(v) => setForm((prev) => ({ ...prev, type: v, category: '' }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SHELTER_LEDGER_TYPE.REVENUE}>Receita</SelectItem>
                    <SelectItem value={SHELTER_LEDGER_TYPE.EXPENSE}>Despesa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Categoria *</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm((prev) => ({ ...prev, category: v }))}
                >
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {categoryOptions.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sf_value">Valor (R$) *</Label>
                <Input
                  id="sf_value"
                  type="number"
                  min={SHELTER_FINANCE_LIMITS.VALUE_MIN}
                  step="0.01"
                  value={form.value}
                  onChange={setField('value')}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sf_date">Data *</Label>
                <Input
                  id="sf_date"
                  type="date"
                  value={form.date}
                  onChange={setField('date')}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf_note">Observação</Label>
              <Input
                id="sf_note"
                value={form.note}
                onChange={setField('note')}
                maxLength={SHELTER_FINANCE_LIMITS.NOTE_MAX}
                placeholder="Ex.: Doação da família Silva, Conta de luz"
              />
            </div>
            {accountability && (
              <div className="space-y-2">
                <Label htmlFor="sf_receipt">Comprovante (imagem ou PDF)</Label>
                <Input
                  id="sf_receipt"
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                />
                <p className="text-xs text-muted-foreground">
                  Visível só para a equipe financeira. O valor, a categoria e a observação são públicos.
                </p>
              </div>
            )}
            <DialogFooter>
              <Button
                type="submit"
                disabled={createEntry.isPending || !form.category || !form.value}
              >
                {createEntry.isPending ? 'Salvando…' : 'Registrar lançamento'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {importOpen && (
        <BankImportDialog
          clubId={clubId}
          entries={entries}
          categories={categoriesByType}
          closedYears={closedYears}
          onClose={() => setImportOpen(false)}
        />
      )}
      {reversing && (
        <ReverseDialog
          clubId={clubId}
          entry={reversing}
          // Ano fechado não muda: o estorno entra na data de hoje.
          date={closedYears.has(entryYear(reversing)) ? toLocalISODate(new Date()) : reversing.date}
          onClose={() => setReversing(null)}
        />
      )}

      {/* Dialog categorias */}
      {showCategories && (
        <ShelterCategoriesDialog
          clubId={clubId}
          customCategories={customCategories}
          onClose={() => setShowCategories(false)}
        />
      )}
    </div>
  );
}

function EntryReceipt({ receipt, canAttach, pending, onFile }) {
  const url = safeHttpUrl(receipt?.url);
  if (url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-medium underline">
        Comprovante
      </a>
    );
  }
  if (!canAttach) return null;
  return (
    <label className="shrink-0 cursor-pointer text-muted-foreground hover:text-foreground focus-within:ring-2 focus-within:ring-ring" title="Anexar comprovante">
      <Paperclip className="h-4 w-4" aria-hidden="true" />
      <input
        type="file"
        className="sr-only"
        aria-label="Anexar comprovante"
        accept="image/*,application/pdf"
        disabled={pending}
        onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }}
      />
    </label>
  );
}

/* ============================== Category list ============================== */

function ShelterCategoryList({ title, rows, barClassName }) {
  return (
    <section className="arena-section-card rounded-2xl">
      <div className="arena-section-card-body space-y-4 p-6 sm:p-7">
        <h3 className="text-sm font-semibold">{title}</h3>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum lançamento no período.</p>
        ) : (
          <div className="space-y-3.5">
            {rows.map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex justify-between text-xs">
                  <span>{row.label}</span>
                  <strong>{brl(row.value)}</strong>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div className={cn('h-full rounded-full', barClassName)} style={{ width: `${row.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ============================== Timeline chart ============================== */

function buildMonthlySeries(entries) {
  const map = new Map();
  entries.forEach((e) => {
    const ym = String(e.date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) return;
    if (!map.has(ym)) map.set(ym, { ym, revenue: 0, expense: 0, balance: 0 });
    const bucket = map.get(ym);
    if (e.type === SHELTER_LEDGER_TYPE.REVENUE) bucket.revenue += Number(e.value || 0);
    else if (e.type === SHELTER_LEDGER_TYPE.EXPENSE) bucket.expense += Number(e.value || 0);
    bucket.balance = bucket.revenue - bucket.expense;
  });
  return Array.from(map.values()).sort((a, b) => a.ym.localeCompare(b.ym));
}

const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function ShelterTimelineChart({ entries }) {
  const series = useMemo(() => buildMonthlySeries(entries), [entries]);
  if (series.length < 2) {
    return (
      <section className="arena-section-card rounded-2xl">
        <div className="arena-section-card-body flex min-h-[160px] items-center justify-center p-6 text-center text-sm text-muted-foreground">
          <p className="max-w-xs">
            {series.length === 0
              ? 'Sem dados ainda. Registre lançamentos para ver a evolução mensal.'
              : 'São precisos pelo menos 2 meses de dados para o gráfico.'}
          </p>
        </div>
      </section>
    );
  }

  const W = 600; const H = 200;
  const PAD_X = 32; const PAD_Y = 24;
  const innerW = W - PAD_X * 2;
  const innerH = H - PAD_Y * 2;
  const maxY = Math.max(1, ...series.flatMap((d) => [d.revenue, d.expense]));
  const xFor = (i) => series.length === 1 ? PAD_X : PAD_X + (i / (series.length - 1)) * innerW;
  const yFor = (v) => PAD_Y + innerH - (v / maxY) * innerH;
  const path = (key) => series.map((d, i) =>
    `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(d[key]).toFixed(1)}`).join(' ');
  const area = (key) => {
    const top = series.map((d, i) =>
      `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(d[key]).toFixed(1)}`).join(' ');
    const bottom = ` L ${xFor(series.length - 1).toFixed(1)} ${(PAD_Y + innerH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(PAD_Y + innerH).toFixed(1)} Z`;
    return top + bottom;
  };

  return (
    <section className="arena-section-card rounded-2xl">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title">Evolução mensal</h3>
        <p className="arena-section-card-description">Receitas e despesas ao longo do tempo</p>
      </div>
      <div className="arena-section-card-body p-6 pt-0 sm:p-7 sm:pt-0">
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-48 w-full"
            preserveAspectRatio="none"
            role="img"
            aria-label="Gráfico de evolução mensal"
          >
            <line
              x1={PAD_X} y1={PAD_Y + innerH} x2={W - PAD_X} y2={PAD_Y + innerH}
              stroke="currentColor"
              strokeWidth="1"
              className="text-border"
            />
            <path d={area('revenue')} fill="hsl(150 38% 50% / 0.18)" />
            <path d={path('revenue')} fill="none" stroke="hsl(150 38% 36%)" strokeWidth="2" />
            <path d={path('expense')} fill="none" stroke="hsl(9 62% 46%)" strokeWidth="2" strokeDasharray="4 3" />
            {series.map((d, i) => (
              <circle key={`r-${i}`} cx={xFor(i)} cy={yFor(d.revenue)} r="3" fill="hsl(150 38% 36%)" />
            ))}
            {series.map((d, i) => (
              <circle key={`e-${i}`} cx={xFor(i)} cy={yFor(d.expense)} r="3" fill="hsl(9 62% 46%)" />
            ))}
            {series.map((d, i) => {
              const [, mm] = d.ym.split('-');
              return (
                <text
                  key={`x-${i}`}
                  x={xFor(i)}
                  y={H - 6}
                  fontSize="9"
                  textAnchor="middle"
                  className="fill-muted-foreground"
                >
                  {MONTH_SHORT[Number(mm) - 1]}/{d.ym.slice(2, 4)}
                </text>
              );
            })}
            <text x={PAD_X - 4} y={PAD_Y + 4} fontSize="9" textAnchor="end" className="fill-muted-foreground">
              {brl(maxY).replace('R$', '')}
            </text>
            <text x={PAD_X - 4} y={PAD_Y + innerH} fontSize="9" textAnchor="end" className="fill-muted-foreground">
              0
            </text>
          </svg>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-sm" style={{ background: 'hsl(150 38% 36%)' }} /> Receitas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3" style={{ background: 'hsl(9 62% 46%)', borderTop: '2px dashed hsl(9 62% 46%)' }} /> Despesas
          </span>
        </div>
      </div>
    </section>
  );
}

/* ============================== Categories dialog ============================== */

function ShelterCategoriesDialog({ clubId, customCategories, onClose }) {
  const createCategory = useCreateShelterLedgerCategory(clubId);
  const updateCategory = useUpdateShelterLedgerCategory(clubId);
  const deleteCategory = useDeleteShelterLedgerCategory(clubId);
  const [newCat, setNewCat] = useState({ type: SHELTER_LEDGER_TYPE.REVENUE, label: '' });
  const [editing, setEditing] = useState(null);
  const setNewField = (key) => (e) => setNewCat((p) => ({ ...p, [key]: e.target.value }));

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await createCategory.mutateAsync(newCat);
      setNewCat({ type: SHELTER_LEDGER_TYPE.REVENUE, label: '' });
      toast.success('Categoria criada.');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível criar a categoria.');
    }
  };

  const handleUpdate = async (category) => {
    try {
      await updateCategory.mutateAsync({ categoryId: category.id, updates: { label: category.label } });
      toast.success('Categoria atualizada.');
      setEditing(null);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível atualizar.');
    }
  };

  const handleDelete = async (category) => {
    try {
      await deleteCategory.mutateAsync(category.id);
      toast.success('Categoria excluída.');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível excluir.');
    }
  };

  const byType = (type) => customCategories.filter((c) => c.type === type);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Categorias customizadas</DialogTitle>
          <DialogDescription>
            Categorias predefinidas já estão sempre disponíveis.
            Adicione categorias extras que o abrigo utiliza.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[140px] space-y-1.5">
            <Label>Tipo</Label>
            <Select
              value={newCat.type}
              onValueChange={(v) => setNewCat((p) => ({ ...p, type: v }))}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={SHELTER_LEDGER_TYPE.REVENUE}>Receita</SelectItem>
                <SelectItem value={SHELTER_LEDGER_TYPE.EXPENSE}>Despesa</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-[2] min-w-[180px] space-y-1.5">
            <Label htmlFor="sf_new_cat_label">Rótulo</Label>
            <Input
              id="sf_new_cat_label"
              value={newCat.label}
              onChange={setNewField('label')}
              maxLength={SHELTER_FINANCE_LIMITS.CATEGORY_MAX}
              placeholder="Ex.: Ração, Castração"
              required
            />
          </div>
          <Button type="submit" disabled={createCategory.isPending}>
            <Plus className="mr-1.5 h-4 w-4" /> Adicionar
          </Button>
        </form>
        <div className="mt-2 space-y-4">
          {([SHELTER_LEDGER_TYPE.REVENUE, SHELTER_LEDGER_TYPE.EXPENSE]).map((type) => (
            <div key={type}>
              <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {type === SHELTER_LEDGER_TYPE.REVENUE ? 'Receitas' : 'Despesas'} — customizadas
              </h4>
              {byType(type).length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma categoria customizada.</p>
              ) : (
                <ul className="space-y-1.5">
                  {byType(type).map((c) => (
                    <li key={c.id} className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-2 py-1.5 text-xs">
                      {editing?.id === c.id ? (
                        <>
                          <Input
                            value={editing.label}
                            onChange={(e) => setEditing((p) => ({ ...p, label: e.target.value }))}
                            maxLength={SHELTER_FINANCE_LIMITS.CATEGORY_MAX}
                            className="h-7 flex-1"
                          />
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleUpdate(editing)} aria-label="Salvar">
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditing(null)} aria-label="Cancelar">
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Badge variant="outline" className="rounded-full">{c.label}</Badge>
                          <span className="ml-auto flex">
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditing(c)} aria-label="Editar">
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDelete(c)} aria-label="Excluir">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Default export para React.lazy() (mantém named export acima para imports diretos/testes).
export default ShelterFinanceTab;
