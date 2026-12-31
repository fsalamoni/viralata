/** Ordens de manutenção, com aviso de local interditado. */
import React, { useState } from 'react';
import { Check, Pencil, Plus, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  MAINTENANCE_PRIORITY_LABEL, MAINTENANCE_STATUS_LABEL, byPriority, formatDay, isAreaClosed,
  isMaintenanceOpen, todayISO,
} from '../../domain/operational/routines';
import { useClosedMaintenance, useMaintenanceStatus, useSaveMaintenance } from '../../hooks/useShelterOperations';
import { Choice, Field, QueryState, Section, run } from './shared';

const EMPTY = { title: '', description: '', area: '', priority: 'medium', closes_area: false, starts_on: '', ends_on: '' };

function MaintenanceForm({ clubId, order, onClose }) {
  const save = useSaveMaintenance(clubId);
  const [form, setForm] = useState({ ...EMPTY, ...order });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    if (await run(save, { current: order.id ? order : null, input: form }, 'Ordem salva.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{order.id ? 'Editar ordem' : 'Nova ordem de manutenção'}</DialogTitle>
          <DialogDescription>Só o primeiro campo é obrigatório.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field id="mn-title" label="O que precisa ser feito">
            <Input id="mn-title" required maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Consertar o portão do canil 3" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="mn-area" label="Local">
              <Input id="mn-area" maxLength={80} value={form.area} onChange={(e) => set({ area: e.target.value })} placeholder="Ex.: Canil 3" />
            </Field>
            <Field id="mn-priority" label="Prioridade">
              <Choice id="mn-priority" value={form.priority} onChange={(priority) => set({ priority })} options={Object.entries(MAINTENANCE_PRIORITY_LABEL)} />
            </Field>
          </div>
          <Field id="mn-description" label="Detalhes">
            <Textarea id="mn-description" rows={3} maxLength={1000} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="O que comprar, com quem foi combinado" />
          </Field>
          <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
            <Label htmlFor="mn-closes" className="cursor-pointer">Interditar o local até terminar</Label>
            <Switch
              id="mn-closes"
              checked={form.closes_area}
              onCheckedChange={(closes_area) => set({ closes_area, starts_on: form.starts_on || todayISO() })}
            />
          </div>
          {form.closes_area && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="mn-starts" label="A partir de">
                <Input id="mn-starts" type="date" required value={form.starts_on} onChange={(e) => set({ starts_on: e.target.value })} />
              </Field>
              <Field id="mn-ends" label="Até" hint="Vazio: até concluir a ordem.">
                <Input id="mn-ends" type="date" min={form.starts_on} value={form.ends_on} onChange={(e) => set({ ends_on: e.target.value })} />
              </Field>
            </div>
          )}
          <DialogFooter><Button type="submit" disabled={save.isPending}>Salvar ordem</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function OrderRow({ clubId, order, today, onEdit }) {
  const change = useMaintenanceStatus(clubId);
  const confirm = useConfirm();
  const open = isMaintenanceOpen(order);
  const setStatus = (status, message) => run(change, { order, status }, message);

  const handleCancel = async () => {
    const ok = await confirm({
      title: 'Cancelar esta ordem?',
      description: 'Ela sai da lista e fica guardada em "Encerradas".',
      confirmLabel: 'Cancelar a ordem',
      cancelLabel: 'Voltar',
    });
    if (ok) await setStatus('cancelled', 'Ordem cancelada.');
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-[1_1_12rem]">
          <p className="font-medium">{order.title}</p>
          <p className="text-xs text-muted-foreground">
            {[order.area, order.created_by_name && `Aberta por ${order.created_by_name}`].filter(Boolean).join(' · ')}
          </p>
          {order.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{order.description}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {isAreaClosed(order, today) && (
            <Badge variant="destructive">Interditado{order.ends_on ? ` até ${formatDay(order.ends_on)}` : ''}</Badge>
          )}
          {open && <Badge variant={order.priority === 'urgent' ? 'destructive' : 'outline'}>{MAINTENANCE_PRIORITY_LABEL[order.priority]}</Badge>}
          {order.status !== 'pending' && <Badge variant="secondary">{MAINTENANCE_STATUS_LABEL[order.status]}</Badge>}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {open ? (
          <>
            <Button size="sm" disabled={change.isPending} onClick={() => setStatus('done', 'Ordem concluída.')}><Check className="mr-1.5 h-4 w-4" /> Concluir</Button>
            {order.status === 'pending' && (
              <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => setStatus('in_progress')}>Começar</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => onEdit(order)}><Pencil className="mr-1.5 h-4 w-4" /> Editar</Button>
            <Button size="sm" variant="ghost" disabled={change.isPending} onClick={handleCancel}>Cancelar</Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" disabled={change.isPending} onClick={() => setStatus('pending', 'Ordem reaberta.')}>Reabrir</Button>
        )}
      </div>
    </li>
  );
}

export function MaintenancePanel({ clubId, orders, today }) {
  const [editing, setEditing] = useState(null);
  const [showClosed, setShowClosed] = useState(false);
  const closed = useClosedMaintenance(clubId, showClosed);

  const list = (items) => (items.length === 0 ? (
    <EmptyState
      icon={Wrench}
      title={showClosed ? 'Nenhuma ordem encerrada' : 'Nada para consertar'}
      description={showClosed ? 'As ordens concluídas e canceladas aparecem aqui.' : 'Anote o conserto aqui para ele não se perder na conversa do grupo.'}
      action={!showClosed && <Button size="sm" onClick={() => setEditing(EMPTY)}><Plus className="mr-1.5 h-4 w-4" /> Nova ordem</Button>}
    />
  ) : (
    <ul className="divide-y">
      {items.map((o) => <OrderRow key={o.id} clubId={clubId} order={o} today={today} onEdit={setEditing} />)}
    </ul>
  ));

  return (
    <Section
      title="Manutenção"
      action={(
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowClosed((v) => !v)}>{showClosed ? 'Ver abertas' : 'Ver encerradas'}</Button>
          <Button size="sm" onClick={() => setEditing(EMPTY)}><Plus className="mr-1.5 h-4 w-4" /> Nova ordem</Button>
        </div>
      )}
    >
      {showClosed
        ? <QueryState queries={[closed]} what="as ordens encerradas">{() => list(closed.data)}</QueryState>
        : list([...orders].sort(byPriority))}
      {editing && <MaintenanceForm clubId={clubId} order={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}
