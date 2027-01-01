/** Admin › Abrigos: quem aparece no diretório, destaques, comunidade e selo. */
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { plural } from '@/core/utils/plural';
import { CLUB_DIRECTORY_STATUS_LABELS } from '@/modules/communities/domain/directory';
import { useAdminCommunities } from '@/modules/communities/hooks/useCommunities';
import VerifiedBadge from '@/modules/organizations/components/VerifiedBadge';
import { useAdminClubs } from '../hooks/useAdmin';
import AdminPage from '../components/AdminPage';
import ClubControls from '../components/ClubControls';
import VerificationRequests from '../components/VerificationRequests';

export default function AdminOrganizations() {
  const { data: clubs = [], isLoading, isError, refetch } = useAdminClubs();
  const { data: communities = [] } = useAdminCommunities();
  const hub = useFeatureFlag(FEATURE_FLAG.ADMIN_HUB_V1);
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(params.get('situacao') || 'all');

  const term = search.trim().toLowerCase();
  const found = clubs
    .filter((club) => status === 'all' || club.directory_status === status)
    .filter((club) => !term || [club.name, club.city, club.state, club.community_name].filter(Boolean).join(' ').toLowerCase().includes(term));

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
                  <Link to={`${hub ? '/admin' : ''}/organizacoes/${club.id}`} className="font-bold text-foreground underline-offset-4 hover:underline">{club.name}</Link>
                  <VerifiedBadge club={club} compact />
                  {club.featured && <Badge variant="secondary">Em destaque</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {[[club.city, club.state].filter(Boolean).join(' / '), plural(club.member_count || 1, 'membro')].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
            <ClubControls club={club} communities={communities} />
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
