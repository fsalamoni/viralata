/** Quem cuida da comunidade e quem participa dela. */
import { useState } from 'react';
import { MoreVertical, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { Switch } from '@/components/ui/switch';
import { UserAvatar } from '@/components/ui/user-avatar';
import { usePublicProfile } from '@/core/hooks/usePublicProfile';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { FormDialog, QueryState, run } from '@/modules/shelter/components/operations/shared';
import { COMMUNITY_PERMISSION_LABELS, COMMUNITY_ROLE } from '../domain/constants';
import { communityPeople } from '../domain/permissions';
import {
  useCommunityMembers, useRemoveCommunityMember, useSetCommunityMemberPermissions, useSetCommunityMemberRole,
} from '../hooks/useCommunities';

const PAGE = 30;
const { ADMIN, MEMBER } = COMMUNITY_ROLE;

export default function PeopleTab({ community, access, readOnly, joinButton }) {
  const { user } = useAuth();
  // Nome e foto só aparecem para quem entrou na conta (regras do banco).
  if (!user?.uid) {
    return (
      <EmptyState
        icon={Users} title="Quem está na comunidade"
        description="Entre na sua conta para ver quem cuida dela e quem participa." action={joinButton}
      />
    );
  }
  return <People community={community} access={access} canManage={access.isAdmin && !readOnly} />;
}

function People({ community, access, canManage }) {
  const query = useCommunityMembers(community.id);
  const [shown, setShown] = useState(PAGE);
  const { team, participants } = communityPeople(community, query.data);
  const list = (people) => (
    <ul className="grid gap-3 sm:grid-cols-2">
      {people.map((p) => <Person key={p.user_id} person={p} community={community} canManage={canManage} />)}
    </ul>
  );

  return (
    <QueryState queries={[query]} what="as pessoas">
      {() => (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-foreground">Quem cuida</h2>
            {list(team)}
          </section>
          {participants.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-foreground">Quem participa</h2>
              {access.isMember ? (
                <>
                  {list(participants.slice(0, shown))}
                  {participants.length > shown && <Button variant="outline" onClick={() => setShown(shown + PAGE)}>Mostrar mais</Button>}
                </>
              ) : <p className="text-sm text-muted-foreground">Só quem participa vê a lista.</p>}
            </section>
          )}
        </div>
      )}
    </QueryState>
  );
}

function Person({ person, community, canManage }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { data: profile } = usePublicProfile(person.user_id);
  const setRole = useSetCommunityMemberRole(community.id);
  const remove = useRemoveCommunityMember(community.id);
  const [choosing, setChoosing] = useState(false);

  const uid = person.user_id;
  const name = profile?.platform_name || person.user_name || 'Participante';
  const isOwner = uid === community.owner_id;
  const isAdmin = person.role === ADMIN;
  const about = [
    (isOwner && 'Criou a comunidade') || (isAdmin && 'Administra'),
    [profile?.city, profile?.state].filter(Boolean).join(' / '),
  ].filter(Boolean).join(' · ');
  const tasks = Object.keys(COMMUNITY_PERMISSION_LABELS).filter((key) => person.permissions?.[key]);

  const promote = async () => {
    const ok = isAdmin || await confirm({
      title: `Tornar ${name} administrador da comunidade?`,
      description: 'Vai poder publicar, marcar eventos, mudar as configurações e cuidar das pessoas. Só não pode excluir a comunidade.',
      confirmLabel: 'Tornar administrador',
    });
    if (ok) run(setRole, { uid, role: isAdmin ? MEMBER : ADMIN }, isAdmin ? `${name} não administra mais.` : `${name} agora administra a comunidade.`);
  };
  const expel = async () => {
    if (await confirm({ title: `Remover ${name} da comunidade?`, description: 'O que a pessoa escreveu continua aqui. Ela pode voltar a participar.', confirmLabel: 'Remover', destructive: true })) {
      run(remove, uid, `${name} saiu da comunidade.`);
    }
  };

  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <UserAvatar name={name} photoUrl={profile?.photo_url} size="md" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-foreground">{name}{uid === user.uid && ' (você)'}</p>
        {about && <p className="text-xs text-muted-foreground">{about}</p>}
        {canManage && !isAdmin && tasks.length > 0 && <p className="text-xs text-muted-foreground">{tasks.map((key) => COMMUNITY_PERMISSION_LABELS[key]).join(' · ')}</p>}
      </div>
      {canManage && !isOwner && uid !== user.uid && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Opções de ${name}`}><MoreVertical className="h-5 w-5" aria-hidden="true" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {!isAdmin && <DropdownMenuItem className="min-h-11" onSelect={() => setChoosing(true)}>O que pode fazer</DropdownMenuItem>}
            <DropdownMenuItem className="min-h-11" onSelect={promote}>{isAdmin ? 'Deixar de ser administrador' : 'Tornar administrador'}</DropdownMenuItem>
            <DropdownMenuItem className="min-h-11 text-destructive" onSelect={expel}>Remover da comunidade</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {choosing && <TasksDialog communityId={community.id} person={person} name={name} onClose={() => setChoosing(false)} />}
    </li>
  );
}

function TasksDialog({ communityId, person, name, onClose }) {
  const save = useSetCommunityMemberPermissions(communityId);
  const [permissions, setPermissions] = useState(() => Object.fromEntries(
    Object.keys(COMMUNITY_PERMISSION_LABELS).map((key) => [key, person.permissions?.[key] === true]),
  ));
  const submit = async () => {
    if (await run(save, { uid: person.user_id, permissions }, 'Tarefas salvas.')) onClose();
  };
  return (
    <FormDialog
      title={`O que ${name} pode fazer`} description="Além de comentar e conversar, que todo participante já pode."
      submitLabel="Salvar" pending={save.isPending} onSubmit={submit} onClose={onClose}
    >
      {Object.entries(COMMUNITY_PERMISSION_LABELS).map(([key, label]) => (
        <label key={key} htmlFor={`task-${key}`} className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium text-foreground">
          {label}
          <Switch id={`task-${key}`} checked={permissions[key]} onCheckedChange={(on) => setPermissions({ ...permissions, [key]: on })} />
        </label>
      ))}
    </FormDialog>
  );
}
