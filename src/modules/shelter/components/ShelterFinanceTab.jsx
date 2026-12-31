/**
 * Aba "Prestação de contas" do painel do abrigo: totais do período, categorias,
 * lançamentos e, com SHELTER_ACCOUNTABILITY_V1, comprovantes, estorno, orçamento
 * e fechamento do ano. O público vê só os totais (`finance/PublicAccountsTab`).
 */
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus, Trash2, Edit2, Settings, X, Check, Download, Paperclip, Undo2, Upload, Wallet,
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
import { plural } from '@/core/utils/plural';
import { safeHttpUrl } from '@/core/lib/externalUrl';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '../domain/constants';
import { csvCell, entryYear, oldLedgerToImport } from '../domain/finance/accountability';
import {
  useAttachReceipt, useBudget, useFinanceReports, useImportMovements, useOldLedger, useReceipts,
} from '../hooks/useShelterAccountability';
import {
  AnnualReportCard, BankImportDialog, BudgetCard, ReverseDialog,
} from './finance/AccountabilityPanels';
import {
  brl, LedgerMonths, LedgerSummary, PeriodPicker, useLedgerPeriod,
} from './finance/LedgerSummary';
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
  SHELTER_FINANCE_LIMITS,
} from '../services/shelterLedgerService';

function toLocalISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  const { choice, setChoice, filtered, label } = useLedgerPeriod(entries);
  const { year } = choice;
  const [createOpen, setCreateOpen] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const { data: budget, isError: budgetError } = useBudget(clubId, year, accountability);

  const receiptByEntry = new Map(receipts.map((r) => [r.id, r]));
  const reversedIds = new Set(entries.map((e) => e.reversal_of).filter(Boolean));
  const closedYears = new Set(reports.map((r) => r.id));

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker entries={entries} choice={choice} setChoice={setChoice} />
        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Novo lançamento
            </Button>
          )}
          {canManage && accountability && (
            <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="mr-1.5 h-4 w-4" /> Importar extrato
            </Button>
          )}
          {canManage && (
            <Button size="sm" variant="outline" onClick={() => setShowCategories(true)}>
              <Settings className="mr-1.5 h-4 w-4" /> Categorias
            </Button>
          )}
          {entries.length > 0 && (
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download className="mr-1.5 h-4 w-4" /> Baixar planilha
            </Button>
          )}
        </div>
      </div>

      {canManage && <OldLedgerNotice clubId={clubId} entries={entries} closedYears={closedYears} />}

      <LedgerSummary entries={filtered} />
      <LedgerMonths entries={entries} />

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
              {plural(filtered.length, 'lançamento')} · {label}
            </p>
          </div>
          <div className="arena-section-card-body divide-y p-0">
            {filtered.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 p-3">
                <span className={cn(
                  'h-2 w-2 shrink-0 rounded-full',
                  entry.type === SHELTER_LEDGER_TYPE.REVENUE
                    ? 'bg-success'
                    : 'bg-destructive',
                )} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {entry.category}
                    {entry.note ? `: ${entry.note}` : ''}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {entry.date.split('-').reverse().join('/')}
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
                    ? 'text-success'
                    : 'text-destructive',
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
          icon={Wallet}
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
                  <SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger>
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
                  <SelectTrigger aria-label="Categoria"><SelectValue placeholder="Selecione" /></SelectTrigger>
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
                placeholder="Ex.: Conta de luz de março"
              />
              <p className="text-xs text-muted-foreground">Não escreva nome nem CPF: valor, categoria e observação são públicos.</p>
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
                <p className="text-xs text-muted-foreground">Visível só para a equipe financeira.</p>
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

/** Só aparece para o abrigo que lançou na aba antiga, que o público não via. */
function OldLedgerNotice({ clubId, entries, closedYears }) {
  const { data: old = [] } = useOldLedger(clubId);
  const importOld = useImportMovements(clubId);
  const confirm = useConfirm();
  const missing = oldLedgerToImport(old, entries, closedYears);
  if (!missing.length) return null;

  const bring = async () => {
    if (!(await confirm({
      title: `Trazer ${plural(missing.length, 'lançamento')} para cá?`,
      description: 'Eles passam a contar nos totais que o público vê na página do abrigo. Se você já lançou os mesmos valores aqui, eles vão aparecer duas vezes.',
      confirmLabel: 'Trazer',
    }))) return;
    try {
      await importOld.mutateAsync(missing);
      toast.success('Lançamentos trazidos.');
    } catch (err) {
      toast.error(err.message || 'Não foi possível trazer os lançamentos.');
    }
  };

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
      <p className="min-w-0 flex-[1_1_14rem]">
        <strong>{plural(missing.length, 'lançamento está', 'lançamentos estão')} na prestação de contas antiga.</strong>{' '}
        As duas viraram uma só: esta, que também aparece na página do abrigo.
      </p>
      <Button size="sm" variant="outline" onClick={bring} disabled={importOld.isPending}>
        {importOld.isPending ? 'Trazendo...' : 'Trazer para cá'}
      </Button>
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
          <DialogTitle>Categorias do abrigo</DialogTitle>
          <DialogDescription>
            As categorias comuns já aparecem na lista. Crie aqui só as que faltam.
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
            <Label htmlFor="sf_new_cat_label">Nome</Label>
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
                {type === SHELTER_LEDGER_TYPE.REVENUE ? 'Receitas' : 'Despesas'}
              </h4>
              {byType(type).length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma categoria criada.</p>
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
