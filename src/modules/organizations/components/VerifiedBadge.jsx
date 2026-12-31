import { BadgeCheck } from 'lucide-react';
import { useIsVerified } from '../hooks/useVerification';

/** Selo ao lado do nome. Não mostra nada para abrigo sem verificação. */
export default function VerifiedBadge({ club, compact = false }) {
  if (!useIsVerified(club)) return null;
  if (compact) {
    return <BadgeCheck role="img" aria-label="Abrigo verificado" className="h-5 w-5 shrink-0 text-primary" />;
  }
  return (
    <span
      title="A equipe da Viralata conferiu a identidade e a existência deste abrigo."
      className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
    >
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Abrigo verificado
    </span>
  );
}
