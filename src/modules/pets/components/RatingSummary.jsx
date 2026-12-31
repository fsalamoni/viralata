import { Star } from 'lucide-react';
import { plural } from '@/core/utils/plural';
import { useRatingSummary } from '../hooks/usePets';

/** "4,8 (3 avaliações)" de uma pessoa ou abrigo. Sem avaliação, não aparece. */
export default function RatingSummary({ uid }) {
  const { data } = useRatingSummary(uid);
  if (!data?.count) return null;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      <Star className="h-4 w-4 fill-highlight text-highlight" aria-hidden="true" />
      <span className="sr-only">Nota </span>
      {data.avg.toLocaleString('pt-BR')} ({plural(data.count, 'avaliação', 'avaliações')})
    </span>
  );
}
