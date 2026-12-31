/**
 * Tabela do abrigo com um tipo de registro (vacinas, consultas, cuidados...) de
 * todos os pets. O tipo vem de `variant`, chave de PET_OPS_CONFIGS.
 */
import { useState } from 'react';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { useShelterPetRecords } from '@/modules/shelter/hooks/useShelterPetRecords';
import { usePetRecordActions } from '@/modules/shelter/hooks/usePetRecords';
import { PET_OPS_CONFIGS } from '@/modules/shelter/domain/operational/petOpsConfigs';
import { PetOpsTable } from './PetOpsTable';
import { PetOpsDialog } from './PetOpsForm';

export function PetOpsTab({ variant, shelterClubId, canManage = false }) {
  const config = PET_OPS_CONFIGS[variant];
  const { data: pets = [] } = useMyPets(shelterClubId);
  const { records, isLoading, isError, refetch } = useShelterPetRecords(shelterClubId, config);
  const actions = usePetRecordActions(variant, shelterClubId);
  // undefined: fechado; null: registro novo; registro: edição.
  const [editing, setEditing] = useState();

  return (
    <>
      <PetOpsTable
        title={config.title}
        records={records}
        isLoading={isLoading}
        isError={isError}
        refetch={refetch}
        dateField={config.dateField}
        dateLabel={config.dateLabel}
        columns={config.columns}
        canManage={canManage}
        emptyIcon={config.icon}
        emptyHint={config.emptyHint}
        onAdd={() => setEditing(null)}
        onEdit={setEditing}
        onDelete={(r) => actions.remove(r._petId, r)}
        onComplete={(r) => actions.complete(r._petId, r)}
      />

      {canManage && editing !== undefined && (
        <PetOpsDialog
          config={config}
          pets={pets}
          record={editing}
          submitting={actions.isPending}
          onClose={() => setEditing(undefined)}
          onSubmit={async (petId, data) => (await actions.save(petId, editing, data)) && setEditing(undefined)}
        />
      )}
    </>
  );
}

export default PetOpsTab;
