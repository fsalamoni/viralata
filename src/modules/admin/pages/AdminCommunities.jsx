/** Admin › Comunidades: a lista primeiro; criar e editar abrem sob demanda. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { plural } from '@/core/utils/plural';
import { COMMUNITY_VISIBILITY, COMMUNITY_VISIBILITY_LABELS } from '@/modules/communities/domain/constants';
import { sortCommunities } from '@/modules/communities/domain/directory';
import {
  useAdminCommunities, useCreateCommunity, useDeleteCommunity, useUpdateCommunity,
} from '@/modules/communities/hooks/useCommunities';
import AdminPage from '../components/AdminPage';

const EMPTY = {
  name: '', description: '', city: '', state: '', cover_url: '', featured: false, priority: 0, visibility: COMMUNITY_VISIBILITY.PUBLIC,
};

export default function AdminCommunities() {
  const { data = [], isLoading, isError, refetch } = useAdminCommunities();
  const create = useCreateCommunity();
  const [creating, setCreating] = useState(false);

  return (
    <AdminPage
      title="Comunidades" description="Grupos que reúnem protetores e abrigos de uma região ou causa."
      actions={!creating && <Button onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Nova comunidade</Button>}
    >
      {creating && (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 font-bold text-foreground">Nova comunidade</h2>
          <CommunityForm
            initial={EMPTY} saving={create.isPending} submitLabel="Criar comunidade" onCancel={() => setCreating(false)}
            onSubmit={async (form) => {
              await create.mutateAsync(form);
              toast.success('Comunidade criada.');
              setCreating(false);
            }}
          />
        </section>
      )}
      {isLoading && <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>}
      {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {!isLoading && !isError && data.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma comunidade ainda.</p>}
      <ul className="space-y-3">{sortCommunities(data).map((c) => <Community key={c.id} community={c} />)}</ul>
    </AdminPage>
  );
}

function Community({ community }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateCommunity(community.id);
  const remove = useDeleteCommunity();

  async function handleDelete() {
    const ok = await confirmDialog({
      title: `Excluir ${community.name}?`, description: 'Os abrigos ligados a ela ficam sem comunidade. Não dá para desfazer.', confirmLabel: 'Excluir',
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(community.id);
      toast.success('Comunidade excluída.');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível excluir. Tente de novo.');
    }
  }

  return (
    <li className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-bold text-foreground">{community.name}</h2>
          {community.featured && <Badge variant="secondary">Em destaque</Badge>}
          {community.visibility && community.visibility !== COMMUNITY_VISIBILITY.PUBLIC && (
            <Badge variant="outline">{COMMUNITY_VISIBILITY_LABELS[community.visibility]}</Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {[[community.city, community.state].filter(Boolean).join(' / '), plural(community.member_count || 0, 'membro')].filter(Boolean).join(' · ')}
        </p>
      </div>
      {editing ? (
        <CommunityForm
          initial={{ ...EMPTY, ...community }} saving={update.isPending} submitLabel="Salvar" onCancel={() => setEditing(false)}
          onSubmit={async (form) => {
            await update.mutateAsync(form);
            toast.success('Comunidade salva.');
            setEditing(false);
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Editar</Button>
          <Button size="sm" variant="outline" asChild><Link to={`/comunidade/${community.id}`}>Abrir</Link></Button>
          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={handleDelete} disabled={remove.isPending}>Excluir</Button>
        </div>
      )}
    </li>
  );
}

function CommunityForm({ initial, saving, submitLabel, onCancel, onSubmit }) {
  const [form, setForm] = useState(initial);
  const id = initial.id || 'nova';
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await onSubmit({ ...form, priority: Number(form.priority) || 0 });
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-1.5">
        <Label htmlFor={`name-${id}`}>Nome</Label>
        <Input id={`name-${id}`} value={form.name} onChange={set('name')} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`desc-${id}`}>Descrição</Label>
        <Textarea id={`desc-${id}`} value={form.description} onChange={set('description')} rows={3} />
      </div>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <div className="space-y-1.5"><Label htmlFor={`city-${id}`}>Cidade</Label><Input id={`city-${id}`} value={form.city} onChange={set('city')} /></div>
        <div className="space-y-1.5"><Label htmlFor={`uf-${id}`}>UF</Label><Input id={`uf-${id}`} value={form.state} onChange={set('state')} maxLength={2} /></div>
      </div>
      <div className="space-y-1.5">
        <Label>Capa (opcional)</Label>
        <ImageUpload value={form.cover_url} onChange={(url) => setForm((prev) => ({ ...prev, cover_url: url }))} folder="communities" label="Enviar capa" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`vis-${id}`}>Quem pode ver</Label>
          <select id={`vis-${id}`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.visibility} onChange={set('visibility')}>
            {Object.values(COMMUNITY_VISIBILITY).map((v) => <option key={v} value={v}>{COMMUNITY_VISIBILITY_LABELS[v]}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`prio-${id}`}>Posição na lista (número maior vem antes)</Label>
          <Input id={`prio-${id}`} type="number" value={form.priority} onChange={set('priority')} />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={Boolean(form.featured)} onChange={(e) => setForm((prev) => ({ ...prev, featured: e.target.checked }))} />
        Mostrar em destaque
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>{saving ? 'Salvando…' : submitLabel}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}
