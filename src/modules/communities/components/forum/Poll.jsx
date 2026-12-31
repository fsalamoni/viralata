/** Enquete da conversa: toca para votar, toca em outra para mudar o voto. */
import { Check } from 'lucide-react';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import { plural } from '@/core/utils/plural';
import { run } from '@/modules/shelter/components/operations/shared';
import { usePollVotes, useVotePoll } from '../../hooks/useCommunityContent';

export default function Poll({ threadId, options, canVote }) {
  const { user } = useAuth();
  const { data: votes = [] } = usePollVotes(threadId);
  const vote = useVotePoll(threadId);
  const mine = votes.find((v) => v.id === user?.uid)?.option;

  return (
    <div className="space-y-2">
      <ul className="space-y-2" aria-label="Enquete">
        {options.map((option, i) => {
          const count = votes.filter((v) => v.option === i).length;
          const share = votes.length ? Math.round((count / votes.length) * 100) : 0;
          return (
            <li key={option}>
              <button
                type="button" disabled={!canVote || vote.isPending} aria-pressed={mine === i} onClick={() => mine !== i && run(vote, i)}
                className={cn('relative flex min-h-11 w-full items-center gap-2 overflow-hidden rounded-xl border px-3 text-left text-sm', mine === i ? 'border-primary font-semibold' : 'border-border', canVote && 'hover:border-primary/50')}
              >
                <span className="absolute inset-y-0 left-0 bg-primary/10" style={{ width: `${share}%` }} aria-hidden="true" />
                <span className="relative min-w-0 flex-1 break-words py-2 text-foreground">{option}</span>
                {mine === i && <Check className="relative h-4 w-4 shrink-0 text-primary" aria-label="Seu voto" />}
                <span className="relative shrink-0 text-xs text-muted-foreground">{share}%</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">{plural(votes.length, 'voto')}{canVote && mine === undefined && '. Toque numa opção para votar.'}</p>
    </div>
  );
}
