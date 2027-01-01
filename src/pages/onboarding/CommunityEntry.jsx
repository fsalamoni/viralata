/** Meus acessos › Comunidade. */
import { useNavigate } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { Users } from 'lucide-react';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { PERSONA_TYPE } from '@/core/domain/personas';
import { useEnterGroup } from '@/core/hooks/useEnterGroup';
import { useRoles } from '@/core/hooks/useRoles';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useJoinCommunityByCode, useMyCommunities } from '@/modules/communities/hooks/useCommunities';
import GroupEntry from './GroupEntry';

const LINKS = {
  createTo: '/comunidade/criar', createLabel: 'Criar comunidade', browseTo: '/comunidade', browseLabel: 'Procurar uma comunidade',
};

export default function CommunityEntry() {
  const enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_COMMUNITY_STAFF);
  const navigate = useNavigate();
  const { canCreate } = useRoles();
  const enter = useEnterGroup(PERSONA_TYPE.COMMUNITY_STAFF);
  const mine = useMyCommunities({ enabled });
  const join = useJoinCommunityByCode();
  if (!enabled) return <FlagOff to="/comunidade" />;

  const open = async (id) => {
    await enter(id).catch(() => {});
    navigate(`/comunidade/${id}`, { replace: true });
  };
  return (
    <GroupEntry
      testId="community-entry" title="Entrar na comunidade" hint="Escolha uma das suas, use um código de convite ou crie a sua."
      icon={Users} image="cover_url" mine={mine} mineLabel="As suas comunidades" join={join} onOpen={open}
      links={LINKS} canCreate={canCreate.communities} codeExample="Ex.: COM-ABC123"
    />
  );
}
