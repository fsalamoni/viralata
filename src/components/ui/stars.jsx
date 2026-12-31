import { Star } from 'lucide-react';
import { cn } from '@/core/lib/utils';
import { plural } from '@/core/utils/plural';

const star = (on) => (on ? 'fill-highlight text-highlight' : 'text-muted-foreground/50');

/** Nota de 1 a 5, só para ler. */
export function Stars({ value }) {
  return (
    <span role="img" aria-label={`${value} de 5 estrelas`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn('h-4 w-4', star(n <= Math.round(value)))} aria-hidden="true" />)}
    </span>
  );
}

/** Escolha da nota: cada estrela é um `radio`, então teclado e leitor de tela já funcionam. */
export function StarsField({ value, onChange, label = 'Nota', name = 'nota' }) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="-ml-2 flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="relative cursor-pointer rounded-full p-2 focus-within:ring-2 focus-within:ring-ring">
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} aria-label={plural(n, 'estrela')} className="sr-only" />
            <Star className={cn('h-7 w-7', star(n <= value))} aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
