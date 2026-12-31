/** Painel do abrigo › Mural: escrever, agendar, fixar, arquivar e cuidar dos comentários. */
import { useState } from 'react';
import {
  Archive, ArchiveRestore, MessageSquare, MoreVertical, Pencil, Pin, PinOff, Plus, Search, Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { cn } from '@/core/lib/utils';
import { useClubPosts } from '@/modules/organizations/hooks/useClubFeed';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';
import {
  POST_STATUS, derivePostStatus, filterMuralPosts, sortMuralPosts,
} from '@/modules/shelter/domain/engagement/mural';
import { useMuralActions } from '@/modules/shelter/hooks/useShelterMural';
import MuralComposer from './mural/MuralComposer';
import MuralPost from './mural/MuralPost';

const { DRAFT, SCHEDULED, PUBLISHED, ARCHIVED } = POST_STATUS;
const GROUPS = [[PUBLISHED, 'No ar'], [SCHEDULED, 'Agendadas'], [DRAFT, 'Rascunhos'], [ARCHIVED, 'Arquivadas']];
const SAVED = {
  [DRAFT]: 'Rascunho salvo.', [SCHEDULED]: 'Publicação agendada.', [PUBLISHED]: 'Publicação no ar.', [ARCHIVED]: 'Publicação salva.',
};
const SEARCH_FROM = 8;

/** Situação no lugar da data. Publicada não precisa: mostra há quanto tempo saiu. */
function whenLabel(post, status) {
  if (status === DRAFT) return 'Rascunho, só no painel';
  if (status === ARCHIVED) return 'Arquivada, fora da página do abrigo';
  if (status !== SCHEDULED) return null;
  return `Sai em ${new Date(post.scheduled_for).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`;
}

export default function ClubMuralTab({ clubId }) {
  const query = useClubPosts(clubId);
  const posts = query.data || [];
  const actions = useMuralActions(clubId);
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null); // { post } ou { post: null } para nova
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');

  const groups = GROUPS.map(([value, label]) => ({ value, label, count: filterMuralPosts(posts, { status: value }).length }))
    .filter((g) => g.count > 0);
  // O filtro pode ficar sem itens depois de publicar ou arquivar o último.
  const active = groups.some((g) => g.value === status) ? status : 'all';
  const visible = sortMuralPosts(filterMuralPosts(posts, { status: active, search }));

  const save = (input) => {
    const next = input.status === PUBLISHED && input.scheduled_for ? SCHEDULED : input.status;
    return run(actions.save, { post: editing.post, input }, SAVED[next]);
  };
  const remove = async (post) => {
    const ok = await confirm({
      title: 'Excluir a publicação?',
      description: 'As curtidas e os comentários somem junto. Para só tirar da página, use Arquivar.',
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (ok) run(actions.remove, post, 'Publicação excluída.');
  };

  const menu = (post, current) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Opções de ${post.title || 'publicação'}`}><MoreVertical className="h-5 w-5" aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <Item icon={Pencil} onSelect={() => setEditing({ post })}>Editar</Item>
        {current === PUBLISHED && (
          <>
            <Item icon={post.pinned ? PinOff : Pin} onSelect={() => run(actions.setPinned, { post, pinned: !post.pinned }, post.pinned ? 'Saiu do topo.' : 'Fixada no topo do mural.')}>
              {post.pinned ? 'Tirar do topo' : 'Fixar no topo'}
            </Item>
            <Item icon={Archive} onSelect={() => run(actions.setStatus, { post, status: ARCHIVED }, 'Publicação arquivada.')}>Arquivar</Item>
          </>
        )}
        {current === ARCHIVED && (
          <Item icon={ArchiveRestore} onSelect={() => run(actions.setStatus, { post, status: PUBLISHED }, 'De volta à página do abrigo.')}>Voltar para a página</Item>
        )}
        <Item icon={Trash2} className="text-destructive" onSelect={() => remove(post)}>Excluir</Item>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <QueryState queries={[query]} what="o mural">{() => (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">Avisos, fotos e histórias que aparecem na página do abrigo.</p>
          <Button onClick={() => setEditing({ post: null })} className="shrink-0"><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />Nova publicação</Button>
        </div>

        {groups.length > 1 && (
          <FilterChipsRow
            field="mural" value={active} onChange={setStatus} ariaLabel="Mostrar"
            options={[{ value: 'all', label: `Todas (${posts.length})` }, ...groups.map(({ value, label, count }) => ({ value, label: `${label} (${count})` }))]}
          />
        )}
        {posts.length >= SEARCH_FROM && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar no mural" placeholder="Buscar no mural" className="pl-9" />
          </div>
        )}

        {posts.length === 0 && (
          <EmptyState icon={MessageSquare} title="Nada no mural ainda" description="Conte uma novidade: um resgate, uma adoção, o que está faltando." />
        )}
        {posts.length > 0 && visible.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nada encontrado com essa busca.</p>}
        {visible.map((post) => {
          const current = derivePostStatus(post);
          return (
            <MuralPost key={post.id} post={post} clubId={clubId} moderate when={whenLabel(post, current)} menu={menu(post, current)}>
              {(current === DRAFT || current === SCHEDULED) && (
                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button size="sm" disabled={actions.setStatus.isPending} onClick={() => run(actions.setStatus, { post, status: PUBLISHED }, SAVED[PUBLISHED])}>Publicar agora</Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing({ post })}>Editar</Button>
                </div>
              )}
            </MuralPost>
          );
        })}
      </div>
      )}</QueryState>
      {editing && <MuralComposer post={editing.post} onSave={save} onClose={() => setEditing(null)} />}
    </>
  );
}

function Item({ icon: Icon, className, children, ...props }) {
  return <DropdownMenuItem className={cn('min-h-11', className)} {...props}><Icon className="mr-2 h-4 w-4" aria-hidden="true" />{children}</DropdownMenuItem>;
}
