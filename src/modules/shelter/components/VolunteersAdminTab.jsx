/**
 * Aba "Voluntários" do painel: quem ajuda (`roster`) e as participações, com
 * QR de presença. A visão vem do menu (`adminTabs.js`).
 */
import { useMemo, useState } from 'react';
import { Plus, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { canManageClubTeam } from '@/modules/organizations/domain/permissions';
import { useClubMembers, useInviteMemberToClub, useMyMembership } from '@/modules/organizations/hooks/useClubs';
import { ParticipationForm } from '@/modules/shelter/components/ParticipationForm';
import { ParticipationsList } from '@/modules/shelter/components/ParticipationsList';
import { PresenceQrDialog } from '@/modules/shelter/components/PresenceQrDialog';
import { VolunteersRoster } from '@/modules/shelter/components/VolunteersRoster';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';

export default function VolunteersAdminTab({ view, shelterClubId, club, currentUserUid }) {
  const actor = { uid: currentUserUid };
  return view === 'participations'
    ? <Participations shelterClubId={shelterClubId} clubName={club?.name} actor={actor} />
    : <Roster shelterClubId={shelterClubId} club={club} actor={actor} />;
}

function Roster({ shelterClubId, club, actor }) {
  const { data: membership } = useMyMembership(shelterClubId);
  const { data: members = [] } = useClubMembers(shelterClubId);
  const inviteMember = useInviteMemberToClub(club);
  const memberIds = useMemo(() => new Set(members.map((m) => m.user_id)), [members]);

  const invite = async (v) => {
    const ok = await confirmDialog({
      title: `Chamar ${v.volunteer_name} para a equipe?`,
      description: 'A pessoa recebe um aviso e decide se aceita. Depois, em Pessoas, você diz o que ela pode fazer no painel.',
      confirmLabel: 'Enviar convite',
      destructive: false,
    });
    if (!ok) return;
    try {
      await inviteMember.mutateAsync({
        user_id: v.id,
        user_name: v.volunteer_name,
        user_email: v.volunteer_email || '',
        photo_url: v.volunteer_photo_url || '',
      });
      toast.success('Convite enviado.');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível convidar.');
    }
  };

  return (
    <VolunteersRoster
      shelterClubId={shelterClubId}
      actor={actor}
      canInvite={canManageClubTeam(club, membership, actor.uid)}
      memberIds={memberIds}
      onInvite={invite}
    />
  );
}

function Participations({ shelterClubId, clubName, actor }) {
  const isQrEnabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_QR_CHECKIN_V1);
  const [formOpen, setFormOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {isQrEnabled && (
          <Button variant="outline" onClick={() => setQrOpen(true)}>
            <QrCode className="mr-1.5 h-4 w-4" aria-hidden="true" /> QR de presença
          </Button>
        )}
        <Button onClick={() => setFormOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Registrar participação
        </Button>
      </div>
      <ParticipationsList shelterClubId={shelterClubId} actor={actor} canManage />

      <PresenceQrDialog clubId={shelterClubId} clubName={clubName} open={qrOpen} onOpenChange={setQrOpen} />
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Registrar participação</DialogTitle>
            <DialogDescription>Para uma ajuda que já aconteceu ou que não estava em nenhuma escala.</DialogDescription>
          </DialogHeader>
          <ParticipationForm shelterClubId={shelterClubId} actor={actor} onSaved={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
