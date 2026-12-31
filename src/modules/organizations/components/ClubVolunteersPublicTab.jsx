import { Link } from 'react-router-dom';
import { HeartHandshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import WaysToHelp from '@/modules/shelter/components/WaysToHelp';

/** Aba pública "Voluntários": como ajudar e um único caminho de inscrição. */
export default function ClubVolunteersPublicTab({ clubId, club }) {
  return (
    <section className="arena-section-card">
      <div className="arena-section-card-body space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-foreground">Seja voluntário</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Você escolhe como e quando ajudar {club?.name || 'este abrigo'}.
          </p>
        </div>
        <WaysToHelp />
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link to={`/voluntarios/seja?abrigo=${clubId}`}>
            <HeartHandshake className="mr-2 h-4 w-4" aria-hidden="true" /> Quero ser voluntário
          </Link>
        </Button>
      </div>
    </section>
  );
}
