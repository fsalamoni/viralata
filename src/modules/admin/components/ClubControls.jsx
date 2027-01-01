/** Situação na lista pública, comunidade, destaque e selo de um abrigo. */
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CLUB_DIRECTORY_STATUS, CLUB_DIRECTORY_STATUS_LABELS, sortCommunities } from '@/modules/communities/domain/directory';
import { useAdminUpdateClub } from '../hooks/useAdmin';
import { RevokeVerification } from './VerificationRequests';

const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-auto';

export default function ClubControls({ club, communities = [] }) {
  const update = useAdminUpdateClub();

  async function save(updates, message) {
    try {
      await update.mutateAsync({ clubId: club.id, updates });
      toast.success(message);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <select
        className={SELECT} aria-label={`Situação de ${club.name}`} value={club.directory_status} disabled={update.isPending}
        onChange={(e) => save({ directory_status: e.target.value }, 'Situação salva.')}
      >
        {Object.values(CLUB_DIRECTORY_STATUS).map((v) => <option key={v} value={v}>{CLUB_DIRECTORY_STATUS_LABELS[v]}</option>)}
      </select>
      <select
        className={`${SELECT} sm:max-w-[14rem]`} aria-label={`Comunidade de ${club.name}`} value={club.community_id || ''} disabled={update.isPending}
        onChange={(e) => {
          const community = communities.find((c) => c.id === e.target.value);
          save({ community_id: community?.id || null, community_name: community?.name || null }, 'Comunidade salva.');
        }}
      >
        <option value="">Sem comunidade</option>
        {sortCommunities(communities).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <Button
        variant="outline" className="flex-1 sm:flex-none" disabled={update.isPending}
        onClick={() => save({ featured: !club.featured }, club.featured ? 'Saiu do destaque.' : 'Agora está em destaque.')}
      >
        {club.featured ? 'Tirar do destaque' : 'Destacar'}
      </Button>
      <RevokeVerification club={club} />
    </div>
  );
}
