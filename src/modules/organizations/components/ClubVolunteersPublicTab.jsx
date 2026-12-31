import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarHeart, Car, Footprints, HeartHandshake, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

const WAYS_TO_HELP = [
  { icon: Footprints, title: 'Passeios', text: 'Leve os cães para caminhar.' },
  { icon: Car, title: 'Transporte', text: 'Leve animais a consultas e feiras.' },
  { icon: CalendarHeart, title: 'Eventos', text: 'Ajude em feiras de adoção e arrecadações.' },
  { icon: Sparkles, title: 'Cuidados', text: 'Limpeza, alimentação e socialização.' },
];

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
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {WAYS_TO_HELP.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <p className="text-sm text-foreground"><strong>{title}.</strong> {text}</p>
            </li>
          ))}
        </ul>
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link to={`/voluntarios/seja?abrigo=${clubId}`}>
            <HeartHandshake className="mr-2 h-4 w-4" aria-hidden="true" /> Quero ser voluntário
          </Link>
        </Button>
      </div>
    </section>
  );
}
