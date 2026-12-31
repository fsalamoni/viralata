/**
 * Padrinhos do abrigo, visão da equipe financeira (flag SHELTER_GODPARENTS_V1):
 * quem ajuda todo mês, quem já pagou e quem lembrar.
 */
import React, { useState } from 'react';
import { BellRing, HeartHandshake, Plus, Settings2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-provider';
import { buildWhatsAppUrl } from '@/modules/users/components/WhatsAppLink';
import {
  PAY_DAYS, amountOf, godparentTotals, monthLabel, monthOf, reminderText, sortGodparents,
} from '../domain/finance/godparents';
import { todayISO } from '../domain/operational/routines';
import { centsToInput, formatBRL, toCents } from '../domain/store/products';
import {
  useConfirmPayment, useGodparentActive, useGodparentSettings, useGodparents, useRemindGodparents,
  useSaveGodparent, useSaveGodparentSettings, useUndoConfirm,
} from '../hooks/useShelterGodparents';
import { Choice, Field, FormDialog, QueryState, Section, run } from './operations/shared';

const BADGE = {
  declared: ['Conferir', 'warning'],
  late: ['Em atraso', 'destructive'],
  due: ['A pagar', 'outline'],
  ok: ['Em dia', 'secondary'],
  ended: ['Encerrado', 'outline'],
};

function SettingsForm({ clubId, clubName, settings, onClose }) {
  const save = useSaveGodparentSettings(clubId);
  const [form, setForm] = useState({
    open: true, pix_key: '', receiver_name: (clubName || '').slice(0, 60), message: '', ...settings,
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  return (
    <FormDialog
      title="Padrinhos na página do abrigo" description="O dinheiro cai direto na chave PIX do abrigo. A plataforma não cobra nem recebe nada."
      submitLabel="Salvar" pending={save.isPending} onClose={onClose}
      onSubmit={async () => { if (await run(save, form, form.open ? 'Convite no ar, na aba Doações do abrigo.' : 'Convite fora do ar.')) onClose(); }}
    >
      <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
        <Label htmlFor="gp-open">Mostrar o convite para o público</Label>
        <Switch id="gp-open" checked={form.open} onCheckedChange={(open) => set({ open })} />
      </div>
      <Field id="gp-pix" label="Chave PIX">
        <Input id="gp-pix" required maxLength={140} value={form.pix_key} onChange={(e) => set({ pix_key: e.target.value })} placeholder="CNPJ, e-mail, telefone ou chave aleatória" />
      </Field>
      <Field id="gp-receiver" label="Nome que aparece no PIX" hint="Quem paga confere este nome antes de confirmar.">
        <Input id="gp-receiver" required maxLength={60} value={form.receiver_name} onChange={(e) => set({ receiver_name: e.target.value })} />
      </Field>
      <Field id="gp-message" label="Convite">
        <Textarea id="gp-message" rows={3} maxLength={300} value={form.message} onChange={(e) => set({ message: e.target.value })} placeholder="Ex.: R$ 30 por mês garantem a ração de um cão." />
      </Field>
    </FormDialog>
  );
}

function PersonForm({ clubId, person, onClose }) {
  const save = useSaveGodparent(clubId);
  const [form, setForm] = useState({
    name: '', phone: '', pet_name: '', ...person, pay_day: String(person?.pay_day || PAY_DAYS[0]), amount: person ? centsToInput(person.amount_cents) : '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const submit = async () => {
    const input = { ...form, amount_cents: toCents(form.amount), pay_day: Number(form.pay_day), pet_id: form.pet_id || null };
    if (await run(save, { person, input }, 'Padrinho salvo.')) onClose();
  };
  return (
    <FormDialog
      title={person ? 'Editar padrinho' : 'Novo padrinho'} description="Para quem já ajuda todo mês e não usa o site."
      submitLabel="Salvar padrinho" pending={save.isPending} onSubmit={submit} onClose={onClose}
    >
      <Field id="gp-name" label="Nome">
        <Input id="gp-name" required minLength={2} maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="gp-amount" label="Valor por mês (R$)">
          <Input id="gp-amount" required inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="Ex.: 50,00" />
        </Field>
        <Field id="gp-day" label="Dia do mês">
          <Choice id="gp-day" value={form.pay_day} onChange={(pay_day) => set({ pay_day })} options={PAY_DAYS.map((d) => [String(d), `Dia ${d}`])} />
        </Field>
        <Field id="gp-phone" label="WhatsApp" hint="Para o botão de lembrete.">
          <Input id="gp-phone" type="tel" maxLength={30} value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field id="gp-pet" label="Pet que apadrinha">
          <Input id="gp-pet" maxLength={80} value={form.pet_name} onChange={(e) => set({ pet_name: e.target.value, pet_id: null })} placeholder="Vazio: todo o abrigo" />
        </Field>
      </div>
    </FormDialog>
  );
}

function PersonDetails({ clubId, person, onEdit, onClose }) {
  const undo = useUndoConfirm(clubId);
  const toggle = useGodparentActive(clubId);
  const confirm = useConfirm();
  const active = person.status === 'active';
  const paid = Object.entries(person.confirmed || {}).sort(([a], [b]) => b.localeCompare(a));

  const handleUndo = async (month) => {
    const ok = await confirm({
      title: `Desfazer ${monthLabel(month)}?`,
      description: 'O mês volta a ficar em aberto e a receita é estornada na prestação de contas.',
      confirmLabel: 'Desfazer',
    });
    if (ok) await run(undo, { person, month }, 'Confirmação desfeita.');
  };
  const handleToggle = async () => {
    const ok = !active || await confirm({
      title: `Encerrar a contribuição de ${person.name}?`,
      description: 'Ninguém mais recebe lembrete. O que já foi pago continua no histórico.',
      confirmLabel: 'Encerrar',
    });
    if (ok && await run(toggle, { person, active: !active }, active ? 'Contribuição encerrada.' : 'Contribuição retomada.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{person.name}</DialogTitle>
          <DialogDescription>
            {formatBRL(person.amount_cents)} por mês, dia {person.pay_day}. Desde {monthLabel(monthOf(person.started_on))}.
          </DialogDescription>
        </DialogHeader>
        <div>
          <h4 className="mb-1 text-sm font-medium">Meses recebidos</h4>
          {paid.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum ainda.</p> : (
            <ul className="divide-y text-sm">
              {paid.map(([month, p]) => (
                <li key={month} className="flex items-center justify-between gap-3 py-1.5">
                  <span>{monthLabel(month)}: {formatBRL(p.amount_cents)}</span>
                  <Button size="sm" variant="ghost" disabled={undo.isPending} onClick={() => handleUndo(month)} aria-label={`Desfazer ${monthLabel(month)}`}>Desfazer</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={handleToggle} disabled={toggle.isPending}>{active ? 'Encerrar' : 'Retomar'}</Button>
          <Button variant="outline" onClick={onEdit}>Editar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PersonRow({ clubId, clubName, person, state, onOpen }) {
  const receive = useConfirmPayment(clubId);
  const [label, variant] = BADGE[state.situation];
  // Um toque por vez, sempre no mês mais antigo; o que a pessoa já informou vem antes.
  const month = state.declared[0] || state.open[0];
  const whatsapp = state.late.length > 0 && !person.user_uid
    && buildWhatsAppUrl(person.phone, reminderText(person, state.late[0], clubName));
  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-medium underline-offset-4 hover:underline">{person.name}</span>
          <Badge variant={variant}>{label}</Badge>
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {formatBRL(person.amount_cents)}, dia {person.pay_day}{person.pet_name && ` · ${person.pet_name}`}
          {state.open.length > 1 && ` · ${state.open.length} meses em aberto`}
        </span>
      </button>
      {month && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm" variant={state.declared.length ? 'default' : 'outline'} className="flex-1 sm:flex-none" disabled={receive.isPending}
            aria-label={`Recebi ${formatBRL(amountOf(person, month))}, ${monthLabel(month)}, de ${person.name}`}
            onClick={() => run(receive, { person, month }, 'Recebimento confirmado e lançado nas receitas.')}
          >
            Recebi {formatBRL(amountOf(person, month))} ({monthLabel(month).replace(/ de \d+$/, '')})
          </Button>
          {whatsapp && (
            <Button size="sm" variant="outline" className="flex-1 sm:flex-none" asChild>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Lembrar ${person.name} no WhatsApp`}>Lembrar</a>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export default function ShelterGodparentsTab({ clubId, clubName }) {
  const people = useGodparents(clubId);
  const settings = useGodparentSettings(clubId);
  const remind = useRemindGodparents(clubId, clubName);
  const [dialog, setDialog] = useState(null); // { type: 'settings' | 'form' | 'details', id? }
  const close = () => setDialog(null);
  const today = todayISO();
  const selected = people.data?.find((p) => p.id === dialog?.id);
  const add = <Button size="sm" onClick={() => setDialog({ type: 'form' })}><Plus className="mr-1.5 h-4 w-4" /> Novo padrinho</Button>;

  return (
    <Section title="Padrinhos" description="Quem ajuda o abrigo todo mês." action={add}>
      <QueryState queries={[people, settings]} what="os padrinhos">
        {() => {
          const rows = sortGodparents(people.data, today);
          const live = rows.filter((r) => r.state.situation !== 'ended');
          const ended = rows.filter((r) => r.state.situation === 'ended');
          const totals = godparentTotals(people.data, today);
          const late = live.filter((r) => r.person.user_uid && r.state.late.length > 0)
            .map((r) => ({ person: r.person, month: r.state.late[0] }));
          const open = settings.data?.open;
          const list = (items) => (
            <ul className="divide-y">
              {items.map(({ person, state }) => (
                <PersonRow
                  key={person.id} clubId={clubId} clubName={clubName} person={person} state={state}
                  onOpen={() => setDialog({ type: 'details', id: person.id })}
                />
              ))}
            </ul>
          );
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm">
                <p className="min-w-0 flex-1">
                  {open ? 'O convite está na aba Doações da página do abrigo.' : 'Receba padrinhos pela página do abrigo: informe a chave PIX e publique o convite.'}
                </p>
                <Button size="sm" variant="outline" onClick={() => setDialog({ type: 'settings' })}>
                  <Settings2 className="mr-1.5 h-4 w-4" /> {open ? 'Configurar' : 'Publicar convite'}
                </Button>
              </div>

              {people.data.length === 0 ? (
                <EmptyState icon={HeartHandshake} title="Nenhum padrinho ainda" description="Cadastre quem já ajuda todo mês ou publique o convite para receber novos." action={add} />
              ) : (
                <>
                  <dl className="grid grid-cols-3 gap-2 text-center text-sm">
                    {[['Padrinhos', totals.active], ['Por mês', formatBRL(totals.promised)], [`Em ${monthLabel(monthOf(today)).split(' ')[0]}`, formatBRL(totals.received)]].map(([k, v]) => (
                      <div key={k} className="rounded-xl bg-muted/50 p-2"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>
                    ))}
                  </dl>
                  {late.length > 0 && (
                    <Button
                      size="sm" variant="outline" disabled={remind.isPending || remind.isSuccess}
                      onClick={() => run(remind, late, 'Lembrete enviado no app.')}
                    >
                      <BellRing className="mr-1.5 h-4 w-4" /> {remind.isSuccess ? 'Lembrete enviado' : `Lembrar quem está em atraso (${late.length})`}
                    </Button>
                  )}
                  {list(live)}
                  {ended.length > 0 && (
                    <details>
                      <summary className="cursor-pointer text-sm font-medium">Encerrados ({ended.length})</summary>
                      {list(ended)}
                    </details>
                  )}
                </>
              )}
            </div>
          );
        }}
      </QueryState>
      {dialog?.type === 'settings' && <SettingsForm clubId={clubId} clubName={clubName} settings={settings.data} onClose={close} />}
      {dialog?.type === 'form' && <PersonForm clubId={clubId} person={selected} onClose={close} />}
      {selected && dialog.type === 'details' && (
        <PersonDetails clubId={clubId} person={selected} onEdit={() => setDialog({ type: 'form', id: selected.id })} onClose={close} />
      )}
    </Section>
  );
}
