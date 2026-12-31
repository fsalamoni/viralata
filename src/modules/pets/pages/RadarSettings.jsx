import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useMyRadar, useSetRadarActive } from '../hooks/usePets';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import PageHero from '@/components/PageHero';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';

export default function RadarSettings() {
  const { user } = useAuth();
  const { data: radar, isLoading } = useMyRadar(user?.uid);
  const setActive = useSetRadarActive();

  const active = radar?.active === true;

  return (
    <div className={useArenaPageClasses('arena-page mx-auto max-w-2xl space-y-6 px-4 py-6')}>
      <PageHero
        eyebrow="Pets"
        title="Radar de Pets"
        description="Seja avisado assim que um pet compatível com você for cadastrado."
        actions={
          <Link to="/perfil" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Voltar ao perfil
          </Link>
        }
      />

      <section className="arena-section-card">
        <div className="arena-section-card-header">
          <h3 className="arena-section-card-title">Como funciona</h3>
          <p className="arena-section-card-description">
            O Radar compara cada pet novo com a sua casa, rotina, família e orçamento, como na lista de pets.
            Mudou algo? <Link to="/onboarding?edit=1" className="text-primary underline">Atualize seu perfil</Link>.
          </p>
        </div>
        <div className="arena-section-card-body">
          {isLoading ? (
            <Skeleton className="h-14 w-full rounded-lg" />
          ) : (
            <div className="flex items-center justify-between rounded-lg border border-border p-4">
              <div>
                <p className="text-sm font-medium">Avisar quando surgir um pet compatível</p>
                <p className="text-xs text-muted-foreground">
                  {active
                    ? 'Ligado. O aviso chega no sino do app.'
                    : 'Desligado.'}
                </p>
              </div>
              <Switch
                aria-label="Avisar quando surgir um pet compatível"
                checked={active}
                disabled={setActive.isPending}
                onCheckedChange={(v) => setActive.mutate(v)}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
