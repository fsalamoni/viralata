/**
 * @fileoverview useShelterPetRecords — agrega uma subcoleção operacional
 * de TODOS os pets do abrigo.
 *
 * As subcoleções operacionais do pet (vet_visits, treatments, care_log,
 * medications, health_records, adopters_history, devolutions) vivem em
 * `pets/{petId}/...` e NÃO carregam `shelter_club_id`. Por isso a agregação
 * é feita por-pet: pega os pets do abrigo (`useMyPets`) e consulta a
 * subcoleção de cada um, achatando o resultado e anexando os dados do pet
 * (`_petId`, `_petName`, ...). Casa exatamente com o pedido "de cada pet
 * vinculado ao abrigo".
 *
 * @param {string} orgId — clubId do abrigo.
 * @param {{ key: string, listFn: (petId: string) => Promise<object[]> }} config
 * @returns {{ records: object[], failed: number, isLoading: boolean, isError: boolean, refetch: () => void }}
 *   `failed`: quantos pets não puderam ser lidos.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listShelterActiveMedications } from '@/modules/pets/services/petMedicalService';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { petNumber } from '@/modules/pets/domain/petSummary';
import { PET_OPS_CONFIGS } from '@/modules/shelter/domain/operational/petOpsConfigs';
import { shelterMovements } from '@/modules/shelter/domain/operational/shelterReport';
import { logger } from '@/core/lib/logger';

const STALE_TIME_MS = 30_000;
const NONE = [];

export function useShelterPetRecords(orgId, config) {
  const {
    data: pets = NONE,
    isLoading: petsLoading,
    isError: petsError,
    refetch: refetchPets,
  } = useMyPets(orgId);

  // Primitivos no queryKey (evita loop de referência — D-REACT-QUERY-KEY-PRIMITIVES).
  const petIds = useMemo(() => pets.map((p) => p.id).sort(), [pets]);
  const petsById = useMemo(() => {
    const m = {};
    for (const p of pets) m[p.id] = p;
    return m;
  }, [pets]);

  const query = useQuery({
    queryKey: ['shelter-pet-records', config.key, orgId, petIds.join(',')],
    enabled: Boolean(orgId) && !petsLoading,
    staleTime: STALE_TIME_MS,
    queryFn: async () => {
      let failed = 0;
      const perPet = await Promise.all(
        pets.map(async (pet) => {
          try {
            const rows = await config.listFn(pet.id);
            return (rows || []).map((r) => ({
              ...r,
              _petId: pet.id,
              _petName: pet.name || pet.title || 'Sem nome',
              _petSeqLabel: petNumber(pet),
              _petSpecies: pet.species || null,
              _petStatus: pet.status || null,
              _petPhoto: Array.isArray(pet.photos) ? pet.photos[0] : (pet.photo_url || null),
            }));
          } catch (err) {
            // Um pet com falha (permissão/índice) não derruba a tabela toda, mas a tela avisa que falta.
            failed += 1;
            logger.warn('useShelterPetRecords', {
              msg: 'listFn falhou para um pet — ignorando',
              config: config.key,
              petId: pet.id,
              err: String(err?.message || err),
            });
            return [];
          }
        }),
      );
      return { rows: perPet.flat(), failed };
    },
  });

  return {
    pets,
    records: query.data?.rows ?? NONE,
    failed: query.data?.failed ?? 0,
    isLoading: petsLoading || query.isLoading,
    isError: petsError || query.isError,
    refetch: petsError ? refetchPets : query.refetch,
    petsById,
    petsCount: pets.length,
  };
}

/** Chegadas, adoções e voltas de todos os pets do abrigo, para o relatório. */
export function useShelterMovements(clubId) {
  const adoptions = useShelterPetRecords(clubId, PET_OPS_CONFIGS.adopters_history);
  const returns = useShelterPetRecords(clubId, PET_OPS_CONFIGS.devolutions);
  const { pets } = adoptions;
  const movements = useMemo(
    () => shelterMovements(pets, adoptions.records, returns.records),
    [pets, adoptions.records, returns.records],
  );
  return {
    pets,
    movements,
    failed: Math.max(adoptions.failed, returns.failed),
    isLoading: adoptions.isLoading || returns.isLoading,
    isError: adoptions.isError || returns.isError,
    refetch: () => { adoptions.refetch(); returns.refetch(); },
  };
}

/** Medicações em uso de todos os pets do abrigo. */
export function useShelterActiveMedications(clubId) {
  return useQuery({
    queryKey: ['shelter-pet-records', 'medications', clubId, 'active'],
    queryFn: () => listShelterActiveMedications(clubId),
    enabled: Boolean(clubId),
    staleTime: STALE_TIME_MS,
  });
}
