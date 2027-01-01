/** Mural aberto: o que abrigos e comunidades publicaram, do mais novo para o mais antigo. */
import { useState } from 'react';
import { Megaphone } from 'lucide-react';
import Seo from '@/components/Seo';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { parseTimestamp } from '@/core/utils/timestamp';
import CommunityPost from '@/modules/communities/components/CommunityPost';
import { useCommunities } from '@/modules/communities/hooks/useCommunities';
import { useLatestCommunityPosts } from '@/modules/communities/hooks/useCommunityContent';
import { useLatestClubPosts } from '@/modules/organizations/hooks/useClubFeed';
import { useClubs } from '@/modules/organizations/hooks/useClubs';
import MuralPost from '@/modules/shelter/components/mural/MuralPost';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { postDateMs, publicMuralPosts } from '@/modules/shelter/domain/engagement/mural';
import { useSiteText } from '@/core/lib/appearanceStore';

const FROM = [{ value: '', label: 'Tudo' }, { value: 'shelter', label: 'Abrigos' }, { value: 'community', label: 'Comunidades' }];

export default function PublicMuralFeed() {
  const t = useSiteText();
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-2xl space-y-5 px-4 py-6 pb-12');
  const [from, setFrom] = useState('');
  const queries = [useLatestClubPosts(), useLatestCommunityPosts(), useClubs(), useCommunities()];
  const [clubPosts, communityPosts, clubs, communities] = queries.map((q) => q.data || []);

  // Só entra o que tem dono na lista: abrigo ou comunidade fora do ar não aparece.
  const clubById = new Map(clubs.map((c) => [c.id, c]));
  const communityById = new Map(communities.map((c) => [c.id, c]));
  const items = [
    ...publicMuralPosts(clubPosts).map((post) => ({ kind: 'shelter', post, owner: clubById.get(post.club_id), at: postDateMs(post) })),
    ...communityPosts.map((post) => ({ kind: 'community', post, owner: communityById.get(post.community_id), at: parseTimestamp(post.created_at)?.getTime() || 0 })),
  ].filter((item) => item.owner && (!from || item.kind === from)).sort((a, b) => b.at - a.at);

  return (
    <div className={page}>
      <Seo title="Mural" description="Novidades dos abrigos e das comunidades de proteção animal." />
      <header>
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">{t('mural.titulo')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('mural.frase')}</p>
      </header>
      <FilterChipsRow field="origem" value={from} onChange={setFrom} options={FROM} ariaLabel="De quem" />
      <QueryState queries={queries} what="o mural">
        {() => (items.length === 0
          ? <EmptyState icon={Megaphone} title="Nada por aqui ainda" description="As novidades aparecem assim que alguém publicar." />
          : (
            <div className="space-y-4">
              {items.map(({ kind, post, owner }) => (kind === 'shelter'
                ? <MuralPost key={post.id} post={post} clubId={owner.id} origin={{ to: `/organizacoes/${owner.id}`, label: owner.name }} />
                : <CommunityPost key={post.id} post={post} community={owner} origin={{ to: `/comunidade/${owner.id}`, label: owner.name }} />))}
            </div>
          ))}
      </QueryState>
    </div>
  );
}
