/** Editar, abrir e excluir uma comunidade pela administração. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import CommunityForm from '@/modules/communities/components/CommunityForm';
import { useDeleteCommunity, useUpdateCommunity } from '@/modules/communities/hooks/useCommunities';
import { run } from '@/modules/shelter/components/operations/shared';

export default function CommunityControls({ community }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateCommunity(community.id);
  const remove = useDeleteCommunity();

  async function handleDelete() {
    const ok = await confirmDialog({
      title: `Excluir ${community.name}?`, description: 'O mural, as conversas e os eventos somem, e os abrigos ligados a ela ficam sem comunidade. Não dá para desfazer.', confirmLabel: 'Excluir',
    });
    if (ok) run(remove, community.id, 'Comunidade excluída.');
  }

  return editing ? (
    <CommunityForm
      platform community={community} saving={update.isPending} submitLabel="Salvar" onCancel={() => setEditing(false)}
      onSubmit={async (form) => { if (await run(update, form, 'Comunidade salva.')) setEditing(false); }}
    />
  ) : (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Editar</Button>
      <Button size="sm" variant="outline" asChild><Link to={`/comunidade/${community.id}`}>Abrir</Link></Button>
      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={handleDelete} disabled={remove.isPending}>Excluir</Button>
    </div>
  );
}
