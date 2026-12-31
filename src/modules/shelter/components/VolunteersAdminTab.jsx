/**
 * @fileoverview Componente: VolunteersAdminTab (TASK-237).
 *
 * Wrapper do painel de voluntários da ONG. Renderiza duas sub-abas:
 *  - "Roster": lista de voluntários (usa VolunteersRoster).
 *  - "Participações": lista + form (usa ParticipationsList + ParticipationForm).
 *
 * Feature flag: `shelter_volunteer_profile_v1` (default OFF).
 */

import { useState } from 'react';
import { Plus, QrCode, Users, CalendarCheck } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { canManageVolunteers } from '@/modules/organizations/domain/permissions';
import { VolunteersRoster } from '@/modules/shelter/components/VolunteersRoster';
import { VolunteersRosterV2 } from '@/modules/shelter/components/VolunteersRosterV2';
import { ParticipationsList } from '@/modules/shelter/components/ParticipationsList';
import { ParticipationForm } from '@/modules/shelter/components/ParticipationForm';
import { PresenceQrDialog } from '@/modules/shelter/components/PresenceQrDialog';

export function VolunteersAdminTab({ shelterClubId, club, membership, currentUserUid }) {
  const isV1Enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1);
  const isV2Enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEERS_V2);
  const isQrEnabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_QR_CHECKIN_V1);
  const canManage = canManageVolunteers(club, membership, currentUserUid);
  const [formOpen, setFormOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  if (!isV1Enabled) return null;
  if (!shelterClubId) {
    return <p className="text-sm text-muted-foreground">Selecione um abrigo.</p>;
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="roster" className="w-full">
        <TabsList className="arena-tab-bar">
          <TabsTrigger value="roster" className="arena-tab-pill gap-1.5">
            <Users className="h-4 w-4" /> Voluntários
          </TabsTrigger>
          <TabsTrigger value="participations" className="arena-tab-pill gap-1.5">
            <CalendarCheck className="h-4 w-4" /> Participações
          </TabsTrigger>
        </TabsList>

        <TabsContent value="roster" className="mt-6 px-1">
          {isV2Enabled ? (
            <VolunteersRosterV2
              shelterClubId={shelterClubId}
              actor={{ uid: currentUserUid }}
              canAbriho={canManage}
            />
          ) : (
            <VolunteersRoster shelterClubId={shelterClubId} canAbriho={canManage} />
          )}
        </TabsContent>

        <TabsContent value="participations" className="mt-6 px-1 space-y-4">
          {canManage && (
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {isQrEnabled && (
                <Button variant="outline" onClick={() => setQrOpen(true)}>
                  <QrCode className="mr-1.5 h-4 w-4" aria-hidden="true" /> QR de presença
                </Button>
              )}
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" /> Registrar participação
              </Button>
            </div>
          )}
          <ParticipationsList
            shelterClubId={shelterClubId}
            actor={{ uid: currentUserUid }}
            canManage={canManage}
          />

          <PresenceQrDialog clubId={shelterClubId} clubName={club?.name} open={qrOpen} onOpenChange={setQrOpen} />

          <Dialog open={formOpen} onOpenChange={setFormOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Registrar participação</DialogTitle>
                <DialogDescription>
                  Registre a participação de um voluntário em um evento, feira ou transporte.
                </DialogDescription>
              </DialogHeader>
              <ParticipationForm
                shelterClubId={shelterClubId}
                actor={{ uid: currentUserUid }}
                onSaved={() => setFormOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Default export para React.lazy() (mantém named export acima para imports diretos/testes).
export default VolunteersAdminTab;
