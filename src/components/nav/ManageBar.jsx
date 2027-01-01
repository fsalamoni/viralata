/**
 * Faixa que abre toda tela de gestão (flag `manage_area_v1`): diz que aquilo é
 * interno, qual é o papel da pessoa e leva à página que todo mundo vê.
 */
import { Link } from 'react-router-dom';
import { ExternalLink, Lock } from 'lucide-react';
import { useManageArea } from '@/core/hooks/usePlaces';

/** @param {{ of: string, role: string, publicTo?: string }} props `of` completa "Gestão ...". */
export default function ManageBar({ of, role, publicTo }) {
  if (!useManageArea()) return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-muted px-3 py-2 text-sm" data-testid="manage-bar">
      <p className="flex min-w-0 items-start gap-2">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">
          <strong className="text-foreground">Gestão {of}</strong>
          <span className="block text-foreground/80">{role}</span>
        </span>
      </p>
      {publicTo && (
        <Link to={publicTo} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-foreground underline-offset-4 hover:underline">
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          <span>Ver página<span className="sr-only"> pública</span></span>
        </Link>
      )}
    </div>
  );
}
