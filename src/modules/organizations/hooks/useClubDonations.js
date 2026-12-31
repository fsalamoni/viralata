import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/clubDonationService';

export const useClubDonations = (clubId) => useQuery({
  queryKey: ['club-donations', clubId], queryFn: () => service.listClubDonations(clubId), enabled: !!clubId,
});

export const useAllClubReceipts = (clubId) => useQuery({
  queryKey: ['club-donation-receipts', clubId, 'all'], queryFn: () => service.listAllDonationReceipts(clubId), enabled: !!clubId,
});

export function useMyReceipts(clubId) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['club-donation-receipts', clubId, user?.uid],
    queryFn: () => service.listMyReceipts(clubId, user.uid),
    enabled: !!clubId && !!user?.uid,
  });
}

function useAction(clubId, run) {
  const { user, userProfile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, user, userProfile),
    // Confirmar mexe na campanha, no comprovante e na prestação de contas.
    onSettled: () => ['club-donations', 'club-donation-receipts', 'shelter-ledger']
      .forEach((key) => qc.invalidateQueries({ queryKey: [key, clubId] })),
  });
}

export const useSaveCampaign = (clubId) => useAction(clubId, ({ campaign, input }, user) => (campaign
  ? service.updateClubDonation(campaign, input, user)
  : service.createClubDonation(clubId, input, user)));
export const useCampaignEnded = (clubId) => useAction(clubId, (v, user) => service.setCampaignEnded(v.id, v.ended, user));
export const useDeleteCampaign = (clubId) => useAction(clubId, (id, user) => service.deleteClubDonation(id, user));
export const useRecordDonation = (clubId) => useAction(clubId, (v, user) => service.recordDonation(clubId, v, user));
export const useUndoDonation = (clubId) => useAction(clubId, (receipt, user) => service.undoDonation(clubId, receipt, user));
export const useSendReceipt = (clubId) => useAction(clubId, (v, user, profile) => service.createDonationReceipt(v.campaign, v.input, user, profile));
export const useRejectReceipt = (clubId) => useAction(clubId, (v, user) => service.setReceiptRejected(v.receipt, v.rejected, user));
export const useDeleteReceipt = (clubId) => useAction(clubId, (receipt, user) => service.deleteDonationReceipt(receipt, user));
