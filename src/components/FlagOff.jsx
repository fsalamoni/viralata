/**
 * Saída de uma página cujo recurso está desligado. Os recursos chegam do banco
 * depois da primeira tela: sem esperar, quem abre o link direto cai em outra página.
 */
import { Navigate } from 'react-router-dom';
import { useFeatureFlags } from '@/core/lib/FeatureFlagsContext';

/** @param {{ to: string }} props para onde ir com o recurso desligado */
export default function FlagOff({ to }) {
  const { isLoading } = useFeatureFlags();
  return isLoading ? <div aria-busy="true" className="min-h-[60vh]" /> : <Navigate to={to} replace />;
}
