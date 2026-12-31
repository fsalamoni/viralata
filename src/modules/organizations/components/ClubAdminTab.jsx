import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  useDeleteClub,
} from '@/modules/organizations/hooks/useClubs';
import ClubThemingSection from './ClubThemingSection';

/** Fim da aba "Dados do abrigo": cores da página e exclusão do abrigo. Só administradores. */
export default function ClubAdminTab({ club }) {
  const navigate = useNavigate();
  const deleteClub = useDeleteClub(club.id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteClub.mutateAsync();
      toast.success('Abrigo excluído.');
      navigate('/organizacoes');
    } catch (err) {
      setConfirmDelete(false);
      toast.error(err.message || 'Não foi possível excluir o abrigo.');
    }
  };

  return (
    <div className="space-y-6">
      <ClubThemingSection club={club} />

      <section className="arena-section-card border-destructive/30">
        <div className="arena-section-card-header">
          <div>
            <h2 className="arena-section-card-title text-destructive">Zona de risco</h2>
            <p className="arena-section-card-description">Excluir o abrigo remove membros, eventos e mural. Antes, registre o destino de cada animal. Não dá para desfazer.</p>
          </div>
        </div>
        <div className="arena-section-card-body">
          <Button variant="destructive" onClick={() => setConfirmDelete(true)} disabled={deleteClub.isPending}>
            <Trash2 className="mr-1.5 h-4 w-4" /> Excluir abrigo
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Excluir abrigo"
        description={`Tem certeza que deseja excluir "${club.name}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir definitivamente"
        destructive
        loading={deleteClub.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
