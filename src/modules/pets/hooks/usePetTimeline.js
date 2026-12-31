import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listTimelineEvents } from '@/modules/shelter/services/timelineService';
import { useAllPetRecords } from '@/modules/shelter/hooks/usePetRecords';
import { buildPetTimeline } from '../domain/petTimeline';
import { listPetLog } from '../services/petLogService';
import { usePetNotes } from './usePetNotes';

/** Linha do tempo do pet, montada com os mesmos dados que as outras abas já leram. */
export function usePetTimeline(pet) {
  const { records, isLoading: loadingRecords } = useAllPetRecords(pet.id);
  const { data: notes, isLoading: loadingNotes } = usePetNotes(pet.id);
  const { data: logs, isLoading: loadingLogs } = useQuery({
    queryKey: ['pet', pet.id, 'pet_audit_log'],
    queryFn: () => listPetLog(pet.id, 200),
    staleTime: 1000 * 60,
  });
  const clubId = pet.owner_type === 'organization' ? pet.owner_id : null;
  const { data: shelterEvents, isLoading: loadingEvents } = useQuery({
    queryKey: ['pet', pet.id, 'timeline', clubId],
    queryFn: () => listTimelineEvents(pet.id, clubId),
    enabled: Boolean(clubId),
    staleTime: 1000 * 60,
  });
  const events = useMemo(
    () => buildPetTimeline({ pet, records, logs, notes, events: shelterEvents }),
    [pet, records, logs, notes, shelterEvents],
  );
  return { events, isLoading: loadingRecords || loadingNotes || loadingLogs || loadingEvents };
}
