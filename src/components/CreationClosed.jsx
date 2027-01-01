/** No lugar do formulário, quando a administração fechou os cadastros novos. */
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function CreationClosed({ what, backTo }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <EmptyState
        icon={Lock} title={`Não estamos recebendo ${what} no momento`}
        description="Os que já existem continuam funcionando. Você ainda pode participar de um deles."
        action={<Button asChild><Link to={backTo}>Ver {what}</Link></Button>}
      />
    </div>
  );
}
