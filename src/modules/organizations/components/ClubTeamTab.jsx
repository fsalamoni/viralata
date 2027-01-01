/**
 * Aba "Pessoas" do painel: quem pediu para entrar, quem já está na equipe (uma
 * linha por pessoa, que abre) e como chamar mais gente.
 */
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Edit2, MapPin, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { presetOf, withPreset } from '@/core/domain/roles';
import { useRoles } from '@/core/hooks/useRoles';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import { ContactLinks, PersonRow } from '@/modules/users/components/PersonRow';
import { CLUB_ROLE } from '@/modules/organizations/domain/constants';
import { MEMBER_PERMISSIONS, accessSummary, sortTeam } from '@/modules/organizations/domain/memberPermissions';
import { effectiveClubPermissions, isClubOwner } from '@/modules/organizations/domain/permissions';
import {
  useClubMembers, useRemoveMember, useSetMemberPermissions, useSetMemberRole,
} from '@/modules/organizations/hooks/useClubs';
import { ClubAddMembers } from './ClubAddMembers';
import { ClubJoinRequests } from './ClubJoinRequests';
import ClubMemberEditorDialog from './ClubMemberEditorDialog';
import InviteCodeCard from './InviteCodeCard';
import LeaveTeamButton from './LeaveTeamButton';

export default function ClubTeamTab({ club }) {
  const { user } = useAuth();
  const { data: members = [], isLoading, isError, refetch } = useClubMembers(club.id);
  const team = useMemo(() => sortTeam(club, members), [club, members]);
  const [editing, setEditing] = useState(null);

  return (
    <div className="space-y-6">
      <ClubJoinRequests club={club} />

      <section className="arena-section-card">
        <div className="arena-section-card-header">
          <h2 className="arena-section-card-title">Quem faz parte{team.length > 0 && ` (${team.length})`}</h2>
          <p className="arena-section-card-description">Toque no nome para falar com a pessoa ou mudar o que ela pode fazer.</p>
        </div>
        <div className="arena-section-card-body">
          {isLoading && (
            <div className="space-y-2" aria-busy="true" aria-label="Carregando a equipe">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          )}
          {isError && <ErrorState title="Não foi possível carregar a equipe" onRetry={refetch} />}
          <ul className="space-y-2">
            {team.map((member) => (
              <TeamMember key={member.id} club={club} member={member} isMe={member.user_id === user?.uid} onEdit={() => setEditing(member)} />
            ))}
          </ul>
        </div>
      </section>

      <InviteCodeCard club={club} />
      <ClubAddMembers club={club} />

      {editing && (
        <ClubMemberEditorDialog clubId={club.id} member={editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function TeamMember({ club, member, isMe, onEdit }) {
  const setPermissions = useSetMemberPermissions(club.id);
  const setRole = useSetMemberRole(club.id);
  const removeMember = useRemoveMember(club.id);
  const owner = isClubOwner(club, member);
  const admin = member.role === CLUB_ROLE.ADMIN;
  const permissions = effectiveClubPermissions(club, member);
  // Administrador antigo com acesso limitado continua mostrando o que pode.
  const limited = !admin || Boolean(member.permissions);
  const { presets } = useRoles();
  const preset = limited ? presetOf(presets, permissions) : null;
  const [adjusting, setAdjusting] = useState(false);
  const busy = setPermissions.isPending || setRole.isPending || removeMember.isPending;
  const name = member.user_name || 'esta pessoa';

  const run = async (action, success) => {
    try {
      await action();
      if (success) toast.success(success);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
    }
  };

  const toggleAdmin = async () => {
    const ok = await confirmDialog(admin
      ? { title: `Tirar ${name} da administração?`, description: 'A pessoa continua na equipe, sem acesso ao painel. Depois é só marcar o que ela pode fazer.', confirmLabel: 'Tirar' }
      : { title: `Deixar ${name} administrar o abrigo?`, description: 'A pessoa passa a poder tudo no painel, inclusive mudar a equipe e os dados do abrigo.', confirmLabel: 'Deixar administrar', destructive: false });
    if (ok) await run(() => setRole.mutateAsync({ member, role: admin ? CLUB_ROLE.MEMBER : CLUB_ROLE.ADMIN }));
  };

  const remove = async () => {
    const ok = await confirmDialog({
      title: `Remover ${name} da equipe?`,
      description: 'A pessoa perde o acesso ao painel e o código de convite atual deixa de valer.',
      confirmLabel: 'Remover',
    });
    if (ok) await run(() => removeMember.mutateAsync(member), 'Pessoa removida. Se precisar, gere outro código de convite.');
  };

  return (
    <PersonRow
      name={member.user_name}
      photoUrl={member.photo_url}
      summary={[member.title, preset?.label, accessSummary({ owner, admin, permissions })].filter(Boolean).join(' · ')}
      badges={isMe && <Badge variant="outline">Você</Badge>}
    >
      <ContactLinks phone={member.phone} whatsapp={member.whatsapp || member.phone} email={member.user_email} />
      {member.address && (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {member.address}
        </p>
      )}

      {!owner && !isMe && (
        <fieldset disabled={busy} className="space-y-3">
          <legend className="mb-2 font-semibold text-foreground">O que pode fazer no painel</legend>
          <label className="flex items-start gap-3">
            <Switch checked={admin} onCheckedChange={toggleAdmin} disabled={busy} className="mt-0.5" />
            <span>
              <span className="block font-medium text-foreground">Administrar o abrigo</span>
              <span className="block text-xs text-muted-foreground">Pode tudo, inclusive mudar a equipe.</span>
            </span>
          </label>
          {limited && presets.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Cargo de ${name}`}>
                {presets.map((p) => (
                  <label key={p.id} className={cn('inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 font-medium focus-within:ring-2 focus-within:ring-ring', p === preset ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-muted')}>
                    <input
                      type="radio" className="sr-only" name={`cargo-${member.id}`} checked={p === preset}
                      onChange={() => run(() => setPermissions.mutateAsync({ member, permissions: withPreset(p, permissions) }), `${name} agora tem o cargo ${p.label}.`)}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{preset ? preset.description : 'Escolha um cargo pronto ou marque ponto a ponto.'}</p>
              <Button type="button" size="sm" variant="ghost" aria-expanded={adjusting} onClick={() => setAdjusting((v) => !v)}>{adjusting ? 'Fechar o ajuste' : 'Ajustar ponto a ponto'}</Button>
            </div>
          )}
          {limited && (presets.length === 0 || adjusting) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {MEMBER_PERMISSIONS.map(({ key, label, description }) => (
                <label key={key} className="flex min-h-[2.75rem] cursor-pointer items-start gap-3">
                  <Checkbox
                    className="mt-0.5"
                    checked={permissions[key]}
                    disabled={busy}
                    onCheckedChange={(checked) => run(() => setPermissions.mutateAsync({ member, permissions: { ...permissions, [key]: checked === true } }))}
                  />
                  <span>
                    <span className="block font-medium text-foreground">{label}</span>
                    <span className="block text-xs text-muted-foreground">{description}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}

      {(!owner || isMe) && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Edit2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Editar dados
          </Button>
          {!owner && isMe && <LeaveTeamButton club={club} />}
          {!owner && !isMe && (
            <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={remove}>
              <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Remover da equipe
            </Button>
          )}
        </div>
      )}
    </PersonRow>
  );
}
