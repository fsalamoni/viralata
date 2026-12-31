/**
 * @fileoverview Hooks React Query para o módulo de Pets
 */
import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  getAvailablePets, countAvailablePets, getPetById, getPetsByOwner,
  createPet, transferPetToClub, updatePet, deletePet, completePetAdoption, normalizePetPhotoUrls,
} from '../services/petService';
import {
  createInterest, getInterestsByPet, getInterestsByUser, updateInterestStatus,
  deleteInterest,
} from '../services/interestService';
import { getMyRadar, setRadarActive } from '../services/petRadarService';
import { createRating, getMyRatingForPet, getRatingsForUser, summarizeRatings } from '../services/ratingService';
import { filterCompatiblePets, sortByRelevance } from '../domain/matching';
import { assignRescueNumber } from '@/modules/shelter/services/shelterAnimalService';
import { logger } from '@/core/lib/logger';

// ─── Pets ────────────────────────────────────────────────────────────────────

export function useAvailablePets(filters = {}) {
  return useQuery({
    queryKey: ['pets', 'available', filters],
    queryFn: () => getAvailablePets(filters),
    staleTime: 1000 * 60 * 2,
  });
}

export function useAvailablePetsCount() {
  return useQuery({
    queryKey: ['pets', 'available', 'count'],
    queryFn: countAvailablePets,
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Feed de pets. Mostra TODOS os pets disponíveis que passam pelos filtros do
 * usuário (espécie, porte, cidade/raio), sem esconder nenhum animal. O perfil
 * comportamental do adotante é usado apenas como ordenação suave: os pets
 * compatíveis aparecem primeiro, e os demais logo em seguida — nunca ocultos.
 * (Item 4: "todos os animais inseridos na plataforma devem aparecer no feed,
 * respeitados os filtros e definições aplicadas pelo usuário".)
 */
export function usePetFeed(filters = {}) {
  const { userProfile } = useAuth();
  const query = useAvailablePets(filters);
  const data = useMemo(() => {
    const all = Array.isArray(query.data) ? query.data : [];
    if (!userProfile) return sortByRelevance(all);
    const compatible = filterCompatiblePets(all, userProfile);
    const compatibleIds = new Set(compatible.map((p) => p.id));
    const rest = all.filter((p) => !compatibleIds.has(p.id));
    return [...sortByRelevance(compatible), ...sortByRelevance(rest)];
  }, [query.data, userProfile]);
  return { ...query, data };
}

export function usePet(petId) {
  return useQuery({
    queryKey: ['pets', petId],
    queryFn: () => getPetById(petId),
    enabled: Boolean(petId),
    staleTime: 1000 * 60 * 5,
  });
}

export function useMyPets(ownerId) {
  return useQuery({
    queryKey: ['pets', 'owner', ownerId],
    queryFn: () => getPetsByOwner(ownerId),
    enabled: Boolean(ownerId),
    staleTime: 1000 * 60 * 2,
  });
}

/** Pets recentes de quem cuida: poucos, para a página pública não ler o abrigo inteiro. */
export function useOtherPets(ownerId) {
  return useQuery({
    queryKey: ['pets', 'owner', ownerId, 'recent'],
    queryFn: () => getPetsByOwner(ownerId, 12),
    enabled: Boolean(ownerId),
    staleTime: 1000 * 60 * 5,
  });
}

/** Número de resgate do abrigo (C-00001/26). Se falhar, o pet já está salvo: não é erro para a pessoa. */
function giveRescueNumber(petId, clubId, pet, actor) {
  return assignRescueNumber(petId, { clubId, species: pet.species, date: pet.rescue_date || undefined, actor })
    .catch((err) => logger.warn('assignRescueNumber', { petId, err: String(err) }));
}

export function useCreatePet() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (petData) => {
      const petId = await createPet(petData, user);
      if (petData.owner_type === 'organization') await giveRescueNumber(petId, petData.owner_id, petData, user);
      return petId;
    },
    onSuccess: (petId, petData) => {
      qc.setQueryData(['pets', petId], {
        id: petId,
        ...petData,
        photos: normalizePetPhotoUrls(petData?.photos),
        status: petData?.status || 'available',
      });
      qc.invalidateQueries({ queryKey: ['pets'] });
    },
  });
}

export function useUpdatePet() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ petId, updates }) => {
      const result = await updatePet(petId, updates, user);
      const pet = qc.getQueryData(['pets', petId]);
      if (pet?.owner_type === 'organization' && !pet.rescue_number) await giveRescueNumber(petId, pet.owner_id, { ...pet, ...updates }, user);
      return result;
    },
    onSuccess: (_, { petId, updates }) => {
      const hasPhotos = Object.hasOwn(updates || {}, 'photos');
      qc.setQueryData(['pets', petId], (current) => ({
        ...(current || { id: petId }),
        ...updates,
        photos: hasPhotos
          ? normalizePetPhotoUrls(updates?.photos)
          : normalizePetPhotoUrls(current?.photos),
      }));
      qc.invalidateQueries({ queryKey: ['pets'] });
      qc.invalidateQueries({ queryKey: ['pet', petId] });
    },
  });
}

export function useTransferPetToClub() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pet, clubId }) => {
      await transferPetToClub(pet.id, clubId, user);
      await giveRescueNumber(pet.id, clubId, pet, user);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pets'] });
    },
  });
}

export function useDeletePet() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (petId) => deletePet(petId, user),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pets'] }),
  });
}

export function useCompleteAdoption() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ petId, adoptedByUid }) => completePetAdoption(petId, adoptedByUid, user),
    onSuccess: () => Promise.all(['pets', 'pet', 'interests'].map((key) => qc.invalidateQueries({ queryKey: [key] }))),
  });
}

// ─── Interesses ──────────────────────────────────────────────────────────────

export function useInterestsByPet(petId) {
  return useQuery({
    queryKey: ['interests', 'pet', petId],
    queryFn: () => getInterestsByPet(petId),
    enabled: Boolean(petId),
    staleTime: 1000 * 30,
  });
}

export function useInterestsByUser(userId) {
  return useQuery({
    queryKey: ['interests', 'user', userId],
    queryFn: () => getInterestsByUser(userId),
    enabled: Boolean(userId),
    staleTime: 1000 * 60,
  });
}

/**
 * Hook que permite ao próprio usuário remover um interesse que registrou.
 * Usado na página `Meus Interesses`. O backend (firestore.rules) garante que
 * só o próprio dono do doc pode deletar.
 */
export function useDeleteInterest() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (petId) => deleteInterest(petId, user.uid),
    onSuccess: (_, petId) => {
      qc.invalidateQueries({ queryKey: ['interests', 'user', user?.uid] });
      qc.invalidateQueries({ queryKey: ['interests', 'pet', petId] });
      qc.invalidateQueries({ queryKey: ['interests', 'has', petId, user?.uid] });
    },
  });
}

export function useCreateInterest() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    // Aceita tanto `petId` (string) quanto `{ petId, formAnswers }` — o feed
    // registra interesse rápido sem respostas; a página do pet envia o
    // formulário de adoção preenchido.
    mutationFn: (input) => {
      const petId = typeof input === 'string' ? input : input?.petId;
      const formAnswers = typeof input === 'string' ? null : input?.formAnswers ?? null;
      return createInterest(petId, user.uid, user, formAnswers, input?.applicantForm ?? null);
    },
    onSuccess: (_, input) => {
      const petId = typeof input === 'string' ? input : input?.petId;
      qc.invalidateQueries({ queryKey: ['interests', 'pet', petId] });
      qc.invalidateQueries({ queryKey: ['interests', 'has', petId, user?.uid] });
    },
  });
}

export function useUpdateInterestStatus() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ petId, userId, status, conversationId }) => updateInterestStatus(
      petId,
      userId,
      status,
      user,
      { conversationId },
    ),
    onSuccess: (_, { petId }) => qc.invalidateQueries({ queryKey: ['interests', 'pet', petId] }),
  });
}

// ─── Radar de Pets ───────────────────────────────────────────────────────────

export function useMyRadar(uid) {
  return useQuery({
    queryKey: ['pet_radar', uid],
    queryFn: () => getMyRadar(uid),
    enabled: Boolean(uid),
    staleTime: 1000 * 60,
  });
}

export function useSetRadarActive() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (active) => setRadarActive(user.uid, active),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pet_radar', user?.uid] }),
  });
}

// ─── Avaliações pós-adoção ───────────────────────────────────────────────────

export function useMyRatingForPet(petId, raterUid) {
  return useQuery({
    queryKey: ['adoption_ratings', 'mine', petId, raterUid],
    queryFn: () => getMyRatingForPet(petId, raterUid),
    enabled: Boolean(petId && raterUid),
    staleTime: 1000 * 60,
  });
}

export function useCreateRating() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => createRating(input, user),
    onSuccess: (_, { petId, ratedUid }) => {
      qc.invalidateQueries({ queryKey: ['adoption_ratings', 'mine', petId, user?.uid] });
      qc.invalidateQueries({ queryKey: ['adoption_ratings', 'user', ratedUid] });
    },
  });
}

/** Nota média de quem já doou ou adotou: { avg, count }. */
export function useRatingSummary(uid) {
  return useQuery({
    queryKey: ['adoption_ratings', 'user', uid],
    queryFn: async () => summarizeRatings(await getRatingsForUser(uid)),
    enabled: Boolean(uid),
    staleTime: 1000 * 60 * 5,
  });
}
