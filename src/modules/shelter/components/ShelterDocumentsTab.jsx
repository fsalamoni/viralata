/** Painel do abrigo, Documentos: escrever, publicar, compartilhar e excluir. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { SocialShare } from '@/components/SocialShare';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DOCUMENT_TEMPLATES, EMPTY_DOCUMENT, documentPath } from '../domain/documents/shelterDocuments';
import { useDeleteDocument, useDocuments, useSaveDocument } from '../hooks/useShelterDocuments';
import { Field, FormDialog, QueryState, Section, run } from './operations/shared';

function SwitchRow({ id, label, hint, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="cursor-pointer text-sm">
        <span className="block font-medium text-foreground">{label}</span>
        <span id={`${id}-hint`} className="block text-muted-foreground">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-hint`} className="mt-0.5" />
    </div>
  );
}

function DocumentForm({ clubId, document, onClose }) {
  const save = useSaveDocument(clubId);
  const [form, setForm] = useState({ ...EMPTY_DOCUMENT, ...document });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const untouched = !form.title && !form.body;

  const submit = async () => {
    const input = { ...form, for_adopters: form.published && form.for_adopters };
    if (await run(save, { current: document, input }, form.published ? 'Documento publicado.' : 'Rascunho salvo.')) onClose();
  };

  return (
    <FormDialog
      title={document.id ? 'Editar documento' : 'Novo documento'}
      description={document.id ? 'Quem abrir o link vê o texto novo assim que você salvar.' : 'Escreva do zero ou comece por um modelo.'}
      submitLabel={form.published ? 'Salvar e publicar' : 'Salvar rascunho'}
      pending={save.isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      {untouched && !document.id && (
        <div className="flex flex-wrap gap-2">
          {DOCUMENT_TEMPLATES.map((t) => (
            <Button key={t.title} type="button" size="sm" variant="outline" onClick={() => set(t)}>{t.title}</Button>
          ))}
        </div>
      )}
      <Field id="sd-title" label="Título">
        <Input id="sd-title" required minLength={3} maxLength={80} value={form.title} onChange={(e) => set({ title: e.target.value })} />
      </Field>
      <Field id="sd-body" label="Texto">
        <Textarea id="sd-body" required minLength={20} maxLength={10000} rows={12} value={form.body} onChange={(e) => set({ body: e.target.value })} />
      </Field>
      <SwitchRow
        id="sd-published"
        label="Publicar"
        hint={form.published ? 'Aparece na página do abrigo e qualquer pessoa com o link pode ler.' : 'Rascunho: só a administração do abrigo vê.'}
        checked={form.published}
        onChange={(published) => set({ published })}
      />
      {form.published && (
        <SwitchRow
          id="sd-adopters"
          label="Mostrar em pedidos de adoção"
          hint="Quem pede para adotar um pet do abrigo lê este texto antes de enviar."
          checked={form.for_adopters}
          onChange={(value) => set({ for_adopters: value })}
        />
      )}
    </FormDialog>
  );
}

export default function ShelterDocumentsTab({ clubId }) {
  const docs = useDocuments(clubId);
  const remove = useDeleteDocument(clubId);
  const [editing, setEditing] = useState(null);
  const add = <Button size="sm" onClick={() => setEditing({})}><Plus className="h-4 w-4" aria-hidden="true" /> Novo documento</Button>;

  const handleDelete = async (d) => {
    const ok = await confirmDialog({
      title: `Excluir "${d.title}"?`,
      description: d.published ? 'O link compartilhado deixa de funcionar.' : 'O rascunho não pode ser recuperado.',
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (ok) await run(remove, d, 'Documento excluído.');
  };

  return (
    <Section
      title="Documentos"
      description="Regras e orientações que o público lê na página do abrigo."
      action={docs.data?.length ? add : null}
    >
      <QueryState queries={[docs]} what="os documentos">
        {() => (docs.data.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Nenhum documento ainda"
            description="Comece pelas regras para adotar: há um modelo pronto, é só ajustar."
            action={add}
          />
        ) : (
          <ul className="divide-y divide-border">
            {docs.data.map((d) => (
              <li key={d.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-medium text-foreground">{d.title}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant={d.published ? 'success' : 'outline'}>{d.published ? 'Publicado' : 'Rascunho'}</Badge>
                    {d.for_adopters && <Badge variant="secondary">Em pedidos de adoção</Badge>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => setEditing(d)} aria-label={`Editar ${d.title}`}><Pencil className="h-4 w-4" aria-hidden="true" /> Editar</Button>
                  {d.published && (
                    <>
                      <Button asChild size="icon" variant="ghost"><Link to={documentPath(clubId, d.id)} aria-label={`Abrir ${d.title}`}><ExternalLink className="h-4 w-4" aria-hidden="true" /></Link></Button>
                      <SocialShare variant="icon" path={documentPath(clubId, d.id)} title={d.title} />
                    </>
                  )}
                  <Button size="icon" variant="ghost" onClick={() => handleDelete(d)} aria-label={`Excluir ${d.title}`}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                </div>
              </li>
            ))}
          </ul>
        ))}
      </QueryState>
      {editing && <DocumentForm clubId={clubId} document={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}
