import { CalendarHeart, Car, Footprints, Sparkles } from 'lucide-react';

const WAYS = [
  { icon: Footprints, title: 'Passeios', text: 'Leve os cães para caminhar.' },
  { icon: Car, title: 'Transporte', text: 'Leve animais a consultas e feiras.' },
  { icon: CalendarHeart, title: 'Eventos', text: 'Ajude em feiras de adoção e arrecadações.' },
  { icon: Sparkles, title: 'Cuidados', text: 'Limpeza, alimentação e socialização.' },
];

/** O que uma pessoa voluntária faz num abrigo. */
export default function WaysToHelp() {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {WAYS.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm text-foreground"><strong>{title}.</strong> {text}</p>
        </li>
      ))}
    </ul>
  );
}
