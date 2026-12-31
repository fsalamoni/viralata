/**
 * Painéis da prestação de contas completa (flag SHELTER_ACCOUNTABILITY_V1):
 * orçamento, relatório anual, importação de extrato e estorno.
 */
import React, { useState } from 'react';
import { toast } from 'sonner';
import { Lock, LockOpen, Pencil, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { useConfirm } from '@/components/ui/confirm-provider';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  ACCOUNTABILITY_LIMITS, OPINION_LABELS, compareBudget, entryYear, reportHtml,
} from '../../domain/finance/accountability';
import { decodeBankFile, parseBankStatement } from '../../domain/finance/bankStatement';
import { markImported } from '../../services/shelterAccountabilityService';
import {
  useCloseYear, useGiveOpinion, useImportMovements, useReopenYear, useReverseEntry, useSaveBudget,
} from '../../hooks/useShelterAccountability';
import { plural } from '@/core/utils/plural';

const brl = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const TYPES = [['revenue', 'Receitas'], ['expense', 'Despesas']];

/** Executa a mutação e avisa o resultado; devolve se deu certo. */
async function run(mutation, vars, success) {
  try {
    await mutation.mutateAsync(vars);
    toast.success(success);
    return true;
  } catch (err) {
    toast.error(err?.code === 'permission-denied'
      ? 'Sem permissão, ou o ano já está fechado.'
      : err?.message || 'Não foi possível concluir.');
    return false;
  }
}

/* ============================== Orçamento ============================== */

export function BudgetCard({ clubId, year, budget, entries, categories, canManage, closed }) {
  const [editing, setEditing] = useState(null);
  const save = useSaveBudget(clubId);
  const compared = compareBudget(entries.filter((e) => entryYear(e) === String(year)), budget);
  const hasBudget = TYPES.some(([t]) => Object.keys(budget?.[t] || {}).length);

  const submit = async (e) => {
    e.preventDefault();
    if (await run(save, { year, budget: editing }, 'Orçamento salvo.')) setEditing(null);
  };

  return (
    <section className="arena-section-card rounded-2xl">
      <div className="arena-section-card-header flex flex-wrap items-start sm:items-center justify-between gap-2">
        <div>
          <h3 className="arena-section-card-title">Orçamento de {year}</h3>
          <p className="arena-section-card-description">Quanto o abrigo previu e quanto já realizou</p>
        </div>
        {canManage && !closed && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditing({ revenue: { ...budget?.revenue }, expense: { ...budget?.expense } })}
          >
            <Pencil className="mr-1.5 h-4 w-4" /> {hasBudget ? 'Editar' : 'Definir orçamento'}
          </Button>
        )}
      </div>
      <div className="arena-section-card-body px-6 pb-6 pt-4">
        {!hasBudget ? (
          <p className="text-sm text-muted-foreground">Nenhum orçamento definido para este ano.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {TYPES.map(([type, title]) => (
              <div key={type} className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="py-1 font-medium">{title}</th>
                      <th className="py-1 pl-3 text-right font-medium">Previsto</th>
                      <th className="py-1 pl-3 text-right font-medium">Realizado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compared[type].map((r) => {
                      const over = type === 'expense' && r.actual > r.planned;
                      return (
                        <tr key={r.label} className="border-t">
                          <td className="py-1.5">{r.label}</td>
                          <td className="py-1.5 pl-3 text-right">{r.planned ? brl(r.planned) : 'Não previsto'}</td>
                          <td className={`py-1.5 pl-3 text-right font-medium ${over ? 'text-destructive' : ''}`}>
                            {brl(r.actual)}{over && <span className="sr-only"> (acima do previsto)</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Orçamento de {year}</DialogTitle>
            <DialogDescription>Valor previsto para o ano inteiro. Deixe em branco o que não se aplica.</DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={submit} className="space-y-5">
              {TYPES.map(([type, title]) => (
                <fieldset key={type} className="space-y-2">
                  <legend className="text-sm font-semibold">{title}</legend>
                  {[...new Set([...categories[type], ...Object.keys(editing[type])])].map((label) => (
                    <div key={label} className="flex items-center justify-between gap-3">
                      <Label htmlFor={`budget-${type}-${label}`} className="font-normal">{label}</Label>
                      <Input
                        id={`budget-${type}-${label}`}
                        type="number"
                        min="0"
                        step="0.01"
                        className="w-36"
                        value={editing[type][label] ?? ''}
                        onChange={(e) => {
                          const { value } = e.target;
                          setEditing((p) => ({ ...p, [type]: { ...p[type], [label]: value } }));
                        }}
                      />
                    </div>
                  ))}
                </fieldset>
              ))}
              <DialogFooter>
                <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar orçamento'}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ============================== Relatório anual ============================== */

function printReport(report, clubName) {
  const url = URL.createObjectURL(new Blob([reportHtml(report, clubName)], { type: 'text/html;charset=utf-8' }));
  const win = window.open(url, '_blank');
  if (!win) toast.error('O navegador bloqueou a janela do relatório. Permita pop-ups e tente de novo.');
  win?.addEventListener('load', () => win.print());
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function AnnualReportCard({ clubId, clubName, year, report, canManage, canClose }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const close = useCloseYear(clubId);
  const reopen = useReopenYear(clubId);
  const giveOpinion = useGiveOpinion(clubId);
  const [dialog, setDialog] = useState(null); // 'close' | 'opinion'
  const [text, setText] = useState('');
  const [opinion, setOpinion] = useState('');
  const ended = Number(year) < new Date().getFullYear();
  const open = (name) => { setText(''); setOpinion(''); setDialog(name); };

  const submit = async (e) => {
    e.preventDefault();
    const ok = dialog === 'close'
      ? await run(close, { year, notes: text }, `Ano de ${year} fechado.`)
      : await run(giveOpinion, { year, opinion, text }, 'Parecer registrado.');
    if (ok) setDialog(null);
  };

  const handleReopen = async () => {
    const ok = await confirm({
      title: `Reabrir ${year}?`,
      description: 'O relatório fechado é descartado e os lançamentos do ano voltam a aceitar mudanças. A reabertura fica registrada.',
      confirmLabel: 'Reabrir',
    });
    if (ok) await run(reopen, year, `Ano de ${year} reaberto.`);
  };

  return (
    <section className="arena-section-card rounded-2xl">
      <div className="arena-section-card-header flex flex-wrap items-start sm:items-center justify-between gap-2">
        <div>
          <h3 className="arena-section-card-title">Relatório de {year}</h3>
          <p className="arena-section-card-description">
            {report
              ? `Fechado por ${report.closed_by_name} em ${new Date(report.closed_at_ms).toLocaleDateString('pt-BR')}`
              : 'Fechar o ano grava os totais e trava os lançamentos'}
          </p>
        </div>
        {report && <Badge variant="outline"><Lock className="mr-1 h-3 w-3" /> Ano fechado</Badge>}
      </div>
      <div className="arena-section-card-body space-y-4 px-6 pb-6 pt-4 text-sm">
        {!report && !ended && (
          <p className="text-muted-foreground">O fechamento fica disponível quando o ano terminar.</p>
        )}
        {report && (
          <>
            <p>
              Receitas {brl(report.revenue_total)}, despesas {brl(report.expense_total)}, saldo{' '}
              <strong>{brl(report.balance)}</strong>. Despesas com comprovante: {report.expenses_with_receipt} de {report.expenses_count}.
            </p>
            {report.notes && <p className="whitespace-pre-wrap text-muted-foreground">{report.notes}</p>}
            {report.opinion ? (
              <div className="rounded-xl border p-3">
                <strong>{OPINION_LABELS[report.opinion]}</strong>
                {report.opinion_text && <p className="mt-1 whitespace-pre-wrap">{report.opinion_text}</p>}
                <p className="mt-1 text-xs text-muted-foreground">Parecer de {report.opinion_by_name}</p>
              </div>
            ) : (
              <p className="text-muted-foreground">
                Sem parecer. Outra pessoa da equipe com permissão de finanças, como alguém do conselho fiscal, pode registrar.
              </p>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {report && (
            <Button size="sm" variant="outline" onClick={() => printReport(report, clubName)}>
              <Printer className="mr-1.5 h-4 w-4" /> Imprimir ou salvar em PDF
            </Button>
          )}
          {report && !report.opinion && canManage && user?.uid !== report.closed_by && (
            <Button size="sm" onClick={() => open('opinion')}>Registrar parecer</Button>
          )}
          {report && !report.opinion && canClose && (
            <Button size="sm" variant="ghost" onClick={handleReopen} disabled={reopen.isPending}>
              <LockOpen className="mr-1.5 h-4 w-4" /> Reabrir ano
            </Button>
          )}
          {!report && ended && canClose && (
            <Button size="sm" onClick={() => open('close')}><Lock className="mr-1.5 h-4 w-4" /> Fechar {year}</Button>
          )}
        </div>
      </div>

      <Dialog open={!!dialog} onOpenChange={(v) => !v && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog === 'close' ? `Fechar ${year}` : `Parecer sobre ${year}`}</DialogTitle>
            <DialogDescription>
              {dialog === 'close'
                ? 'Depois de fechado, o ano não aceita novos lançamentos, estornos nem comprovantes.'
                : 'O parecer não pode ser alterado e impede reabrir o ano.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            {dialog === 'opinion' && (
              <div className="space-y-2">
                <Label htmlFor="opinion">Parecer *</Label>
                <Select value={opinion} onValueChange={setOpinion}>
                  <SelectTrigger id="opinion"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(OPINION_LABELS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="report-text">{dialog === 'close' ? 'Observações' : 'Justificativa'}</Label>
              <Textarea
                id="report-text"
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={ACCOUNTABILITY_LIMITS.NOTES_MAX}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={close.isPending || giveOpinion.isPending || (dialog === 'opinion' && !opinion)}>
                {dialog === 'close' ? 'Fechar o ano' : 'Registrar parecer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ============================== Extrato ============================== */

export function BankImportDialog({ clubId, entries, categories, closedYears, onClose }) {
  const importMovements = useImportMovements(clubId);
  const [rows, setRows] = useState(null);
  const [errors, setErrors] = useState([]);
  const patch = (id, change) => setRows((p) => p.map((r) => (r.id === id ? { ...r, ...change } : r)));
  // Depois de uma falha no meio, `entries` já traz os lotes gravados: tentar de
  // novo envia só o que falta.
  const saved = new Set(entries.map((e) => e.id));
  const selected = (rows || []).filter((r) => r.selected && !saved.has(r.id));

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseBankStatement(decodeBankFile(await file.arrayBuffer()));
      const marked = await markImported(clubId, parsed.rows, entries);
      const seen = new Set();
      setErrors(parsed.errors);
      setRows(marked.filter((r) => !seen.has(r.id) && seen.add(r.id)).map((r) => {
        const problem = r.duplicate ? 'Já importado' : closedYears.has(entryYear(r)) ? 'Ano fechado' : '';
        return { ...r, problem, selected: !problem, category: 'Outros', note: '' };
      }));
    } catch {
      toast.error('Não foi possível ler o arquivo.');
    }
  };

  const submit = async () => {
    if (await run(importMovements, selected, `${plural(selected.length, 'lançamento importado', 'lançamentos importados')}.`)) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Importar extrato do banco</DialogTitle>
          <DialogDescription>
            Aceita OFX ou CSV. O arquivo é lido neste aparelho e não é enviado. O texto do banco aparece só para
            conferência e não é salvo, porque os lançamentos são públicos e ele pode trazer nome ou CPF de quem doou.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="bank-file">Arquivo do extrato</Label>
          <Input id="bank-file" type="file" accept=".ofx,.csv,.txt" onChange={handleFile} />
        </div>
        {errors.length > 0 && (
          <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
            {errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}
            {errors.length > 5 && <li>E mais {errors.length - 5}.</li>}
          </ul>
        )}
        {rows?.length === 0 && errors.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum movimento encontrado no arquivo.</p>
        )}
        {rows?.length > 0 && (
          <ul className="divide-y rounded-xl border">
            {rows.map((r) => (
              <li key={r.id} className="space-y-2 p-3 text-sm">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4"
                    checked={r.selected}
                    disabled={!!r.problem}
                    onChange={(e) => patch(r.id, { selected: e.target.checked })}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{r.bank_text || 'Movimento sem descrição'}</span>
                    <span className="text-xs text-muted-foreground">
                      {r.date.split('-').reverse().join('/')}{r.problem && ` · ${r.problem}`}
                    </span>
                  </span>
                  <strong className="shrink-0">{r.type === 'revenue' ? '+' : '-'}{brl(r.value)}</strong>
                </label>
                {r.selected && (
                  <div className="grid gap-2 pl-7 sm:grid-cols-2">
                    <Select value={r.category} onValueChange={(v) => patch(r.id, { category: v })}>
                      <SelectTrigger aria-label="Categoria"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {categories[r.type].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input
                      aria-label="Observação pública"
                      placeholder="Observação pública (opcional)"
                      value={r.note}
                      maxLength={300}
                      onChange={(e) => patch(r.id, { note: e.target.value })}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit} disabled={!selected.length || importMovements.isPending}>
            {importMovements.isPending ? 'Importando…' : `Importar ${selected.length}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ============================== Estorno ============================== */

export function ReverseDialog({ clubId, entry, date, onClose }) {
  const reverse = useReverseEntry(clubId);
  const [reason, setReason] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (await run(reverse, { entry, date, reason }, 'Lançamento estornado.')) onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Estornar lançamento</DialogTitle>
          <DialogDescription>
            {entry.category}, {brl(entry.value)}. O lançamento continua na lista e um estorno anula o valor em{' '}
            {date.split('-').reverse().join('/')}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reverse-reason">Motivo (visível ao público) *</Label>
            <Input id="reverse-reason" value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={280} required />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={reverse.isPending || reason.trim().length < 3}>
              {reverse.isPending ? 'Estornando…' : 'Estornar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
