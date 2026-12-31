/**
 * Certidões e licenças do abrigo, com aviso de vencimento
 * (flag SHELTER_CERTIFICATES_V1). Só para quem cuida do financeiro.
 */
import React, { useState } from 'react';
import { AlertTriangle, FileCheck, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react';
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
  CERT_KIND_LABEL, certificateName, certificatesSummary, dueText,
} from '../domain/documents/certificates';
import { todayISO } from '../domain/operational/routines';
import { useCertificates, useDeleteCertificate, useSaveCertificate } from '../hooks/useShelterCertificates';
import { Choice, Field, QueryState, Section, run } from './operations/shared';

const EMPTY = { kind: 'cnd_federal', label: '', number: '', issued_at: '', valid_until: '', note: '' };
const STATE_BADGE = {
  valid: ['Em dia', 'secondary'],
  expiring: ['Vence em breve', 'warning'],
  expired: ['Vencida', 'destructive'],
};
const names = (certs) => certs.map(certificateName).join(', ');

function CertificateForm({ clubId, cert, onClose }) {
  const save = useSaveCertificate(clubId);
  const [form, setForm] = useState({ ...EMPTY, ...cert });
  const [file, setFile] = useState(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    if (await run(save, { current: cert.id ? cert : null, input: form, file }, 'Documento salvo.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cert.id ? 'Editar documento' : 'Novo documento'}</DialogTitle>
          <DialogDescription>Só o tipo e a validade são obrigatórios.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field id="ct-kind" label="Tipo">
            <Choice id="ct-kind" value={form.kind} onChange={(kind) => set({ kind })} options={Object.entries(CERT_KIND_LABEL)} />
          </Field>
          {form.kind === 'other' && (
            <Field id="ct-label" label="Qual documento">
              <Input id="ct-label" required minLength={3} maxLength={80} value={form.label} onChange={(e) => set({ label: e.target.value })} placeholder="Ex.: Seguro do imóvel" />
            </Field>
          )}
          <Field id="ct-valid" label="Vale até">
            <Input id="ct-valid" type="date" required value={form.valid_until} onChange={(e) => set({ valid_until: e.target.value })} />
          </Field>
          <Field id="ct-file" label={form.file ? 'Trocar o arquivo' : 'Arquivo (imagem ou PDF)'} hint={form.file ? `Atual: ${form.file.name}` : 'Visível só para a equipe financeira.'}>
            <Input id="ct-file" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="ct-issued" label="Emitido em">
              <Input id="ct-issued" type="date" max={form.valid_until || undefined} value={form.issued_at} onChange={(e) => set({ issued_at: e.target.value })} />
            </Field>
            <Field id="ct-number" label="Número">
              <Input id="ct-number" maxLength={60} value={form.number} onChange={(e) => set({ number: e.target.value })} />
            </Field>
          </div>
          <Field id="ct-note" label="Observação">
            <Textarea id="ct-note" rows={2} maxLength={500} value={form.note} onChange={(e) => set({ note: e.target.value })} />
          </Field>
          <DialogFooter><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CertificateRow({ cert, today, isAdmin, onEdit, onRenew, onDelete }) {
  const [label, variant] = STATE_BADGE[cert.state] || ['Substituída', 'outline'];
  const name = certificateName(cert);
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-[1_1_12rem]">
          <p className="font-medium">{name}</p>
          <p className="text-sm text-muted-foreground">{dueText(cert, today)}{cert.number && ` · nº ${cert.number}`}</p>
          {cert.note && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{cert.note}</p>}
        </div>
        <Badge variant={variant}>{label}</Badge>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {onRenew && cert.state !== 'valid' && <Button size="sm" onClick={onRenew}>Anexar a nova</Button>}
        {cert.file && (
          <Button size="sm" variant="outline" asChild>
            <a href={cert.file.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o arquivo de ${name}`}><Paperclip className="mr-1.5 h-4 w-4" /> Abrir</a>
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Editar ${name}`}><Pencil className="mr-1.5 h-4 w-4" /> Editar</Button>
        {isAdmin && <Button size="sm" variant="ghost" onClick={onDelete} aria-label={`Excluir ${name}`}><Trash2 className="h-4 w-4" /></Button>}
      </div>
    </li>
  );
}

export default function ShelterCertificatesTab({ clubId, isAdmin }) {
  const certs = useCertificates(clubId);
  const remove = useDeleteCertificate(clubId);
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const today = todayISO();
  const add = <Button size="sm" onClick={() => setEditing(EMPTY)}><Plus className="mr-1.5 h-4 w-4" /> Novo documento</Button>;

  const handleDelete = async (cert) => {
    const ok = await confirm({
      title: 'Excluir este documento?',
      description: 'Use só para o que foi cadastrado por engano. Se renovou, anexe a nova: a antiga vai sozinha para o histórico.',
      confirmLabel: 'Excluir',
      cancelLabel: 'Voltar',
      destructive: true,
    });
    if (ok) await run(remove, cert, 'Documento excluído.');
  };

  const list = (items, renew) => (
    <ul className="divide-y">
      {items.map((c) => (
        <CertificateRow
          key={c.id}
          cert={c}
          today={today}
          isAdmin={isAdmin}
          onEdit={() => setEditing(c)}
          onRenew={renew && (() => setEditing({ ...EMPTY, kind: c.kind, label: c.label }))}
          onDelete={() => handleDelete(c)}
        />
      ))}
    </ul>
  );

  return (
    <Section title="Certidões e licenças" description="Avisamos na Visão Geral 30 dias antes de cada uma vencer." action={add}>
      <QueryState queries={[certs]} what="as certidões">
        {() => {
          if (certs.data.length === 0) {
            return (
              <EmptyState
                icon={FileCheck}
                title="Nenhum documento ainda"
                description="Comece pela CND federal, o FGTS e a CNDT: costumam ser as primeiras pedidas em editais e convênios."
                action={add}
              />
            );
          }
          const { current, history, missing } = certificatesSummary(certs.data, today);
          return (
            <div className="space-y-5">
              {list(current, true)}
              {missing.length > 0 && (
                <p className="text-sm text-muted-foreground">Ainda sem: {missing.map((k) => CERT_KIND_LABEL[k]).join(', ')}.</p>
              )}
              {history.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium">Histórico ({history.length})</summary>
                  <div className="mt-3">{list(history)}</div>
                </details>
              )}
            </div>
          );
        }}
      </QueryState>
      {editing && <CertificateForm clubId={clubId} cert={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}

/** Aviso na Visão Geral; some quando está tudo em dia. */
export function CertificatesNotice({ clubId, onOpen }) {
  const { data } = useCertificates(clubId);
  if (!data) return null;
  const { expired, expiring } = certificatesSummary(data, todayISO());
  if (!expired.length && !expiring.length) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
      <div className="flex min-w-0 flex-[1_1_12rem] items-start gap-2 text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
        <div>
          {expired.length > 0 && <p><strong>Documento vencido:</strong> {names(expired)}.</p>}
          {expiring.length > 0 && <p><strong>Vence em até 30 dias:</strong> {names(expiring)}.</p>}
        </div>
      </div>
      <Button size="sm" variant="outline" onClick={onOpen}>Ver certidões</Button>
    </div>
  );
}
