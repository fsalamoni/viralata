/**
 * @fileoverview FosterCtaCard — bloco "Lar temporário" no
 * perfil público do abrigo (TASK-132).
 *
 * Renderizado na aba Geral do ClubDetail, gated pela flag
 * `shelter_foster`. O botão leva à inscrição de voluntário com o abrigo e a
 * atividade "lar temporário" já marcados.
 */

import { Link } from 'react-router-dom';
import { Home as HomeIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';

export function FosterCtaCard({ clubId, clubName }) {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_FOSTER);
  if (!enabled || !clubId) return null;

  return (
    <section className="arena-section-card rounded-[calc(24px*var(--round))] border-accent/20 bg-accent/5" data-testid="foster-cta-card">
      <div className="arena-section-card-body flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10">
          <HomeIcon className="h-6 w-6 text-accent" />
        </div>
        <div className="min-w-0 flex-[1_1_12rem]">
          <h3 className="text-base font-semibold text-foreground">Lar temporário</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Acolha temporariamente pets de {clubName || 'este abrigo'} enquanto eles esperam por um lar definitivo.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/lares-temporarios">Saiba mais</Link>
          </Button>
          <Button asChild size="sm">
            <Link to={`/voluntarios/seja?abrigo=${clubId}&lar=1`}>Quero ser lar temporário</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export default FosterCtaCard;
