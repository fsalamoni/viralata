/** Todos os abrigos que aparecem na lista. Os da cidade da pessoa vêm primeiro. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, HeartHandshake, MapPin, Plus, Search } from 'lucide-react';
import PlaceFilter, { usePlaceFilter } from '@/components/PlaceFilter';
import Seo from '@/components/Seo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useRoles } from '@/core/hooks/useRoles';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { plural } from '@/core/utils/plural';
import { normalizePlaceText } from '@/modules/pets/domain/geoDistance';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { filterByText } from '@/modules/shelter/domain/search';
import VerifiedBadge from '../components/VerifiedBadge';
import { sortForVisitor } from '../domain/directory';
import { JOIN_REQUEST_STATUS } from '../domain/constants';
import { useClubs, useMyClubInvites, useMyClubs, useMyJoinRequests } from '../hooks/useClubs';
import { useSiteText } from '@/core/lib/appearanceStore';

export default function ClubsDirectory() {
  const t = useSiteText();
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-5xl space-y-6 px-4 py-6 pb-12 sm:px-6');
  const { userProfile } = useAuth();
  const { canCreate } = useRoles();
  const query = useClubs();
  const { data: mine = [] } = useMyClubs();
  const { data: requests = [] } = useMyJoinRequests();
  const { data: invites = [] } = useMyClubInvites();
  const place = usePlaceFilter();
  const [search, setSearch] = useState('');
  const filtering = Boolean(search.trim() || place.city.trim());
  const found = sortForVisitor(
    filterByText(place.apply(query.data || []), search, (c) => [c.name, c.city, c.state, c.community_name, c.description].join(' ')),
    normalizePlaceText(userProfile?.city),
  );
  const createButton = canCreate.clubs && (
    <Button asChild className="shrink-0"><Link to="/organizacoes/criar"><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Cadastrar abrigo</Link></Button>
  );
  const statusOf = (id) => {
    const membership = mine.find((c) => c.id === id);
    if (membership) return membership.my_role === 'admin' ? 'Você administra' : 'Você é da equipe';
    if (invites.some((i) => i.club_id === id)) return 'Convidou você para a equipe';
    if (requests.some((r) => r.club_id === id && r.status === JOIN_REQUEST_STATUS.PENDING)) return 'Pedido enviado';
    return null;
  };

  return (
    <div className={page}>
      <Seo title="Abrigos" description="Abrigos, ONGs e protetores de animais para adotar, doar e ser voluntário." />
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">{t('abrigos.titulo')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('abrigos.frase')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {createButton}
          <Button asChild variant="outline"><Link to="/voluntarios"><HeartHandshake className="mr-1.5 h-4 w-4" aria-hidden="true" /> Quero ajudar</Link></Button>
        </div>
      </header>

      <QueryState queries={[query]} what="os abrigos">
        {() => (query.data.length === 0 ? (
          <EmptyState icon={Building2} title="Nenhum abrigo ainda" description="Cadastre o primeiro e convide sua equipe." action={createButton} />
        ) : (
          <>
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar abrigo" placeholder="Buscar por nome ou assunto" className="pl-10" />
              </div>
              <PlaceFilter place={place} />
            </div>
            {found.length === 0 && (
              <EmptyState
                icon={Building2} title="Nada com esse filtro" description="Tente outra cidade, ou veja todos."
                action={<Button variant="outline" onClick={() => { setSearch(''); place.setCity(''); }}>Ver todos</Button>}
              />
            )}
            {filtering && found.length > 0 && <p className="text-sm text-muted-foreground" role="status">{plural(found.length, 'abrigo')}</p>}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {found.map((c) => <li key={c.id}><ClubCard club={c} status={statusOf(c.id)} /></li>)}
            </ul>
          </>
        ))}
      </QueryState>
    </div>
  );
}

function ClubCard({ club, status }) {
  const where = [club.city, club.state].filter(Boolean).join(' / ');
  return (
    <Link to={`/organizacoes/${club.id}`} className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50">
      <span className="flex items-center gap-3">
        {club.logo_url
          ? <img src={club.logo_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
          : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Building2 className="h-6 w-6" aria-hidden="true" /></span>}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="line-clamp-2 break-words font-bold leading-snug text-foreground">{club.name}</span>
            <VerifiedBadge club={club} compact />
          </span>
          {where && <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{where}</span>}
        </span>
      </span>
      {club.description && <span className="line-clamp-3 text-sm text-muted-foreground">{club.description}</span>}
      {club.community_name && <span className="text-xs text-muted-foreground">Comunidade {club.community_name}</span>}
      {status && <span className="mt-auto"><Badge variant="success">{status}</Badge></span>}
    </Link>
  );
}
