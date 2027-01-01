/** Faixa presente em toda página enquanto a aba mostra uma aparência que ainda não foi publicada. */
import { Link, useLocation } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { setPreviewAppearance } from '@/core/lib/appearanceStore';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useAppearanceEditor } from '../hooks/useAppearanceAdmin';

const EDITOR = '/admin/aparencia';

export default function AppearancePreviewBar() {
  const { isPlatformAdmin } = useAuth();
  const { pathname } = useLocation();
  const { changes, save, publish } = useAppearanceEditor();
  const busy = save.isPending || publish.isPending;

  const run = (action, done) => action.mutateAsync()
    .then(() => toast.success(done))
    .catch(() => toast.error('Não foi possível salvar. Nada mudou para as outras pessoas.'));

  return (
    <section
      aria-label="Prévia da aparência"
      data-testid="appearance-preview-bar"
      className="fixed inset-x-2 z-40 mx-auto max-w-3xl rounded-xl border border-border bg-card p-3 text-sm text-foreground shadow-lg sm:flex sm:items-center sm:justify-between sm:gap-4"
      style={{ bottom: 'calc(var(--bottom-tab-bar-height, 0px) + 0.5rem)' }}
    >
      <p className="flex items-start gap-2">
        <Eye className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span><strong>Prévia: só você vê.</strong> {changes && `Mudou: ${changes}.`}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2 sm:mt-0 sm:shrink-0 sm:flex-nowrap">
        {isPlatformAdmin && pathname !== EDITOR && <Button asChild size="sm" variant="outline"><Link to={EDITOR}>Editar</Link></Button>}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPreviewAppearance(null)}>Descartar</Button>
        {isPlatformAdmin && (
          <>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(save, 'Rascunho guardado. Nada mudou no site.')}>Guardar</Button>
            <Button size="sm" disabled={busy} onClick={() => run(publish, 'Publicado. Já vale para todo mundo.')}>{publish.isPending ? 'Publicando…' : 'Publicar'}</Button>
          </>
        )}
      </div>
    </section>
  );
}
