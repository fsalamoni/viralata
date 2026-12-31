/** Vitrines no painel do abrigo: a lista, a criação e, ao abrir uma, os detalhes e a gestão do dia. */

import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { ExhibitionsList } from '@/modules/shelter/components/ExhibitionsList';
import { ExhibitionForm } from '@/modules/shelter/components/ExhibitionForm';
import { ExhibitionDetails } from '@/modules/shelter/components/ExhibitionDetails';
import { ExhibitionOpsPanel } from '@/modules/shelter/components/ExhibitionOpsPanel';

export function ExhibitionsManager({ shelterClubId, actor }) {
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);

  if (!shelterClubId) return <p className="text-sm text-muted-foreground">Selecione um abrigo.</p>;

  if (selectedId) {
    return (
      <div className="space-y-6">
        <ExhibitionDetails
          shelterClubId={shelterClubId}
          exhibitionId={selectedId}
          actor={actor}
          onBack={() => setSelectedId(null)}
        />
        <ExhibitionOpsPanel
          shelterClubId={shelterClubId}
          exhibitionId={selectedId}
          actor={actor}
        />
      </div>
    );
  }

  return (
    <>
      <ExhibitionsList
        shelterClubId={shelterClubId}
        actor={actor}
        onSelect={(ex) => setSelectedId(ex.id)}
        onCreate={() => setCreating(true)}
      />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova vitrine</DialogTitle>
            <DialogDescription>
              Crie o evento e depois planeje logística, mutirão de saúde, escala de voluntários e tratativas de adoção.
            </DialogDescription>
          </DialogHeader>
          <ExhibitionForm
            shelterClubId={shelterClubId}
            actor={actor}
            onCreated={(r) => { setCreating(false); if (r?.id) setSelectedId(r.id); }}
            onCancel={() => setCreating(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export default ExhibitionsManager;
