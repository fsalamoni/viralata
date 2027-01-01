import { Link } from 'react-router-dom';
import { HeartHandshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';

/** Convite na página do abrigo; leva à inscrição com o abrigo já escolhido. */
export function VolunteerCtaCard({ clubId, clubName }) {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1);
  if (!enabled || !clubId) return null;

  return (
    <section className="arena-section-card rounded-[calc(24px*var(--round))] border-primary/20 bg-primary/5">
      <div className="arena-section-card-body flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10">
          <HeartHandshake className="h-6 w-6 text-primary" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-[1_1_12rem]">
          <h3 className="text-base font-semibold text-foreground">Seja voluntário</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Ajude {clubName || 'este abrigo'} com passeios, transporte, eventos e cuidados.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to={`/voluntarios/seja?abrigo=${clubId}`}>Quero ser voluntário</Link>
        </Button>
      </div>
    </section>
  );
}

export default VolunteerCtaCard;
