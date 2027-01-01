/** Meus acessos › Abrigo. O link de convite da equipe chega aqui com `?codigo=`. */
import { useNavigate, useSearchParams } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { Building2 } from 'lucide-react';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { PERSONA_TYPE } from '@/core/domain/personas';
import { useEnterGroup } from '@/core/hooks/useEnterGroup';
import { useRoles } from '@/core/hooks/useRoles';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import TeamInvite from '@/modules/organizations/components/TeamInvite';
import { useJoinClub, useMyClubInvites, useMyClubs } from '@/modules/organizations/hooks/useClubs';
import GroupEntry from './GroupEntry';

const LINKS = {
  createTo: '/organizacoes/criar', createLabel: 'Cadastrar um abrigo', browseTo: '/organizacoes', browseLabel: 'Procurar um abrigo',
};

export default function ShelterEntry() {
  const enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_SHELTER_STAFF);
  const navigate = useNavigate();
  const { canCreate } = useRoles();
  const enter = useEnterGroup(PERSONA_TYPE.SHELTER_STAFF);
  const mine = useMyClubs({ enabled });
  const { data: invites = [] } = useMyClubInvites();
  const join = useJoinClub();
  const code = useSearchParams()[0].get('codigo') || '';
  if (!enabled) return <FlagOff to="/organizacoes" />;

  const open = async (id) => {
    await enter(id).catch(() => {});
    navigate(`/organizacoes/${id}/admin`, { replace: true });
  };
  return (
    <GroupEntry
      testId="shelter-entry" title="Entrar no abrigo"
      hint={code ? 'Você recebeu um convite para a equipe. Toque em Entrar para aceitar.' : 'Escolha um dos seus, use um código de convite ou cadastre o seu.'}
      icon={Building2} image="logo_url" mine={mine} mineLabel="Os seus abrigos" join={join} onOpen={open}
      links={LINKS} canCreate={canCreate.clubs} codeExample="Ex.: ABCD2345" initialCode={code}
    >
      {invites.map((invite) => <TeamInvite key={invite.id} invite={invite} onAccepted={() => open(invite.club_id)} />)}
    </GroupEntry>
  );
}
