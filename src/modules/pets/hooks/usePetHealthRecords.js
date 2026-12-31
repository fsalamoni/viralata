import { useQuery } from '@tanstack/react-query';
import { listHealthRecords } from '@/modules/pets/services/petHealthRecordsService';

/** Vacinas e vermífugos do pet: os únicos registros de saúde que o público lê. */
export function usePetHealthRecords(petId) {
  return useQuery({
    queryKey: ['pet', petId, 'health_records'],
    queryFn: () => listHealthRecords(petId),
    enabled: Boolean(petId),
    staleTime: 1000 * 60 * 2,
  });
}
