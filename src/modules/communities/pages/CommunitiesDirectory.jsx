/** Todas as comunidades que aparecem na lista. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Megaphone, Plus, Search, Users } from 'lucide-react';
import PlaceFilter, { usePlaceFilter } from '@/components/PlaceFilter';
import Seo from '@/components/Seo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useRoles } from '@/core/hooks/useRoles';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { plural } from '@/core/utils/plural';
import { normalizeText } from '@/modules/shelter/domain/search';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { useCommunities, useMyCommunities } from '../hooks/useCommunities';
import { useSiteText } from '@/core/lib/appearanceStore';

export default function CommunitiesDirectory() {
  const t = useSiteText();
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-5xl space-y-6 px-4 py-6 pb-12 sm:px-6');
  const { canCreate } = useRoles();
  const query = useCommunities();
  const { data: mine = [] } = useMyCommunities();
  const place = usePlaceFilter();
  const [search, setSearch] = useState('');
  const term = normalizeText(search);
  const filtering = Boolean(term || place.city.trim());
  const found = place.apply(query.data || [])
    .filter((c) => !term || normalizeText([c.name, c.description, c.city].filter(Boolean).join(' ')).includes(term));
  const createButton = canCreate.communities && (
    <Button asChild className="shrink-0"><Link to="/comunidade/criar"><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Criar comunidade</Link></Button>
  );

  return (
    <div className={page}>
      <Seo title="Comunidades" description="Grupos de proteção animal por cidade e por causa: avisos, conversas e eventos." />
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">{t('comunidades.titulo')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('comunidades.frase')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {createButton}
          <Button asChild variant="outline"><Link to="/mural"><Megaphone className="mr-1.5 h-4 w-4" aria-hidden="true" /> Mural</Link></Button>
        </div>
      </header>

      <QueryState queries={[query]} what="as comunidades">
        {() => (query.data.length === 0 ? (
          <EmptyState icon={Users} title="Nenhuma comunidade ainda" description="Que tal começar a da sua cidade?" action={createButton} />
        ) : (
          <>
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar comunidade" placeholder="Buscar por nome ou assunto" className="pl-10" />
              </div>
              <PlaceFilter place={place} />
            </div>
            {found.length === 0 && (
              <EmptyState
                icon={Users} title="Nada com esse filtro" description="Tente outra cidade, ou veja todas."
                action={<Button variant="outline" onClick={() => { setSearch(''); place.setCity(''); }}>Ver todas</Button>}
              />
            )}
            {filtering && found.length > 0 && <p className="text-sm text-muted-foreground" role="status">{plural(found.length, 'comunidade')}</p>}
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {found.map((c) => <li key={c.id}><CommunityCard community={c} joined={mine.some((m) => m.id === c.id)} /></li>)}
            </ul>
          </>
        ))}
      </QueryState>
    </div>
  );
}

function CommunityCard({ community, joined }) {
  const place = [community.city, community.state].filter(Boolean).join(' / ');
  return (
    <Link to={`/comunidade/${community.id}`} className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/50">
      {community.cover_url
        ? <img src={community.cover_url} alt="" loading="lazy" className="h-28 w-full object-cover" />
        : <span className="flex h-28 items-center justify-center bg-primary/10 text-primary"><Users className="h-8 w-8" aria-hidden="true" /></span>}
      <span className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="break-words text-lg font-bold leading-snug text-foreground">{community.name}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {place && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{place}</span>}
          {community.member_count > 0 && <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" />{plural(community.member_count, 'participante')}</span>}
        </span>
        {community.description && <span className="line-clamp-3 text-sm text-muted-foreground">{community.description}</span>}
        {joined && <span className="mt-auto pt-2"><Badge variant="success">Você participa</Badge></span>}
      </span>
    </Link>
  );
}
