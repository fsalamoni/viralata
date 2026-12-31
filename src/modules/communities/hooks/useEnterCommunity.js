import { PERSONA_TYPE, buildPersonaKey } from '@/core/domain/personas';
import { useActivePersona } from '@/core/hooks/useActivePersona';

/** Passa para o acesso daquela comunidade (o menu muda junto). */
export function useEnterCommunity() {
  const { enablePersona, setActive } = useActivePersona();
  return async (communityId) => {
    const key = buildPersonaKey(PERSONA_TYPE.COMMUNITY_STAFF, communityId);
    await enablePersona(key);
    await setActive(key);
  };
}
