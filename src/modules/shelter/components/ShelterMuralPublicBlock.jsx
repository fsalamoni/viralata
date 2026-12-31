/** Mural na página do abrigo: só o que está no ar, com as fixadas no topo. */
import { Megaphone } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { useClubPosts } from '@/modules/organizations/hooks/useClubFeed';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { publicMuralPosts } from '@/modules/shelter/domain/engagement/mural';
import MuralPost from './mural/MuralPost';

export default function ShelterMuralPublicBlock({ clubId }) {
  const query = useClubPosts(clubId);
  const posts = publicMuralPosts(query.data);
  return (
    <QueryState queries={[query]} what="o mural">
      {() => (posts.length === 0 ? (
        <EmptyState icon={Megaphone} title="Nada no mural ainda" description="As novidades do abrigo aparecem aqui." />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => <MuralPost key={post.id} post={post} clubId={clubId} />)}
        </div>
      ))}
    </QueryState>
  );
}
