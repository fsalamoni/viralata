/** Radar de pets (`/radar`): avisa quando entra um pet que combina com a casa e a rotina da pessoa. */
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/ErrorState';
import PageHero from '@/components/PageHero';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useMyRadar, useSetRadarActive } from '../hooks/usePets';
import { useSiteText } from '@/core/lib/appearanceStore';

export default function RadarSettings() {
  const t = useSiteText();
  const { user, userProfile } = useAuth();
  const { data: radar, isLoading, isError, refetch } = useMyRadar(user?.uid);
  const setActive = useSetRadarActive();
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-2xl space-y-6 px-4 py-6');

  const active = radar?.active === true;
  // Sem as respostas sobre a casa o radar não tem o que comparar e avisaria de todos os pets.
  const knowsHome = Boolean(userProfile?.profile_completed);

  const change = (value) => setActive.mutate(value, {
    onSuccess: () => toast.success(value ? 'Radar ligado.' : 'Radar desligado.'),
    onError: () => toast.error('Não foi possível salvar. Tente de novo.'),
  });

  return (
    <div className={wrapperClass}>
      <PageHero title={t('radar.titulo')} description={t('radar.frase')} />

      {isLoading && <Skeleton className="h-24 w-full rounded-2xl" />}
      {isError && <ErrorState title="Não foi possível carregar o radar" onRetry={refetch} />}

      {!isLoading && !isError && !knowsHome && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div>
            <h2 className="text-lg font-bold text-foreground">Primeiro, conte sobre a sua casa</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              O radar compara cada pet novo com a sua moradia, rotina e família. São poucas perguntas de tocar.
            </p>
          </div>
          <Button asChild><Link to="/onboarding?edit=1">Responder <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link></Button>
        </section>
      )}

      {!isLoading && !isError && (knowsHome || active) && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
            <span>
              <span className="block font-bold text-foreground">Avisar quando surgir um pet compatível</span>
              <span className="block text-sm text-muted-foreground">{active ? 'Ligado' : 'Desligado'}</span>
            </span>
            <Switch aria-label="Avisar quando surgir um pet compatível" checked={active} disabled={setActive.isPending} onCheckedChange={change} />
          </label>
          {knowsHome && (
            <p className="border-t border-border pt-4 text-sm text-muted-foreground">
              O radar usa o que você contou sobre moradia, rotina e família.{' '}
              <Link to="/onboarding?edit=1" className="font-semibold text-primary underline">Mudar respostas</Link>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
