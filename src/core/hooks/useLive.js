import { useEffect, useState } from 'react';

/**
 * Lista que se atualiza sozinha. `subscribe(id, onData, onError)` devolve a
 * função que encerra a escuta e precisa ser estável (função do service).
 */
export function useLive(subscribe, id) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return undefined;
    return subscribe(
      id,
      (data) => setState({ id, data }),
      () => setState({ id, isError: true }),
    );
  }, [subscribe, id, attempt]);

  const { data, isError = false } = state.id === id ? state : {};
  return {
    data: data || [],
    isLoading: Boolean(id) && !data && !isError,
    isError,
    refetch: () => { setState({}); setAttempt((n) => n + 1); },
  };
}
