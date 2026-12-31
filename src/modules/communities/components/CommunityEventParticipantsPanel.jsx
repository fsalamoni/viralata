/** Presença num evento da comunidade: a minha resposta e, para quem entrou, quem vai. */
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, HelpCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { QueryState, Section, run } from '@/modules/shelter/components/operations/shared';
import { COMMUNITY_EVENT_RSVP } from '../domain/constants';
import {
  useCommunityEventRsvps, useRemoveCommunityEventRsvp, useSetCommunityEventRsvp,
} from '../hooks/useCommunities';

const ANSWERS = [
  { value: COMMUNITY_EVENT_RSVP.GOING, label: 'Vou', group: 'Vão', icon: Check },
  { value: COMMUNITY_EVENT_RSVP.MAYBE, label: 'Talvez', group: 'Talvez', icon: HelpCircle },
  { value: COMMUNITY_EVENT_RSVP.NOT_GOING, label: 'Não vou', group: 'Não vão', icon: X },
];

export default function CommunityEventParticipantsPanel({ event, isPast }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const query = useCommunityEventRsvps(event.id);
  const answer = useSetCommunityEventRsvp(event.id);
  const clear = useRemoveCommunityEventRsvp(event.id);
  const mine = query.data?.find((r) => r.user_id === user?.uid)?.status;
  const pending = answer.isPending || clear.isPending;

  // Tocar de novo na mesma resposta desfaz.
  const respond = (value) => {
    if (!user) navigate('/login', { state: { from: location } });
    else if (mine === value) run(clear, undefined, 'Resposta retirada.');
    else run(answer, value, 'Resposta registrada.');
  };

  return (
    <>
      {!isPast && (
        <Section title="Você vai?" description="Sua resposta ajuda quem organiza a se preparar.">
          <div className="grid grid-cols-3 gap-2 sm:flex">
            {ANSWERS.map(({ value, label, icon: Icon }) => (
              <Button key={value} variant={mine === value ? 'default' : 'outline'} aria-pressed={mine === value} disabled={pending} onClick={() => respond(value)} className="px-3">
                <Icon className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" /> {label}
              </Button>
            ))}
          </div>
        </Section>
      )}
      {user && (
        <Section title="Respostas">
          <QueryState queries={[query]} what="as respostas">
            {() => (query.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguém respondeu ainda.</p>
            ) : (
              <div className="space-y-5">
                {ANSWERS.map(({ value, group }) => [group, query.data.filter((r) => r.status === value)]).filter(([, list]) => list.length).map(([group, list]) => (
                  <div key={group}>
                    <h4 className="mb-2 text-sm font-semibold text-muted-foreground">{group} ({list.length})</h4>
                    <ul className="flex flex-wrap gap-x-5 gap-y-3">
                      {list.map((r) => (
                        <li key={r.id} className="flex min-w-0 items-center gap-2 text-sm text-foreground">
                          <UserAvatar name={r.user_name} photoUrl={r.user_photo} size="sm" />
                          <span className="truncate">{r.user_name}{r.user_id === event.created_by && <span className="text-muted-foreground"> (organiza)</span>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </QueryState>
        </Section>
      )}
    </>
  );
}
