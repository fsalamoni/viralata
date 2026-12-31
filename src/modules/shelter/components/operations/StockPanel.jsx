/** Estoque: saldo, validade por lote, entrada e saída em poucos toques. */
import React, { useState } from 'react';
import { Boxes, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-provider';
import { formatDay } from '../../domain/operational/routines';
import {
  MOVEMENT_KIND, NO_EXPIRY, STOCK_CATEGORIES, STOCK_UNITS, formatQuantity, parseQuantity,
  stockAlerts, stockPosition,
} from '../../domain/operational/stock';
import {
  useDeleteStockItem, useMovements, useRegisterMovement, useSaveStockItem,
} from '../../hooks/useShelterOperations';
import { Choice, Field, QueryState, Section, run } from './shared';

const same = (list) => list.map((v) => [v, v]);
const kindsOf = (direction) => Object.entries(MOVEMENT_KIND)
  .filter(([, k]) => k.direction === direction).map(([key, k]) => [key, k.label]);

function ItemForm({ clubId, item, onClose }) {
  const save = useSaveStockItem(clubId);
  const [form, setForm] = useState({
    name: '', category: STOCK_CATEGORIES[0], unit: 'kg', notes: '', ...item,
    min_stock: item.min_stock ? String(item.min_stock).replace('.', ',') : '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    const input = { ...form, min_stock: form.min_stock.trim() ? parseQuantity(form.min_stock) : 0 };
    if (await run(save, { current: item.id ? item : null, input }, 'Item salvo.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item.id ? 'Editar item' : 'Novo item'}</DialogTitle>
          <DialogDescription>A quantidade entra depois, no botão Entrada.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field id="st-name" label="Nome">
            <Input id="st-name" required maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Ração para cães adultos" />
          </Field>
          <Field id="st-category" label="Categoria">
            <Choice id="st-category" value={form.category} onChange={(category) => set({ category })} options={same(STOCK_CATEGORIES)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="st-unit" label="Medida">
              <Choice id="st-unit" value={form.unit} onChange={(unit) => set({ unit })} options={same(STOCK_UNITS)} />
            </Field>
            <Field id="st-min" label="Avisar quando chegar a" hint="Vazio: avisa só quando acabar.">
              <Input id="st-min" inputMode="decimal" value={form.min_stock} onChange={(e) => set({ min_stock: e.target.value })} placeholder="Ex.: 20" />
            </Field>
          </div>
          <Field id="st-notes" label="Observação">
            <Textarea id="st-notes" rows={2} maxLength={300} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Field>
          <DialogFooter><Button type="submit" disabled={save.isPending}>Salvar item</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MovementForm({ clubId, item, direction, today, onClose }) {
  const register = useRegisterMovement(clubId, item.id);
  const kinds = kindsOf(direction);
  const entering = direction === 'in';
  const [form, setForm] = useState({ kind: kinds[entering ? 1 : 0][0], quantity: '', expiry: '', note: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { usable } = stockPosition(item, today);

  const submit = async (e) => {
    e.preventDefault();
    const input = { ...form, quantity: parseQuantity(form.quantity) };
    if (await run(register, { item, input }, entering ? 'Entrada registrada.' : 'Saída registrada.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{entering ? 'Entrada' : 'Saída'}: {item.name}</DialogTitle>
          <DialogDescription>
            Disponível agora: {formatQuantity(usable, item.unit)}.{!entering && ' O que vence primeiro sai primeiro.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field id="mv-quantity" label={`Quantidade (${item.unit})`}>
            <Input id="mv-quantity" required autoFocus inputMode="decimal" value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} placeholder="Ex.: 2,5" />
          </Field>
          <Field id="mv-kind" label="Motivo">
            <Choice id="mv-kind" value={form.kind} onChange={(kind) => set({ kind })} options={kinds} />
          </Field>
          {entering && (
            <Field id="mv-expiry" label="Validade" hint="Deixe vazio se não tiver.">
              <Input id="mv-expiry" type="date" value={form.expiry} onChange={(e) => set({ expiry: e.target.value })} />
            </Field>
          )}
          <Field id="mv-note" label="Observação">
            <Input id="mv-note" maxLength={200} value={form.note} onChange={(e) => set({ note: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={register.isPending}>{entering ? 'Registrar entrada' : 'Registrar saída'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ItemDetails({ clubId, item, today, isAdmin, onEdit, onClose }) {
  const movements = useMovements(clubId, item.id);
  const remove = useDeleteStockItem(clubId);
  const confirm = useConfirm();
  const lots = Object.entries(item.lots || {}).sort(([a], [b]) => a.localeCompare(b));

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Excluir "${item.name}"?`,
      description: 'O item sai do estoque e o histórico dele deixa de aparecer. Não dá para desfazer.',
      confirmLabel: 'Excluir',
    });
    if (ok && await run(remove, item, 'Item excluído.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item.name}</DialogTitle>
          <DialogDescription>{item.notes || item.category}</DialogDescription>
        </DialogHeader>
        {lots.length > 0 && (
          <div>
            <h4 className="mb-1 text-sm font-medium">Por validade</h4>
            <ul className="divide-y text-sm">
              {lots.map(([key, quantity]) => (
                <li key={key} className="flex justify-between gap-3 py-2">
                  <span className={key < today ? 'text-destructive' : ''}>
                    {key === NO_EXPIRY ? 'Sem validade' : `${key < today ? 'Venceu' : 'Vence'} em ${formatDay(key)}`}
                  </span>
                  <span className="font-medium">{formatQuantity(quantity, item.unit)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h4 className="mb-1 text-sm font-medium">Últimas entradas e saídas</h4>
          <QueryState queries={[movements]} what="o histórico">
            {() => (movements.data.length === 0 ? <p className="text-sm text-muted-foreground">Nada registrado ainda.</p> : (
              <ul className="divide-y text-sm">
                {movements.data.map((m) => (
                  <li key={m.id} className="flex justify-between gap-3 py-2">
                    <span className="min-w-0">
                      {MOVEMENT_KIND[m.kind]?.label}
                      <span className="block text-xs text-muted-foreground">
                        {new Date(m.created_at_ms).toLocaleDateString('pt-BR')}, {m.created_by_name}{m.note && `: ${m.note}`}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium">
                      {MOVEMENT_KIND[m.kind]?.direction === 'in' ? '+' : '-'}{formatQuantity(m.quantity, item.unit)}
                    </span>
                  </li>
                ))}
              </ul>
            ))}
          </QueryState>
        </div>
        <DialogFooter className="gap-2">
          {isAdmin && <Button variant="ghost" onClick={handleDelete} disabled={remove.isPending}><Trash2 className="mr-1.5 h-4 w-4" /> Excluir</Button>}
          <Button variant="outline" onClick={onEdit}><Pencil className="mr-1.5 h-4 w-4" /> Editar item</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function StockPanel({ clubId, items, today, isAdmin }) {
  const [search, setSearch] = useState('');
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [dialog, setDialog] = useState(null); // { type: 'form' | 'in' | 'out' | 'details', id? }
  const close = () => setDialog(null);
  const selected = items.find((i) => i.id === dialog?.id);

  const rows = items.map((item) => ({ item, position: stockPosition(item, today) }));
  const alerts = rows.filter((r) => r.position.alert).length;
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const visible = rows.filter(({ item, position }) => (!onlyAlerts || position.alert)
    && `${item.name} ${item.category}`.toLocaleLowerCase('pt-BR').includes(term));

  const newItem = <Button size="sm" onClick={() => setDialog({ type: 'form' })}><Plus className="mr-1.5 h-4 w-4" /> Novo item</Button>;

  return (
    <Section title="Estoque" description="Ração, remédios e material de limpeza." action={items.length > 0 && newItem}>
      {items.length === 0 ? (
        <EmptyState icon={Boxes} title="Nenhum item ainda" description="Cadastre o que não pode faltar. O painel avisa quando estiver acabando ou perto de vencer." action={newItem} />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <Input type="search" aria-label="Buscar no estoque" placeholder="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} />
            {(alerts > 0 || onlyAlerts) && (
              <Button variant={onlyAlerts ? 'default' : 'outline'} aria-pressed={onlyAlerts} onClick={() => setOnlyAlerts((v) => !v)}>
                Precisa de atenção ({alerts})
              </Button>
            )}
          </div>
          {visible.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Nenhum item encontrado.</p>}
          <ul className="divide-y">
            {visible.map(({ item, position }) => (
              <li key={item.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => setDialog({ type: 'details', id: item.id })}
                  className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-medium underline-offset-4 hover:underline">{item.name}</span>
                    <span className="font-semibold">{formatQuantity(position.usable, item.unit)}</span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {item.category}
                    {position.situation === 'new' && <Badge variant="outline">Sem entrada</Badge>}
                    {stockAlerts(position, item.unit).map((a) => (
                      <Badge key={a.text} variant={a.tone === 'danger' ? 'destructive' : 'secondary'}>{a.text}</Badge>
                    ))}
                  </span>
                </button>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1 sm:flex-none" aria-label={`Entrada de ${item.name}`} onClick={() => setDialog({ type: 'in', id: item.id })}>
                    <Plus className="mr-1 h-4 w-4" /> Entrada
                  </Button>
                  <Button
                    size="sm" variant="outline" className="flex-1 sm:flex-none" aria-label={`Saída de ${item.name}`}
                    disabled={position.usable + position.expired <= 0}
                    onClick={() => setDialog({ type: 'out', id: item.id })}
                  >
                    <Minus className="mr-1 h-4 w-4" /> Saída
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {dialog?.type === 'form' && <ItemForm clubId={clubId} item={selected || {}} onClose={close} />}
      {selected && (dialog.type === 'in' || dialog.type === 'out') && (
        <MovementForm clubId={clubId} item={selected} direction={dialog.type} today={today} onClose={close} />
      )}
      {selected && dialog.type === 'details' && (
        <ItemDetails
          clubId={clubId} item={selected} today={today} isAdmin={isAdmin}
          onEdit={() => setDialog({ type: 'form', id: selected.id })} onClose={close}
        />
      )}
    </Section>
  );
}
