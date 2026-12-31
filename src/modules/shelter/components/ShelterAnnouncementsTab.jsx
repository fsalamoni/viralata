/** Engajamento › Comunicados: escolher o público, escrever e enviar para o sino do app. */
import { useState } from 'react';
import { Megaphone, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  AUDIENCES, AUDIENCE_LABELS, peopleLabel, recipientsOf,
} from '../domain/operational/announcements';
import { useAnnouncements, useAudiencePeople, useSendAnnouncement } from '../hooks/useAnnouncements';
import {
  Field, QueryState, Section, run,
} from './operations/shared';

const EMPTY = { title: '', message: '', audiences: [] };

function Composer({ people, clubId, clubName }) {
  const { user } = useAuth();
  const send = useSendAnnouncement(clubId, clubName);
  const [form, setForm] = useState(EMPTY);
  const total = recipientsOf(people, form.audiences, user?.uid).length;

  const toggle = (key) => setForm((f) => ({
    ...f, audiences: f.audiences.includes(key) ? f.audiences.filter((a) => a !== key) : [...f.audiences, key],
  }));

  const submit = async (e) => {
    e.preventDefault();
    const ok = await confirmDialog({
      title: `Enviar para ${peopleLabel(total)}?`,
      description: 'O aviso chega na hora no sino do app e não pode ser desfeito.',
      confirmLabel: 'Enviar',
      destructive: false,
    });
    if (ok && await run(send, form, `Comunicado enviado para ${peopleLabel(total)}.`)) setForm(EMPTY);
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Para quem?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {AUDIENCES.map(([key, label]) => {
            const count = recipientsOf(people, [key], user?.uid).length;
            return (
              <label
                key={key}
                htmlFor={`aud-${key}`}
                className={`flex min-h-12 items-center gap-3 rounded-xl border border-border px-3 py-2 text-sm ${count ? 'cursor-pointer hover:border-primary/50' : 'text-muted-foreground'}`}
              >
                <Checkbox id={`aud-${key}`} checked={form.audiences.includes(key)} disabled={!count} onCheckedChange={() => toggle(key)} />
                <span className="min-w-0 flex-1">{label}</span>
                <span className="text-muted-foreground">{count}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <Field id="ann-title" label="Título">
        <Input id="ann-title" required maxLength={80} placeholder="Mutirão de banho no sábado" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </Field>
      <Field id="ann-message" label="Mensagem" hint={`${form.message.length} de 300 letras`}>
        <Textarea id="ann-message" required rows={4} maxLength={300} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
      </Field>
      <Button type="submit" className="w-full sm:w-auto" disabled={!total || !form.title.trim() || !form.message.trim() || send.isPending}>
        <Send className="mr-2 h-4 w-4" aria-hidden="true" />
        {send.isPending ? 'Enviando…' : total ? `Enviar para ${peopleLabel(total)}` : 'Escolha para quem enviar'}
      </Button>
    </form>
  );
}

export default function ShelterAnnouncementsTab({ clubId, clubName }) {
  const people = useAudiencePeople(clubId);
  const sent = useAnnouncements(clubId);
  return (
    <div className="space-y-6">
      <Section title="Novo comunicado" description="Chega no sino do app de quem tem vínculo com o abrigo e conta na Viralata.">
        <QueryState queries={[people]} what="as pessoas do abrigo">
          {() => <Composer people={people.data} clubId={clubId} clubName={clubName} />}
        </QueryState>
      </Section>
      <Section title="Enviados">
        <QueryState queries={[sent]} what="os comunicados enviados">
          {() => (sent.data.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" /> Nenhum comunicado enviado ainda.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {sent.data.map((a) => (
                <li key={a.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                  <p className="font-semibold text-foreground">{a.title}</p>
                  <p className="whitespace-pre-line text-sm text-foreground">{a.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(a.created_at_ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    {` · ${peopleLabel(a.recipients)} · `}
                    {a.audiences.map((k) => AUDIENCE_LABELS[k] || k).join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          ))}
        </QueryState>
      </Section>
    </div>
  );
}
