/** Eventos da comunidade: os próximos primeiro e os que já aconteceram recolhidos. */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Plus } from 'lucide-react';
import EventCard from '@/components/EventCard';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { parseTimestamp } from '@/core/utils/timestamp';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { COMMUNITY_PERMISSION } from '../domain/constants';
import { hasCommunityPermission } from '../domain/permissions';
import { useCommunityEvents } from '../hooks/useCommunities';
import { CommunityEventForm } from './CommunityEventForm';

function EventList({ events, communityId }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {events.map((e) => (
        <li key={e.id}>
          <EventCard to={`/comunidade/${communityId}/eventos/${e.id}`} title={e.title} start={e.starts_at} place={e.location} />
        </li>
      ))}
    </ul>
  );
}

export default function EventsTab({ communityId, membership, community }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const query = useCommunityEvents(communityId);
  const canManage = community?.owner_id === user?.uid
    || hasCommunityPermission(community, membership, COMMUNITY_PERMISSION.EVENTS, user?.uid);
  const newButton = canManage && (
    <Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Marcar evento</Button>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-foreground">Eventos</h2>
        {query.data?.length > 0 && newButton}
      </div>
      <QueryState queries={[query]} what="os eventos">
        {() => {
          const today = new Date().setHours(0, 0, 0, 0);
          const next = query.data.filter((e) => parseTimestamp(e.starts_at) >= today);
          const past = query.data.filter((e) => !next.includes(e)).reverse();
          return (
            <>
              {next.length > 0
                ? <EventList events={next} communityId={communityId} />
                : (
                  <EmptyState
                    icon={CalendarDays}
                    title="Nenhum evento marcado"
                    description={canManage ? 'Marque um passeio, um encontro ou uma conversa. As pessoas confirmam se vão.' : 'Quando a comunidade marcar um evento, ele aparece aqui.'}
                    action={!query.data.length && newButton}
                  />
                )}
              {past.length > 0 && (
                <details className="space-y-3">
                  <summary className="cursor-pointer py-2 text-sm font-medium text-muted-foreground">Já aconteceram ({past.length})</summary>
                  <EventList events={past} communityId={communityId} />
                </details>
              )}
            </>
          );
        }}
      </QueryState>
      {creating && (
        <CommunityEventForm communityId={communityId} onClose={() => setCreating(false)} onSaved={(id) => navigate(`/comunidade/${communityId}/eventos/${id}`)} />
      )}
    </div>
  );
}
