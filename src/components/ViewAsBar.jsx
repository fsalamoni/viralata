/** Faixa presente em toda página enquanto a administração vê o site como outra pessoa. */
import { Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { VIEW_AS, setViewAs } from '@/core/lib/viewAs';

export default function ViewAsBar() {
  const { viewAs } = useAuth();
  if (!viewAs) return null;
  return (
    <section
      aria-label="Ver como outra pessoa" data-testid="view-as-bar"
      className="fixed inset-x-2 z-40 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm text-foreground shadow-lg"
      style={{ bottom: 'calc(var(--bottom-tab-bar-height, 0px) + 0.5rem)' }}
    >
      <p className="flex items-start gap-2">
        <Eye className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong>Vendo como: {VIEW_AS[viewAs].label}.</strong>{' '}
          {viewAs !== 'visitante' && 'O que você fizer aqui vale de verdade na sua conta.'}
        </span>
      </p>
      <Button size="sm" variant="outline" className="shrink-0" onClick={() => setViewAs(null)}>Voltar</Button>
    </section>
  );
}
