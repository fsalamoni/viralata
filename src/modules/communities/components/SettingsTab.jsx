/** Configurações da comunidade, para quem administra. Excluir é só de quem criou. */
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { useManageArea } from '@/core/hooks/usePlaces';
import { Section, run } from '@/modules/shelter/components/operations/shared';
import { useDeleteCommunity, useUpdateCommunity } from '../hooks/useCommunities';
import CommunityForm from './CommunityForm';
import { InviteCode } from './InviteTab';

export default function SettingsTab({ community, access }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const manageArea = useManageArea();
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
      {!manageArea && <InviteCode code={community.invite_code} />}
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
