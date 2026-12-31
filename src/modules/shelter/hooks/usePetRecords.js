/**
 * Registros de um pet (vacina, consulta, cuidado, adoção...): leitura por pet e
 * o que dá para fazer com cada um. Usado na página do pet e no painel do abrigo.
 */
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { PET_OPS_CONFIGS } from '../domain/operational/petOpsConfigs';
import { completion, lasts } from '../domain/operational/petOpsScheduling';

const recordsQuery = (petId, kind) => ({
  queryKey: ['pet', petId, kind],
  queryFn: () => PET_OPS_CONFIGS[kind].listFn(petId),
  enabled: Boolean(petId),
  staleTime: 1000 * 60 * 2,
});

export const usePetRecords = (petId, kind) => useQuery(recordsQuery(petId, kind));

/** Todos os tipos de uma vez. Um tipo que falha não esconde os outros. */
export function useAllPetRecords(petId) {
  const kinds = Object.keys(PET_OPS_CONFIGS);
  const results = useQueries({ queries: kinds.map((kind) => recordsQuery(petId, kind)) });
  return {
    records: Object.fromEntries(kinds.map((kind, i) => [kind, results[i].data ?? []])),
    isLoading: results.some((r) => r.isLoading),
    isError: results.some((r) => r.isError),
  };
}

/** Salvar, concluir e excluir, já com aviso na tela. Cada função devolve se deu certo. */
export function usePetRecordActions(kind, clubId) {
  const { user, isPlatformAdmin } = useAuth();
  const qc = useQueryClient();
  const config = PET_OPS_CONFIGS[kind];
  const actor = { uid: user?.uid, displayName: user?.displayName, email: user?.email, isPlatformAdmin };
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (run) => run(),
    onSuccess: () => Promise.all([['pet'], ['shelter-pet-records', kind]].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });

  async function attempt(run, done) {
    try {
      await mutateAsync(run);
      toast.success(done);
      return true;
    } catch (err) {
      toast.error(err?.code === 'permission-denied' ? 'Você não tem permissão para isso.' : 'Não deu certo. Tente de novo.');
      return false;
    }
  }

  return {
    isPending,
    save(petId, record, data) {
      // O id do abrigo no registro é o que faz o lembrete e o início do painel acharem o agendamento.
      const payload = clubId ? { shelter_club_id: clubId, ...data } : data;
      return attempt(
        () => (record ? config.updateFn(petId, record.id, payload, actor) : config.createFn(petId, payload, actor)),
        data.scheduled_for ? 'Agendado.' : 'Salvo.',
      );
    },
    complete: (petId, record) => attempt(
      () => config.updateFn(petId, record.id, completion(config.dateField), actor),
      lasts(config.dateField) ? 'Encerrado.' : 'Marcado como feito.',
    ),
    async remove(petId, record) {
      if (!(await confirmDialog({ title: 'Excluir este registro?', description: 'Não dá para desfazer.', confirmLabel: 'Excluir' }))) return false;
      return attempt(() => config.deleteFn(petId, record.id, actor), 'Registro excluído.');
    },
  };
}
