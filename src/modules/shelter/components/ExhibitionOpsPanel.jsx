/**
 * Preparativos da feira, cada parte recolhida até alguém precisar: tarefas,
 * itens e custos, atendimentos de saúde, interessados e anotações. Tudo no campo
 * `ops` do documento da feira (`exhibitionOpsService`).
 */
import { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { plural } from '@/core/utils/plural';
import { useExhibitionOps } from '@/modules/shelter/hooks/useExhibitionOps';
import {
  ADOPTION_STAGE_LABELS, HEALTH_TASK_STATUS_LABELS, HEALTH_TASK_TYPE_LABELS, LOGISTICS_CATEGORY_LABELS, LOGISTICS_STATUS_LABELS,
} from '@/modules/shelter/domain/engagement/exhibitionOps';
import { computeExhibitionOpsSummary, getOps, sortAdoptionEntries } from '@/modules/shelter/domain/engagement/exhibitionOpsView';
import { useExhibitionAnimals } from './ExhibitionPets';
import { Choice, Field, run } from './operations/shared';

const brl = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function Fold({ title, summary, children }) {
  return (
    <details className="arena-section-card group rounded-2xl">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{title}</span>
          <span className="block text-sm text-muted-foreground">{summary}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-border p-4 sm:p-6">{children}</div>
    </details>
  );
}

function RemoveButton({ label, onRemove }) {
  return (
    <Button
      size="icon" variant="ghost" className="shrink-0 text-muted-foreground" aria-label={`Excluir ${label}`}
      onClick={async () => { if (await confirmDialog({ title: `Excluir ${label}?`, confirmLabel: 'Excluir' })) onRemove(); }}
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}

/** `rows`: `[{ id, title, text, status }]`. */
function StatusList({ rows, statuses, editable, onStatus, onRemove }) {
  if (!rows.length) return null;
  return (
    <ul className="divide-y divide-border">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-2 py-3 first:pt-0">
          <div className="min-w-0 flex-[1_1_10rem]">
            <p className="text-sm font-medium text-foreground">{r.title}</p>
            {r.text && <p className="text-sm text-muted-foreground">{r.text}</p>}
          </div>
          {editable ? (
            <div className="flex items-center gap-1">
              <div className="w-40" role="group" aria-label={`Situação de ${r.title}`}>
                <Choice value={r.status} onChange={(v) => onStatus(r.id, v)} options={Object.entries(statuses)} />
              </div>
              <RemoveButton label={r.title} onRemove={() => onRemove(r.id)} />
            </div>
          ) : <p className="text-sm text-muted-foreground">{statuses[r.status]}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Campos e um botão "Adicionar"; limpa depois de salvar. */
function AddForm({ initial, pending, onAdd, children }) {
  const [form, setForm] = useState(initial);
  return (
    <form
      className="grid items-end gap-3 rounded-2xl bg-muted/50 p-4 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]"
      onSubmit={async (e) => { e.preventDefault(); if (await onAdd(form)) setForm(initial); }}
    >
      {children(form, (patch) => setForm((f) => ({ ...f, ...patch })))}
      <Button type="submit" variant="outline" disabled={pending}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Adicionar</Button>
    </form>
  );
}

function Notes({ planning, ops, actor, editable }) {
  const [form, setForm] = useState({
    venue_notes: planning.venue_notes, structure_notes: planning.structure_notes,
    budget_total: planning.budget_total ? String(planning.budget_total) : '', budget_notes: planning.budget_notes,
  });
  const field = (key) => ({ id: `ops-${key}`, value: form[key], disabled: !editable, onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(ops.updatePlanning, { input: form, actor }, 'Anotações salvas.'); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="ops-venue_notes" label="Sobre o local"><Textarea rows={2} maxLength={1000} placeholder="Autorização, contato, estacionamento" {...field('venue_notes')} /></Field>
        <Field id="ops-structure_notes" label="O que montar"><Textarea rows={2} maxLength={1000} placeholder="Tendas, mesas, cercados" {...field('structure_notes')} /></Field>
        <Field id="ops-budget_total" label="Quanto dá para gastar (R$)"><Input type="number" min="0" step="0.01" inputMode="decimal" {...field('budget_total')} /></Field>
        <Field id="ops-budget_notes" label="De onde vem o dinheiro"><Input maxLength={1000} placeholder="Doações, patrocínio, rateio" {...field('budget_notes')} /></Field>
      </div>
      {editable && <Button type="submit" disabled={ops.updatePlanning.isPending}>Salvar anotações</Button>}
    </form>
  );
}

export function ExhibitionOpsPanel({ clubId, exhibition, actor, editable }) {
  const ops = useExhibitionOps(clubId, exhibition.id);
  const { animals } = useExhibitionAnimals(clubId, exhibition);
  const data = getOps(exhibition);
  const summary = computeExhibitionOpsSummary(exhibition);
  const { checklist } = data.planning;
  const petNames = <datalist id="ops-pets">{animals.map((a) => <option key={a.pet_id} value={a.name} />)}</datalist>;
  const notes = [data.planning.venue_notes, data.planning.structure_notes, data.planning.budget_notes].filter(Boolean).length;

  return (
    <section className="space-y-3" aria-labelledby="ops-title">
      <div>
        <h3 id="ops-title" className="text-lg font-semibold text-foreground">Preparativos</h3>
        <p className="text-sm text-muted-foreground">Use só o que ajudar. Nada disto aparece para o público.</p>
      </div>
      {petNames}

      <Fold title="Tarefas" summary={checklist.length ? `${summary.checklist.done} de ${checklist.length} feitas` : 'O que precisa estar pronto antes do dia'}>
        {checklist.length > 0 && (
          <ul className="divide-y divide-border">
            {checklist.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-1">
                <Checkbox
                  id={`chk-${item.id}`} checked={item.done === true} disabled={!editable}
                  onCheckedChange={() => run(ops.toggleChecklistItem, { itemId: item.id, done: !item.done, actor })}
                />
                <label htmlFor={`chk-${item.id}`} className={`flex min-h-11 flex-1 cursor-pointer items-center text-sm ${item.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{item.label}</label>
                {editable && <RemoveButton label={item.label} onRemove={() => run(ops.removeChecklistItem, { itemId: item.id, actor })} />}
              </li>
            ))}
          </ul>
        )}
        {editable && (
          <AddForm initial={{ label: '' }} pending={ops.addChecklistItem.isPending} onAdd={(f) => run(ops.addChecklistItem, { label: f.label, actor })}>
            {(f, set) => (
              <Field id="ops-task" label="Nova tarefa">
                <Input id="ops-task" required maxLength={200} value={f.label} onChange={(e) => set({ label: e.target.value })} placeholder="Ex.: pedir autorização da praça" />
              </Field>
            )}
          </AddForm>
        )}
      </Fold>

      <Fold
        title="Itens e custos"
        summary={summary.logistics.count
          ? [plural(summary.logistics.count, 'item', 'itens'), `${brl(summary.logistics.cost_total)}${data.planning.budget_total ? ` de ${brl(data.planning.budget_total)}` : ''}`].join(', ')
          : 'Transporte, comida, água, tendas'}
      >
        <StatusList
          rows={data.logistics.map((i) => ({ id: i.id, title: i.label, text: [LOGISTICS_CATEGORY_LABELS[i.category], i.cost > 0 && brl(i.cost)].filter(Boolean).join(', '), status: i.status }))}
          statuses={LOGISTICS_STATUS_LABELS} editable={editable}
          onStatus={(itemId, status) => run(ops.updateLogisticsItem, { itemId, patch: { status }, actor })}
          onRemove={(itemId) => run(ops.removeLogisticsItem, { itemId, actor })}
        />
        {editable && (
          <AddForm initial={{ category: 'transport', label: '', cost: '' }} pending={ops.addLogisticsItem.isPending} onAdd={(f) => run(ops.addLogisticsItem, { input: f, actor })}>
            {(f, set) => (
              <>
                <Field id="ops-item" label="Item"><Input id="ops-item" required maxLength={200} value={f.label} onChange={(e) => set({ label: e.target.value })} placeholder="Ex.: van para 10 animais" /></Field>
                <Field id="ops-category" label="Tipo"><Choice id="ops-category" value={f.category} onChange={(category) => set({ category })} options={Object.entries(LOGISTICS_CATEGORY_LABELS)} /></Field>
                <Field id="ops-cost" label="Custo (R$)"><Input id="ops-cost" type="number" min="0" step="0.01" inputMode="decimal" value={f.cost} onChange={(e) => set({ cost: e.target.value })} /></Field>
              </>
            )}
          </AddForm>
        )}
      </Fold>

      <Fold title="Atendimentos de saúde" summary={summary.health.count ? `${summary.health.done} de ${summary.health.count} feitos` : 'Vacinas, castrações e consultas para o dia'}>
        <StatusList
          rows={data.health.map((t) => ({ id: t.id, title: t.pet_name || 'Sem nome', text: HEALTH_TASK_TYPE_LABELS[t.type], status: t.status }))}
          statuses={HEALTH_TASK_STATUS_LABELS} editable={editable}
          onStatus={(itemId, status) => run(ops.updateHealthTask, { itemId, patch: { status }, actor })}
          onRemove={(itemId) => run(ops.removeHealthTask, { itemId, actor })}
        />
        {editable && (
          <AddForm initial={{ pet_name: '', type: 'vaccine' }} pending={ops.addHealthTask.isPending} onAdd={(f) => run(ops.addHealthTask, { input: f, actor })}>
            {(f, set) => (
              <>
                <Field id="ops-health-pet" label="Animal"><Input id="ops-health-pet" list="ops-pets" required maxLength={200} value={f.pet_name} onChange={(e) => set({ pet_name: e.target.value })} /></Field>
                <Field id="ops-health-type" label="Atendimento"><Choice id="ops-health-type" value={f.type} onChange={(type) => set({ type })} options={Object.entries(HEALTH_TASK_TYPE_LABELS)} /></Field>
              </>
            )}
          </AddForm>
        )}
      </Fold>

      <Fold title="Interessados em adotar" summary={summary.adoption.count ? plural(summary.adoption.count, 'pessoa') : 'Anote quem gostou de um animal para não perder o contato'}>
        <StatusList
          rows={sortAdoptionEntries(exhibition).map((e) => ({ id: e.id, title: e.applicant_name, text: [e.pet_name && `Quer adotar ${e.pet_name}`, e.applicant_contact].filter(Boolean).join(', '), status: e.stage }))}
          statuses={ADOPTION_STAGE_LABELS} editable={editable}
          onStatus={(itemId, stage) => run(ops.updateAdoptionEntry, { itemId, patch: { stage }, actor })}
          onRemove={(itemId) => run(ops.removeAdoptionEntry, { itemId, actor })}
        />
        {editable && (
          <AddForm initial={{ applicant_name: '', applicant_contact: '', pet_name: '' }} pending={ops.addAdoptionEntry.isPending} onAdd={(f) => run(ops.addAdoptionEntry, { input: f, actor })}>
            {(f, set) => (
              <>
                <Field id="ops-person" label="Nome"><Input id="ops-person" required maxLength={200} value={f.applicant_name} onChange={(e) => set({ applicant_name: e.target.value })} /></Field>
                <Field id="ops-contact" label="Telefone ou e-mail"><Input id="ops-contact" maxLength={200} value={f.applicant_contact} onChange={(e) => set({ applicant_contact: e.target.value })} /></Field>
                <Field id="ops-wants" label="Animal"><Input id="ops-wants" list="ops-pets" maxLength={200} value={f.pet_name} onChange={(e) => set({ pet_name: e.target.value })} /></Field>
              </>
            )}
          </AddForm>
        )}
      </Fold>

      <Fold title="Anotações e orçamento" summary={notes || data.planning.budget_total ? [notes && plural(notes, 'anotação', 'anotações'), data.planning.budget_total > 0 && `${brl(data.planning.budget_total)} para gastar`].filter(Boolean).join(', ') : 'Local, estrutura e de onde vem o dinheiro'}>
        <Notes planning={data.planning} ops={ops} actor={actor} editable={editable} />
      </Fold>
    </section>
  );
}
