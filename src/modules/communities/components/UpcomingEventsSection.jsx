/** Perfil › Próximos eventos: os que a pessoa marcou "vou" ou "talvez". */
import { Link } from 'react-router-dom';
import EventCard from '@/components/EventCard';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { useMyUpcomingCommunityEvents } from '../hooks/useCommunities';

export function UpcomingEventsSection({ userUid }) {
  const query = useMyUpcomingCommunityEvents(userUid);
  return (
    <section id="proximos-eventos" className="space-y-3">
      <h2 className="text-lg font-bold text-foreground">Próximos eventos</h2>
      <QueryState queries={[query]} what="os eventos">
        {() => (query.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Os eventos em que você marcar presença aparecem aqui. <Link to="/eventos" className="font-semibold text-primary underline">Ver a agenda</Link>
          </p>
        ) : (
          <ul className="space-y-3">
            {query.data.map((e) => (
              <li key={e.id}><EventCard to={`/comunidade/${e.community_id}/eventos/${e.id}`} kind="Comunidade" title={e.title || 'Evento'} start={e.starts_at} end={e.ends_at} place={e.location} /></li>
            ))}
          </ul>
        ))}
      </QueryState>
    </section>
  );
}

export default UpcomingEventsSection;
