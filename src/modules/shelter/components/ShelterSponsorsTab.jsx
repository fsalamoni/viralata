/**
 * Parceiros e patrocínios, com aviso de renovação (flag SHELTER_SPONSORS_V1).
 * Só para quem cuida do financeiro.
 */
import React, { useState } from 'react';
import { AlertTriangle, Handshake, Pencil, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  SPONSOR_KIND_LABEL, renewedEnd, sponsorsSummary, termText,
} from '../domain/finance/sponsors';
import { formatDay, todayISO } from '../domain/operational/routines';
import {
  useEndSponsor, useRenewSponsor, useSaveSponsor, useSponsors,
} from '../hooks/useShelterSponsors';
import { Choice, Field, QueryState, Section, run } from './operations/shared';

const EMPTY = {
  name: '', kind: 'goods', offer: '', counterpart: '', contact: '', starts_on: '', ends_on: '', is_public: false, site_url: '', logo_url: '',
};
const STATE_BADGE = {
  active: ['Em dia', 'secondary'],
  expiring: ['Renovar em breve', 'warning'],
  expired: ['Prazo terminou', 'destructive'],
  ended: ['Encerrada', 'outline'],
};
const names = (list) => list.map((s) => s.name).join(', ');

function SponsorForm({ clubId, sponsor, onClose }) {
  const save = useSaveSponsor(clubId);
  const [form, setForm] = useState({ ...EMPTY, ...sponsor });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const input = (key) => ({ id: `sp-${key}`, value: form[key], onChange: (e) => set({ [key]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    if (await run(save, { current: sponsor.id ? sponsor : null, input: form }, 'Parceiro salvo.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{sponsor.id ? 'Editar parceiro' : 'Novo parceiro'}</DialogTitle>
          <DialogDescription>Nome e o que ele oferece bastam para começar.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field id="sp-name" label="Nome">
            <Input {...input('name')} required minLength={2} maxLength={80} placeholder="Ex.: Pet shop do bairro" />
          </Field>
          <Field id="sp-kind" label="Tipo de ajuda">
            <Choice id="sp-kind" value={form.kind} onChange={(kind) => set({ kind })} options={Object.entries(SPONSOR_KIND_LABEL)} />
          </Field>
          <Field id="sp-offer" label="O que oferece">
            <Input {...input('offer')} required minLength={3} maxLength={300} placeholder="Ex.: 20 kg de ração por mês" />
          </Field>
          <Field id="sp-ends_on" label="Vai até" hint="Avisamos na Visão Geral 30 dias antes. Deixe vazio se não tem prazo.">
            <Input {...input('ends_on')} type="date" min={form.starts_on || undefined} />
          </Field>
          <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-3">
            <div>
              <Label htmlFor="sp-public">Mostrar na página do abrigo</Label>
              <p className="text-xs text-muted-foreground">Só nome, logo e site, com autorização do parceiro.</p>
            </div>
            <Switch id="sp-public" checked={form.is_public} onCheckedChange={(is_public) => set({ is_public })} />
          </div>
          {form.is_public && (
            <>
              <ImageUpload value={form.logo_url} onChange={(logo_url) => set({ logo_url })} folder="clubs" label="Enviar logo" />
              <Field id="sp-site_url" label="Site ou rede social"><Input {...input('site_url')} inputMode="url" maxLength={300} placeholder="petshop.com.br" /></Field>
            </>
          )}
          <details open={Boolean(form.counterpart || form.contact || form.starts_on)}>
            <summary className="cursor-pointer text-sm font-medium">Mais detalhes do acordo</summary>
            <div className="mt-3 space-y-4">
              <Field id="sp-counterpart" label="O que o abrigo faz em troca"><Textarea {...input('counterpart')} rows={2} maxLength={300} /></Field>
              <Field id="sp-contact" label="Contato"><Input {...input('contact')} maxLength={120} placeholder="Nome e telefone" /></Field>
              <Field id="sp-starts_on" label="Começou em"><Input {...input('starts_on')} type="date" /></Field>
            </div>
          </details>
          <DialogFooter><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SponsorRow({ clubId, sponsor: s, today, onEdit }) {
  const renew = useRenewSponsor(clubId);
  const end = useEndSponsor(clubId);
  const confirm = useConfirm();
  const [label, variant] = STATE_BADGE[s.state];
  const until = formatDay(renewedEnd(s, today));

  const handleEnd = async () => {
    const ok = await confirm({
      title: `Encerrar a parceria com ${s.name}?`,
      description: 'Ela sai da página do abrigo e fica guardada em Encerradas. Dá para reabrir editando.',
      confirmLabel: 'Encerrar',
      cancelLabel: 'Voltar',
    });
    if (ok) await run(end, s, 'Parceria encerrada.');
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="break-words font-medium">{s.name}</p>
          <p className="break-words text-sm">{s.offer}</p>
          <p className="text-sm text-muted-foreground">
            {SPONSOR_KIND_LABEL[s.kind]} · {termText(s, today)}{s.is_public && s.state !== 'ended' && ' · Na página do abrigo'}
          </p>
          {s.counterpart && <p className="mt-1 break-words text-sm text-muted-foreground">Em troca: {s.counterpart}</p>}
          {s.contact && <p className="break-words text-sm text-muted-foreground">Contato: {s.contact}</p>}
        </div>
        <Badge variant={variant}>{label}</Badge>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {['expiring', 'expired'].includes(s.state) && (
          <Button size="sm" disabled={renew.isPending} onClick={() => run(renew, s, `Renovada até ${until}.`)}>Renovar até {until}</Button>
        )}
        <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Editar ${s.name}`}><Pencil className="mr-1.5 h-4 w-4" /> Editar</Button>
        {s.state !== 'ended' && <Button size="sm" variant="ghost" onClick={handleEnd} aria-label={`Encerrar ${s.name}`}>Encerrar</Button>}
      </div>
    </li>
  );
}

export default function ShelterSponsorsTab({ clubId }) {
  const sponsors = useSponsors(clubId);
  const [editing, setEditing] = useState(null);
  const today = todayISO();
  const add = <Button size="sm" onClick={() => setEditing(EMPTY)}><Plus className="mr-1.5 h-4 w-4" /> Novo parceiro</Button>;
  const list = (items) => (
    <ul className="divide-y">
      {items.map((s) => <SponsorRow key={s.id} clubId={clubId} sponsor={s} today={today} onEdit={() => setEditing(s)} />)}
    </ul>
  );

  return (
    <Section title="Parceiros e patrocínios" description="Quem apoia o abrigo, o que foi combinado e até quando." action={add}>
      <QueryState queries={[sponsors]} what="os parceiros">
        {() => {
          if (sponsors.data.length === 0) {
            return (
              <EmptyState
                icon={Handshake}
                title="Nenhum parceiro ainda"
                description="Pet shop, clínica ou empresa que ajuda com dinheiro, ração ou desconto. Dinheiro recebido continua sendo lançado em Prestação."
                action={add}
              />
            );
          }
          const { current, ended } = sponsorsSummary(sponsors.data, today);
          return (
            <div className="space-y-5">
              {list(current)}
              {ended.length > 0 && (
                <details open={current.length === 0}>
                  <summary className="cursor-pointer text-sm font-medium">Encerradas ({ended.length})</summary>
                  <div className="mt-3">{list(ended)}</div>
                </details>
              )}
            </div>
          );
        }}
      </QueryState>
      {editing && <SponsorForm clubId={clubId} sponsor={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}

/** Aviso na Visão Geral; some quando não há nada a renovar. */
export function SponsorsNotice({ clubId, onOpen }) {
  const { data } = useSponsors(clubId);
  if (!data) return null;
  const { expired, expiring } = sponsorsSummary(data, todayISO());
  if (!expired.length && !expiring.length) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
      <div className="flex min-w-0 flex-1 items-start gap-2 text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <div>
          {expired.length > 0 && <p><strong>Parceria com prazo terminado:</strong> {names(expired)}.</p>}
          {expiring.length > 0 && <p><strong>Parceria para renovar em até 30 dias:</strong> {names(expiring)}.</p>}
        </div>
      </div>
      <Button size="sm" variant="outline" onClick={onOpen}>Ver parceiros</Button>
    </div>
  );
}
