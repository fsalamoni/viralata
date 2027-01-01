/**
 * Faixa no alto de toda tela enquanto a administração está com acesso aberto a
 * um lugar ou perfil que não é dela: onde, quanto tempo resta e como encerrar.
 */
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAdminEntries, useCloseEntry } from '@/core/hooks/useAdminEntry';
import { plural } from '@/core/utils/plural';

const RECORD = { club: '/admin/organizacoes', community: '/admin/comunidades', user: '/admin/usuarios' };

export default function AdminEntryBar() {
  const { entries } = useAdminEntries();
  const close = useCloseEntry();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!entries.length) return null;

  async function end(entry) {
    // Dentro da gestão a tela deixaria de abrir: volta antes para a ficha.
    if (pathname.includes(entry.target_id)) navigate(`${RECORD[entry.target_kind]}/${entry.target_id}`);
    try {
      await close.mutateAsync(entry);
      toast.success('Acesso encerrado.');
    } catch {
      toast.error('Não foi possível encerrar. Tente de novo.');
    }
  }

  return (
    <section aria-label="Acessos abertos da administração" className="divide-y divide-border border-b border-border bg-highlight/25" data-testid="admin-entry-bar">
      {entries.map((entry) => (
        <div key={entry.id} className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-sm text-foreground sm:px-6">
          <p className="flex min-w-0 items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <Link to={`${RECORD[entry.target_kind]}/${entry.target_id}`} className="break-words font-bold underline underline-offset-4">{entry.target_name || 'Acesso aberto'}</Link>
              <span className="block">Acesso de administração, {plural(entry.minutes, 'minuto restante', 'minutos restantes')}.</span>
            </span>
          </p>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => end(entry)} disabled={close.isPending}>Encerrar</Button>
        </div>
      ))}
    </section>
  );
}
