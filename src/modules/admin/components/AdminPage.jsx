/** Moldura das telas do administrador: voltar, título e conteúdo. Quem não é administrador nem chega aqui (AdminRoute). */
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ManageBar from '@/components/nav/ManageBar';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';

const HOME = { to: '/admin', label: 'Administração' };

export default function AdminPage({ title, description, actions, back = HOME, children }) {
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-5xl space-y-6 px-4 py-6 pb-12');
  return (
    <div className={wrapperClass}>
      <ManageBar of="da plataforma" role="Só a administração da Viralata vê estas telas" />
      {/* Sem a faixa colorida: são telas de trabalho, e no celular a lista precisa aparecer logo. */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link to={back.to} className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {back.label}
          </Link>
          <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {actions}
      </header>
      {children}
    </div>
  );
}
