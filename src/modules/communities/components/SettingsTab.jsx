/** Configurações da comunidade, para quem administra. Excluir é só de quem criou. */
import { useNavigate } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { useClipboard } from '@/core/lib/useClipboard';
import { Section, run } from '@/modules/shelter/components/operations/shared';
import { useDeleteCommunity, useUpdateCommunity } from '../hooks/useCommunities';
import CommunityForm from './CommunityForm';

export default function SettingsTab({ community, access }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { copy } = useClipboard();
  const update = useUpdateCommunity(community.id);
  const remove = useDeleteCommunity();

  const erase = async () => {
    const ok = await confirm({
      title: `Excluir ${community.name}?`,
      description: 'O mural, as conversas e os eventos somem para todo mundo. Não dá para desfazer.',
      confirmLabel: 'Excluir comunidade',
      destructive: true,
    });
    if (ok && await run(remove, community.id, 'Comunidade excluída.')) navigate('/comunidade', { replace: true });
  };

  return (
    <div className="space-y-6">
      <Section title="Dados da comunidade">
        <CommunityForm community={community} saving={update.isPending} submitLabel="Salvar" onSubmit={(data) => run(update, data, 'Comunidade salva.')} />
      </Section>
      {community.invite_code && (
        <Section title="Código de convite" description="Quem tem o código entra direto, em Meus acessos. O botão Compartilhar também serve de convite.">
          <div className="flex flex-wrap items-center gap-3">
            <code className="rounded-lg bg-muted px-3 py-2 text-base font-bold tracking-wider text-foreground">{community.invite_code}</code>
            <Button variant="outline" onClick={() => copy(community.invite_code, 'Código copiado.')}><Copy className="mr-1.5 h-4 w-4" aria-hidden="true" /> Copiar</Button>
          </div>
        </Section>
      )}
      {access.isOwner && (
        <Section title="Excluir a comunidade" description="Apaga o mural, as conversas, os eventos e a lista de participantes.">
          <Button variant="outline" className="border-destructive/40 text-destructive hover:text-destructive" onClick={erase} disabled={remove.isPending}>
            {remove.isPending ? 'Excluindo…' : 'Excluir comunidade'}
          </Button>
        </Section>
      )}
    </div>
  );
}
