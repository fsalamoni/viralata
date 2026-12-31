import { Link } from 'react-router-dom';
import { ChevronRight, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useUserVolunteerRosters } from '@/modules/shelter/hooks/useVolunteerProfile';

/** Resumo do voluntariado no /perfil. O detalhe fica em /perfil/voluntario. */
export function VolunteerSection() {
  const { user } = useAuth();
  const { data: rosters = [], isLoading } = useUserVolunteerRosters(user?.uid);
  if (!user?.uid) return null;
  if (isLoading) return <Skeleton className="h-28 w-full rounded-[24px]" />;

  const count = rosters.filter((r) => r.status !== 'left').length;
  return (
    <section className="arena-section-card rounded-[24px]" data-testid="volunteer-section">
      <div className="arena-section-card-body flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <Heart className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-[1_1_12rem]">
          <h3 className="text-base font-semibold text-foreground">Voluntariado</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {count === 0 && 'Ajude um abrigo com passeios, transporte, eventos e cuidados.'}
            {count === 1 && 'Você ajuda 1 abrigo. Veja sua agenda, escalas e tarefas.'}
            {count > 1 && `Você ajuda ${count} abrigos. Veja sua agenda, escalas e tarefas.`}
          </p>
        </div>
        <Button asChild>
          <Link to={count ? '/perfil/voluntario' : '/voluntarios/seja'}>
            {count ? 'Abrir minha agenda' : 'Quero ser voluntário'}
            <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

export default VolunteerSection;
