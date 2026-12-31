/** Admin › Comunidades: a lista primeiro; criar e editar abrem sob demanda. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Skeleton } from '@/components/ui/skeleton';
import { plural } from '@/core/utils/plural';
import CommunityForm from '@/modules/communities/components/CommunityForm';
import { COMMUNITY_VISIBILITY, COMMUNITY_VISIBILITY_LABELS } from '@/modules/communities/domain/constants';
import { sortCommunities } from '@/modules/communities/domain/directory';
import {
  useAdminCommunities, useCreateCommunity, useDeleteCommunity, useUpdateCommunity,
} from '@/modules/communities/hooks/useCommunities';
import { run } from '@/modules/shelter/components/operations/shared';
import AdminPage from '../components/AdminPage';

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
            platform saving={create.isPending} submitLabel="Criar comunidade" onCancel={() => setCreating(false)}
            onSubmit={async (form) => { if (await run(create, form, 'Comunidade criada.')) setCreating(false); }}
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
      title: `Excluir ${community.name}?`, description: 'O mural, as conversas e os eventos somem, e os abrigos ligados a ela ficam sem comunidade. Não dá para desfazer.', confirmLabel: 'Excluir',
    });
    if (ok) run(remove, community.id, 'Comunidade excluída.');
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
          {[[community.city, community.state].filter(Boolean).join(' / '), plural(community.member_count || 0, 'participante')].filter(Boolean).join(' · ')}
        </p>
      </div>
      {editing ? (
        <CommunityForm
          platform community={community} saving={update.isPending} submitLabel="Salvar" onCancel={() => setEditing(false)}
          onSubmit={async (form) => { if (await run(update, form, 'Comunidade salva.')) setEditing(false); }}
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
