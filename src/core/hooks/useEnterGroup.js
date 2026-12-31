import { buildPersonaKey } from '@/core/domain/personas';
import { useActivePersona } from '@/core/hooks/useActivePersona';

/** Passa para o acesso daquele abrigo ou daquela comunidade (o menu muda junto). */
export function useEnterGroup(personaType) {
  const { enablePersona, setActive } = useActivePersona();
  return async (id) => {
    const key = buildPersonaKey(personaType, id);
    await enablePersona(key);
    await setActive(key);
  };
}
