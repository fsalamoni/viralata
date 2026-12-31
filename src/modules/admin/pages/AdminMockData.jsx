/** Admin › Dados de demonstração: coloca e tira exemplos marcados como tal. */
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Skeleton } from '@/components/ui/skeleton';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { plural } from '@/core/utils/plural';
import { clearAll, getMockSummary, getStatus, loadAll } from '@/mocks/mockDataService';
import AdminPage from '../components/AdminPage';

const SUMMARY = getMockSummary();
const TOTAL = SUMMARY.reduce((sum, s) => sum + s.count, 0);

export default function AdminMockData() {
  const enabled = useFeatureFlag(FEATURE_FLAG.MOCK_DATA_PANEL);
  return (
    <AdminPage title="Dados de demonstração" description="Pets, abrigos e pessoas de mentira, para mostrar a plataforma funcionando.">
      {enabled ? <Panel /> : <p className="text-sm text-muted-foreground">Desligado. Ligue em <Link to="/admin/flags" className="text-primary underline">Recursos</Link>.</p>}
    </AdminPage>
  );
}

function Panel() {
  const { user } = useAuth();
  const { data: status, isLoading, refetch } = useQuery({ queryKey: ['mock-status'], queryFn: getStatus });
  const [errors, setErrors] = useState([]);
  const run = useMutation({
    mutationFn: (action) => action({ realUid: user.uid, realUserName: user.displayName || user.email }),
    onSettled: () => refetch(),
  });

  async function handle(action, question, done) {
    if (!(await confirmDialog(question))) return;
    try {
      const result = await run.mutateAsync(action);
      setErrors(result.errors || []);
      toast.success(done(result.total));
    } catch {
      toast.error('O servidor não respondeu. Tente de novo em alguns minutos.');
    }
  }

  if (isLoading) return <Skeleton className="h-32 w-full rounded-xl" />;
  if (status?._error) return <Button variant="outline" onClick={() => refetch()}>O servidor não respondeu. Tentar de novo</Button>;

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4">
      <p className="font-semibold text-foreground">
        {status.total ? `${plural(status.total, 'exemplo')} no ar agora.` : 'Nenhum exemplo no ar.'}
      </p>
      <p className="text-sm text-muted-foreground">Os exemplos aparecem para todo mundo que usa a plataforma. Tirar apaga só o que é de demonstração.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={run.isPending}
          onClick={() => handle(loadAll, {
            title: 'Colocar os exemplos no ar?', description: `${plural(TOTAL, 'registro')} de demonstração vão aparecer para todas as pessoas.`, confirmLabel: 'Colocar', destructive: false,
          }, () => 'Exemplos no ar.')}
        >
          {status.total ? 'Refazer os exemplos' : 'Colocar exemplos'}
        </Button>
        {status.total > 0 && (
          <Button
            variant="outline" disabled={run.isPending}
            onClick={() => handle(clearAll, {
              title: 'Tirar todos os exemplos?', description: 'Contas, pets e abrigos de verdade não são afetados.', confirmLabel: 'Tirar',
            }, (total) => `${plural(total, 'exemplo apagado', 'exemplos apagados')}.`)}
          >
            Tirar exemplos
          </Button>
        )}
      </div>
      {run.isPending && <p role="status" className="text-sm text-muted-foreground">Trabalhando. Pode levar um minuto.</p>}
      {errors.length > 0 && (
        <div className="text-sm text-destructive">
          <p>Uma parte não deu certo:</p>
          <ul className="list-disc pl-5">{errors.map((e, i) => <li key={i}>{SUMMARY.find((s) => s.collection === e.collection)?.label || e.collection}: {e.error}</li>)}</ul>
        </div>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-foreground">O que vem no pacote</summary>
        <ul className="mt-2 grid gap-1 text-muted-foreground sm:grid-cols-2">
          {SUMMARY.map((s) => <li key={s.collection}>{s.label}: {status.byCollection?.[s.collection] ?? 0} de {s.count}</li>)}
        </ul>
      </details>
    </section>
  );
}
