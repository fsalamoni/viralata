/** Patrimônio: o que o abrigo tem, com quem está e quando volta. */
import React, { useState } from 'react';
import { Package, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  ASSET_CATEGORIES, ASSET_CONDITION_LABEL, assetState,
} from '../../domain/operational/assets';
import { formatDay } from '../../domain/operational/routines';
import { centsToInput, formatBRL, toCents } from '../../domain/store/products';
import { useFosterPeople } from '../../hooks/useFosters';
import {
  useDeleteAsset, useLendAsset, useRetireAsset, useReturnAsset, useSaveAsset,
} from '../../hooks/useShelterOperations';
import { Choice, Field, Section, run } from './shared';

const OTHER = 'other';
const CONDITIONS = Object.entries(ASSET_CONDITION_LABEL);

function FormDialog({ title, description, submitLabel, pending, onSubmit, onClose, children }) {
  return (
    <Dialog open onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="space-y-4">
          {children}
          <DialogFooter><Button type="submit" disabled={pending}>{pending ? 'Salvando…' : submitLabel}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssetForm({ clubId, asset, onClose }) {
  const save = useSaveAsset(clubId);
  const [form, setForm] = useState({
    name: '', category: ASSET_CATEGORIES[0], condition: 'good', code: '', location: '', notes: '', ...asset,
    quantity: String(asset?.quantity || 1),
    value: asset?.value_cents ? centsToInput(asset.value_cents) : '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const submit = async () => {
    const { value, ...rest } = form;
    const input = { ...rest, quantity: Number(form.quantity), value_cents: toCents(value) };
    if (await run(save, { asset, input }, 'Bem salvo.')) onClose();
  };

  return (
    <FormDialog
      title={asset ? 'Editar bem' : 'Novo bem'}
      description="Itens iguais ficam em um cadastro só, com a quantidade."
      submitLabel="Salvar bem" pending={save.isPending} onSubmit={submit} onClose={onClose}
    >
      <Field id="as-name" label="Nome">
        <Input id="as-name" required minLength={2} maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Caixa de transporte média" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="as-category" label="Categoria">
          <Choice id="as-category" value={form.category} onChange={(category) => set({ category })} options={ASSET_CATEGORIES.map((c) => [c, c])} />
        </Field>
        <Field id="as-quantity" label="Quantidade">
          <Input id="as-quantity" type="number" inputMode="numeric" required min={1} max={1000} value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} />
        </Field>
        <Field id="as-condition" label="Estado">
          <Choice id="as-condition" value={form.condition} onChange={(condition) => set({ condition })} options={CONDITIONS} />
        </Field>
        <Field id="as-location" label="Onde fica">
          <Input id="as-location" maxLength={80} value={form.location} onChange={(e) => set({ location: e.target.value })} placeholder="Ex.: depósito" />
        </Field>
        <Field id="as-value" label="Valor total (R$)">
          <Input id="as-value" inputMode="decimal" value={form.value} onChange={(e) => set({ value: e.target.value })} placeholder="Ex.: 350,00" />
        </Field>
        <Field id="as-code" label="Número de patrimônio">
          <Input id="as-code" maxLength={30} value={form.code} onChange={(e) => set({ code: e.target.value })} />
        </Field>
      </div>
      <Field id="as-notes" label="Observação">
        <Textarea id="as-notes" rows={2} maxLength={300} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </FormDialog>
  );
}

function LoanForm({ clubId, asset, today, onClose }) {
  const lend = useLendAsset(clubId);
  const { people } = useFosterPeople(clubId);
  const [form, setForm] = useState({ who: '', name: '', quantity: '1', due_at: '', note: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { available } = assetState(asset, today);
  // Lares primeiro: são quem mais leva coisas do abrigo.
  const options = [...people].sort((a, b) => Number(b.offered) - Number(a.offered))
    .map((p) => [p.uid, p.offered ? `${p.name} (lar temporário)` : p.name]);
  const other = options.length === 0 || form.who === OTHER;

  const submit = async () => {
    const person = people.find((p) => p.uid === form.who);
    const input = {
      borrower_uid: person?.uid || null,
      borrower_name: person?.name || (other ? form.name : ''),
      quantity: Number(form.quantity),
      due_at: form.due_at,
      note: form.note,
    };
    if (await run(lend, { asset, input }, 'Empréstimo registrado.')) onClose();
  };

  return (
    <FormDialog
      title={`Emprestar: ${asset.name}`} description={`Disponível agora: ${available}.`}
      submitLabel="Emprestar" pending={lend.isPending} onSubmit={submit} onClose={onClose}
    >
      {options.length > 0 && (
        <Field id="ln-who" label="Para quem">
          <Choice id="ln-who" value={form.who} onChange={(who) => set({ who })} options={[...options, [OTHER, 'Outra pessoa ou entidade']]} />
        </Field>
      )}
      {other && (
        <Field id="ln-name" label="Nome de quem vai receber">
          <Input id="ln-name" required minLength={2} maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {available > 1 && (
          <Field id="ln-quantity" label="Quantidade">
            <Input id="ln-quantity" type="number" inputMode="numeric" required min={1} max={available} value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} />
          </Field>
        )}
        <Field id="ln-due" label="Devolver até" hint="Vazio: sem data, enquanto durar o acolhimento.">
          <Input id="ln-due" type="date" min={today} value={form.due_at} onChange={(e) => set({ due_at: e.target.value })} />
        </Field>
      </div>
      <Field id="ln-note" label="Observação">
        <Input id="ln-note" maxLength={200} value={form.note} onChange={(e) => set({ note: e.target.value })} />
      </Field>
    </FormDialog>
  );
}

function ReturnForm({ clubId, asset, loan, onClose }) {
  const giveBack = useReturnAsset(clubId);
  const [form, setForm] = useState({ condition: asset.condition, note: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  return (
    <FormDialog
      title={`Devolução: ${asset.name}`} description={`${loan.quantity} com ${loan.borrower_name}, desde ${formatDay(loan.out_at)}.`}
      submitLabel="Registrar devolução" pending={giveBack.isPending} onClose={onClose}
      onSubmit={async () => { if (await run(giveBack, { asset, loanId: loan.id, input: form }, 'Devolução registrada.')) onClose(); }}
    >
      <Field id="rt-condition" label="Voltou em que estado">
        <Choice id="rt-condition" value={form.condition} onChange={(condition) => set({ condition })} options={CONDITIONS} />
      </Field>
      <Field id="rt-note" label="Observação">
        <Input id="rt-note" maxLength={200} value={form.note} onChange={(e) => set({ note: e.target.value })} />
      </Field>
    </FormDialog>
  );
}

function AssetDetails({ clubId, asset, today, isAdmin, onEdit, onClose }) {
  const retire = useRetireAsset(clubId);
  const remove = useDeleteAsset(clubId);
  const confirm = useConfirm();
  const { retired } = assetState(asset, today);
  const returned = (asset.loans || []).filter((l) => l.returned_at);
  const facts = [
    ['Categoria', asset.category],
    ['Estado', ASSET_CONDITION_LABEL[asset.condition]],
    ['Onde fica', asset.location],
    ['Valor total', asset.value_cents > 0 && formatBRL(asset.value_cents)],
    ['Número de patrimônio', asset.code],
  ].filter(([, v]) => v);

  const handleRetire = async () => {
    const ok = retired || await confirm({
      title: `Dar baixa em "${asset.name}"?`,
      description: 'Use quando o bem foi vendido, doado, perdido ou quebrou. Ele sai da lista, mas o histórico fica.',
      confirmLabel: 'Dar baixa',
    });
    if (ok && await run(retire, { asset, retired: !retired }, retired ? 'Bem de volta à lista.' : 'Baixa registrada.')) onClose();
  };
  const handleDelete = async () => {
    const ok = await confirm({
      title: `Excluir "${asset.name}"?`,
      description: 'Use só para cadastro feito por engano: o histórico de empréstimos também some. Não dá para desfazer.',
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (ok && await run(remove, asset, 'Bem excluído.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{asset.name}</DialogTitle>
          <DialogDescription>{asset.notes || `Quantidade: ${asset.quantity}`}</DialogDescription>
        </DialogHeader>
        <dl className="divide-y text-sm">
          {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd></div>)}
        </dl>
        <div>
          <h4 className="mb-1 text-sm font-medium">Já devolvidos</h4>
          {returned.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum ainda.</p> : (
            <ul className="divide-y text-sm">
              {returned.map((l) => (
                <li key={l.id} className="py-2">
                  {l.quantity} com {l.borrower_name}
                  <span className="block text-xs text-muted-foreground">
                    {formatDay(l.out_at)} a {formatDay(l.returned_at)}, voltou {ASSET_CONDITION_LABEL[l.return_condition].toLowerCase()}{l.return_note && `: ${l.return_note}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <DialogFooter className="gap-2">
          {isAdmin && <Button variant="ghost" onClick={handleDelete} disabled={remove.isPending}><Trash2 className="mr-1.5 h-4 w-4" /> Excluir</Button>}
          <Button variant="ghost" onClick={handleRetire} disabled={retire.isPending}>{retired ? 'Desfazer a baixa' : 'Dar baixa'}</Button>
          <Button variant="outline" onClick={onEdit}><Pencil className="mr-1.5 h-4 w-4" /> Editar bem</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AssetRow({ asset, state, today, onOpen, onLend, onReturn }) {
  return (
    <li className="py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium underline-offset-4 hover:underline">{asset.name}</span>
            <span className="text-sm">{state.retired ? asset.quantity : <><strong>{state.available}</strong> de {asset.quantity} no abrigo</>}</span>
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {[asset.category, asset.location].filter(Boolean).join(' · ')}
            {asset.condition === 'damaged' && <Badge variant="destructive">Danificado</Badge>}
            {state.retired && <Badge variant="outline">Baixado</Badge>}
          </span>
        </button>
        {state.available > 0 && <Button size="sm" variant="outline" aria-label={`Emprestar ${asset.name}`} onClick={onLend}>Emprestar</Button>}
      </div>
      {state.open.length > 0 && (
        <ul className="mt-2 space-y-2 rounded-xl bg-muted/50 p-3 text-sm">
          {state.open.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                {l.quantity} com <strong>{l.borrower_name}</strong>
                <span className={`block text-xs ${l.due_at && l.due_at < today ? 'font-medium text-destructive' : 'text-muted-foreground'}`}>
                  {l.due_at ? `${l.due_at < today ? 'Devia ter voltado' : 'Volta até'} ${formatDay(l.due_at)}` : `Desde ${formatDay(l.out_at)}, sem data para voltar`}
                </span>
              </span>
              <Button size="sm" variant="outline" className="shrink-0" aria-label={`Devolvido: ${asset.name}, ${l.borrower_name}`} onClick={() => onReturn(l.id)}>
                <Undo2 className="mr-1 h-4 w-4" /> Devolvido
              </Button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function AssetsPanel({ clubId, assets, today, isAdmin }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [dialog, setDialog] = useState(null); // { type: 'form' | 'lend' | 'return' | 'details', id?, loanId? }
  const close = () => setDialog(null);
  const selected = assets.find((a) => a.id === dialog?.id);
  const loan = selected?.loans?.find((l) => l.id === dialog.loanId);

  const rows = assets.map((asset) => ({ asset, state: assetState(asset, today) }));
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const inFilter = {
    all: (s) => !s.retired,
    lent: (s) => s.lent > 0,
    retired: (s) => s.retired,
  };
  const filters = [['all', 'Todos'], ['lent', 'Emprestados'], ['retired', 'Baixados']]
    .map(([key, label]) => [key, label, rows.filter((r) => inFilter[key](r.state)).length]);
  const visible = rows.filter(({ asset, state }) => inFilter[filter](state)
    && [asset.name, asset.category, asset.location, asset.code, ...state.open.map((l) => l.borrower_name)]
      .join(' ').toLocaleLowerCase('pt-BR').includes(term));
  const total = rows.filter((r) => !r.state.retired).reduce((s, r) => s + (r.asset.value_cents || 0), 0);
  const add = <Button size="sm" onClick={() => setDialog({ type: 'form' })}><Plus className="mr-1.5 h-4 w-4" /> Novo bem</Button>;

  return (
    <Section
      title="Patrimônio"
      description={total > 0 ? `Valor registrado: ${formatBRL(total)}.` : 'O que o abrigo tem e o que está com os lares.'}
      action={assets.length > 0 && add}
    >
      {assets.length === 0 ? (
        <EmptyState icon={Package} title="Nenhum bem ainda" description="Cadastre caixas de transporte, gaiolas e equipamentos. Quando algo sair para um lar temporário, você sabe com quem está." action={add} />
      ) : (
        <>
          <div className="mb-3 space-y-2">
            <Input type="search" aria-label="Buscar no patrimônio" placeholder="Buscar bem ou pessoa" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {filters.map(([key, label, n]) => (key === 'all' || n > 0 || filter === key) && (
                <Button key={key} size="sm" variant={filter === key ? 'default' : 'outline'} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                  {label} ({n})
                </Button>
              ))}
            </div>
          </div>
          {visible.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nenhum bem encontrado.</p>}
          <ul className="divide-y">
            {visible.map(({ asset, state }) => (
              <AssetRow
                key={asset.id} asset={asset} state={state} today={today}
                onOpen={() => setDialog({ type: 'details', id: asset.id })}
                onLend={() => setDialog({ type: 'lend', id: asset.id })}
                onReturn={(loanId) => setDialog({ type: 'return', id: asset.id, loanId })}
              />
            ))}
          </ul>
        </>
      )}

      {dialog?.type === 'form' && <AssetForm clubId={clubId} asset={selected} onClose={close} />}
      {selected && dialog.type === 'lend' && <LoanForm clubId={clubId} asset={selected} today={today} onClose={close} />}
      {loan && dialog.type === 'return' && <ReturnForm clubId={clubId} asset={selected} loan={loan} onClose={close} />}
      {selected && dialog.type === 'details' && (
        <AssetDetails
          clubId={clubId} asset={selected} today={today} isAdmin={isAdmin}
          onEdit={() => setDialog({ type: 'form', id: selected.id })} onClose={close}
        />
      )}
    </Section>
  );
}
