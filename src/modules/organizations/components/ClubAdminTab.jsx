import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  useDeleteClub,
} from '@/modules/organizations/hooks/useClubs';
import InviteCodeCard from './InviteCodeCard';
import ClubThemingSection from './ClubThemingSection';

/**
 * Aba "Configurações" do painel de administração da organização.
 *
 * Após a consolidação, esta aba é dedicada a configurações estruturais
 * da ONG que NÃO estão duplicadas em "Geral":
 *  - Código de convite (com regen)
 *  - Exclusão definitiva (zona de risco)
 *  - Personalização visual (cores de cards, botões, textos)
 *
 * As informações de identidade, localização, contatos, CNPJ, link de
 * doação, história e chat habilitado são editadas exclusivamente na aba
 * "Geral" (`ClubGeneralAdminTab`), através do mesmo `useUpdateClub` e do
 * mesmo `normalizeClubInput`. Remover a duplicação aqui não afeta o banco
 * nem outros pontos do front-end.
 *
 * Acesso: somente o proprietário (admin_only). Membros sem a maior
 * permissão não veem esta aba — ela é filtrada em `visibleAdminTabs`.
 */
export default function ClubAdminTab({ club }) {
  const navigate = useNavigate();
  const deleteClub = useDeleteClub(club.id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteClub.mutateAsync();
      toast.success('Organização excluída.');
      navigate('/organizacoes');
    } catch (err) {
      toast.error(err.message || 'Não foi possível excluir a organização.');
    }
  };

  return (
    <div className="space-y-6">
      <InviteCodeCard club={club} />

      <ClubThemingSection club={club} />

      <section className="arena-section-card border-destructive/30">
        <div className="arena-section-card-header">
          <div>
            <h3 className="arena-section-card-title text-destructive">Zona de risco</h3>
            <p className="arena-section-card-description">A exclusão da organização remove membros, eventos e mural. Não pode ser desfeita.</p>
          </div>
        </div>
        <div className="arena-section-card-body">
          <Button variant="destructive" onClick={() => setConfirmDelete(true)} disabled={deleteClub.isPending}>
            <Trash2 className="mr-1.5 h-4 w-4" /> Excluir organização
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Excluir organização"
        description={`Tem certeza que deseja excluir "${club.name}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir definitivamente"
        destructive
        loading={deleteClub.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
