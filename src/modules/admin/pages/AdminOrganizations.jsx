/** Admin › Abrigos: quem aparece no diretório, destaques, comunidade e selo. */
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { plural } from '@/core/utils/plural';
import { CLUB_DIRECTORY_STATUS, CLUB_DIRECTORY_STATUS_LABELS, sortCommunities } from '@/modules/communities/domain/directory';
import { useAdminCommunities } from '@/modules/communities/hooks/useCommunities';
import VerifiedBadge from '@/modules/organizations/components/VerifiedBadge';
import { useAdminClubs, useAdminUpdateClub } from '../hooks/useAdmin';
import VerificationRequests, { RevokeVerification } from '../components/VerificationRequests';
import AdminPage from '../components/AdminPage';

const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-auto';

export default function AdminOrganizations() {
  const { data: clubs = [], isLoading, isError, refetch } = useAdminClubs();
  const { data: communities = [] } = useAdminCommunities();
  const update = useAdminUpdateClub();
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(params.get('situacao') || 'all');

  const term = search.trim().toLowerCase();
  const found = clubs
    .filter((club) => status === 'all' || club.directory_status === status)
    .filter((club) => !term || [club.name, club.city, club.state, club.community_name].filter(Boolean).join(' ').toLowerCase().includes(term));

  async function save(club, updates, message) {
    try {
      await update.mutateAsync({ clubId: club.id, updates });
      toast.success(message);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
    }
  }

  return (
    <AdminPage title="Abrigos" description="Escolha quem aparece na lista pública e quem fica em destaque.">
      <VerificationRequests />
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome, cidade ou comunidade" aria-label="Buscar abrigo" className="pl-9" />
        </div>
        <FilterChipsRow
          field="clubs" value={status} onChange={setStatus} ariaLabel="Mostrar"
          options={[
            { value: 'all', label: `Todos (${clubs.length})` },
            ...Object.entries(CLUB_DIRECTORY_STATUS_LABELS).map(([value, label]) => ({ value, label: `${label} (${clubs.filter((c) => c.directory_status === value).length})` })),
          ]}
        />
      </div>

      {isLoading && <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}</div>}
      {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {!isLoading && !isError && found.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum abrigo encontrado.</p>}

      <ul className="space-y-3">
        {found.map((club) => (
          <li key={club.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              {club.logo_url
                ? <img src={club.logo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" loading="lazy" decoding="async" />
                : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Building2 className="h-6 w-6" aria-hidden="true" /></span>}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/organizacoes/${club.id}`} className="font-bold text-foreground underline-offset-4 hover:underline">{club.name}</Link>
                  <VerifiedBadge club={club} compact />
                  {club.featured && <Badge variant="secondary">Em destaque</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {[[club.city, club.state].filter(Boolean).join(' / '), plural(club.member_count || 1, 'membro')].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                className={SELECT} aria-label={`Situação de ${club.name}`} value={club.directory_status} disabled={update.isPending}
                onChange={(e) => save(club, { directory_status: e.target.value }, 'Situação salva.')}
              >
                {Object.values(CLUB_DIRECTORY_STATUS).map((v) => <option key={v} value={v}>{CLUB_DIRECTORY_STATUS_LABELS[v]}</option>)}
              </select>
              <select
                className={`${SELECT} sm:max-w-[14rem]`} aria-label={`Comunidade de ${club.name}`} value={club.community_id || ''} disabled={update.isPending}
                onChange={(e) => {
                  const community = communities.find((c) => c.id === e.target.value);
                  save(club, { community_id: community?.id || null, community_name: community?.name || null }, 'Comunidade salva.');
                }}
              >
                <option value="">Sem comunidade</option>
                {sortCommunities(communities).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <Button
                variant="outline" className="flex-1 sm:flex-none" disabled={update.isPending}
                onClick={() => save(club, { featured: !club.featured }, club.featured ? 'Saiu do destaque.' : 'Agora está em destaque.')}
              >
                {club.featured ? 'Tirar do destaque' : 'Destacar'}
              </Button>
              <RevokeVerification club={club} />
            </div>
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
