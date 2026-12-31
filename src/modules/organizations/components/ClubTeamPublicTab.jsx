/**
 * Equipe na página do abrigo. Cada campo aparece só para quem a pessoa liberou
 * (`privacy_map`): visitantes leem a cópia pública, a equipe lê o vínculo.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { Edit2, Users } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { ContactLinks } from '@/modules/users/components/PersonRow';
import { sortTeam } from '../domain/memberPermissions';
import { isClubOwner } from '../domain/permissions';
import { filterMemberForViewer } from '../domain/privacy';
import { listClubMembers } from '../services/clubService';
import { listPublicClubMembers } from '../services/clubStaffService';
import ClubMemberEditorDialog from './ClubMemberEditorDialog';
import LeaveTeamButton from './LeaveTeamButton';

export default function ClubTeamPublicTab({ clubId, club, viewerMembership }) {
  const { user } = useAuth();
  const location = useLocation();
  const isMember = Boolean(viewerMembership);
  const { data: members = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['club-members-public', clubId, isMember],
    queryFn: () => (isMember ? listClubMembers(clubId) : listPublicClubMembers(clubId)),
    enabled: !!clubId && !!user,
  });

  // As regras do banco só mostram a equipe a quem tem conta.
  if (!user) {
    return (
      <EmptyState
        icon={Users} title="Entre para ver a equipe" description="Os nomes aparecem só para quem tem conta na Viralata."
        action={<Button asChild><Link to="/login" state={{ from: location }}>Entrar</Link></Button>}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
      </div>
    );
  }
  if (isError) return <ErrorState title="Não foi possível carregar a equipe" onRetry={refetch} />;

  const viewer = { uid: user?.uid, isMemberOfClub: isMember, isFollower: isMember };
  const visible = sortTeam(club, members).map((m) => filterMemberForViewer(m, { viewer, club })).filter((m) => m?.user_name);

  return (
    <div className="space-y-4">
      {isMember && <MyPlace club={club} membership={viewerMembership} />}
      {visible.length === 0 && (
        <EmptyState icon={Users} title="Equipe ainda não divulgada" description="Fale com o abrigo pelo botão de conversa." />
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((m) => (
          <li key={m.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <UserAvatar name={m.user_name} photoUrl={m.photo_url} size="md" />
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{m.user_name}</p>
                {m.title && <p className="text-sm text-muted-foreground">{m.title}</p>}
              </div>
            </div>
            {m.bio && <p className="whitespace-pre-wrap text-sm text-foreground">{m.bio}</p>}
            {m.history && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{m.history}</p>}
            {(m.phone || m.whatsapp || m.user_email) && <ContactLinks phone={m.phone} whatsapp={m.whatsapp} email={m.user_email} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Quem é da equipe cuida dos próprios dados e pode sair, mesmo sem acesso ao painel. */
function MyPlace({ club, membership }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-secondary/40 p-4">
      <p className="min-w-0 flex-1 basis-60 text-sm text-foreground">
        Você faz parte desta equipe e escolhe o que aparece aqui sobre você.
      </p>
      <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
        <Edit2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Meus dados
      </Button>
      {!isClubOwner(club, membership) && <LeaveTeamButton club={club} />}
      {editing && <ClubMemberEditorDialog clubId={club.id} member={membership} onClose={() => setEditing(false)} />}
    </div>
  );
}
