/** Campanhas de doação na página do abrigo: como doar, enviar o comprovante e saber se ele foi aceito. */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Copy, HandCoins } from 'lucide-react';
import { toast } from 'sonner';
import PixQr from '@/components/PixQr';
import { SocialShare } from '@/components/SocialShare';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useClipboard } from '@/core/lib/useClipboard';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';
import { formatBRL } from '@/modules/shelter/domain/store/products';
import { RECEIPT_STATUS } from '../domain/constants';
import { isEnded, sortCampaigns } from '../domain/donations';
import { useClubDonations, useDeleteReceipt, useMyReceipts } from '../hooks/useClubDonations';
import CampaignSummary from './donations/CampaignSummary';
import ReceiptForm from './donations/ReceiptForm';

export default function ClubDonationsTab({ clubId, club }) {
  const campaigns = useClubDonations(clubId);
  const { data: mine = [] } = useMyReceipts(clubId);
  return (
    <QueryState queries={[campaigns]} what="as campanhas de doação">
      {() => (campaigns.data.length === 0 ? (
        <EmptyState icon={HandCoins} title="Nenhuma campanha aberta agora" description="Quer ajudar? Fale com o abrigo pelo botão de conversa." />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {sortCampaigns(campaigns.data).map((c) => (
            <Campaign key={c.id} campaign={c} club={club} receipts={mine.filter((r) => r.donation_id === c.id)} />
          ))}
        </div>
      ))}
    </QueryState>
  );
}

function Campaign({ campaign, club, receipts }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sending, setSending] = useState(false);
  const open = !isEnded(campaign);
  return (
    <section className="arena-section-card space-y-4 rounded-2xl p-4 sm:p-6">
      <CampaignSummary
        campaign={campaign}
        action={open && <SocialShare variant="icon" path={`/organizacoes/${campaign.club_id}?tab=donations`} title={`${campaign.title}, ${club?.name || 'abrigo'}`} />}
      />
      {open && <HowToDonate campaign={campaign} club={club} />}
      {open && campaign.enable_receipt_upload !== false && (
        <Button className="w-full" onClick={() => (user ? setSending(true) : navigate('/login', { state: { from: location } }))}>
          Já doei, enviar comprovante
        </Button>
      )}
      {receipts.map((r) => <MyReceipt key={r.id} receipt={r} />)}
      {sending && <ReceiptForm campaign={campaign} onClose={() => setSending(false)} />}
    </section>
  );
}

function HowToDonate({ campaign, club }) {
  const { copy, copied } = useClipboard();
  const { pix_key: pixKey, pix_qr_url: qrUrl, bank_info: bankInfo } = campaign;
  if (!pixKey && !qrUrl && !bankInfo) return null;
  return (
    <div className="space-y-3 rounded-xl border border-border bg-secondary/40 p-4">
      {pixKey && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 break-all text-sm text-foreground">
            <span className="block text-muted-foreground">Chave PIX</span>
            <strong>{pixKey}</strong>
          </p>
          <Button size="sm" variant="outline" onClick={() => copy(pixKey, 'Chave PIX copiada!')}>
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />} Copiar chave
          </Button>
        </div>
      )}
      {/* O abrigo que enviou o próprio QR continua mostrando o dele. */}
      {qrUrl ? (
        <a href={qrUrl} target="_blank" rel="noreferrer" className="flex items-center gap-3 text-sm font-medium text-primary underline">
          <img src={qrUrl} alt="QR Code do PIX" className="h-28 w-28 rounded-xl border border-border bg-white object-contain p-1" />
          Abrir o QR Code em tamanho maior
        </a>
      ) : <PixQr pixKey={pixKey} name={club?.name} city={club?.city} />}
      {bankInfo && (
        <p className="whitespace-pre-wrap text-sm text-foreground">
          <span className="block text-muted-foreground">Transferência</span>
          {bankInfo}
        </p>
      )}
    </div>
  );
}

function MyReceipt({ receipt }) {
  const remove = useDeleteReceipt(receipt.club_id);
  const amount = receipt.confirmed_amount || receipt.amount;
  const value = amount ? ` de ${formatBRL(Math.round(amount * 100))}` : '';
  if (receipt.status === RECEIPT_STATUS.CONFIRMED) {
    return <p className="rounded-xl bg-success/10 p-3 text-sm text-foreground">O abrigo confirmou sua doação{value}. Obrigado!</p>;
  }
  if (receipt.status === RECEIPT_STATUS.REJECTED) {
    return <p className="rounded-xl bg-destructive/10 p-3 text-sm text-foreground">O abrigo não encontrou sua doação{value} na conta. Fale com a equipe pelo botão de conversa.</p>;
  }
  const cancel = () => run(remove, receipt).then((ok) => ok && toast.success('Envio cancelado.'));
  return (
    <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/40 p-3 text-sm text-foreground">
      Sua doação{value} espera o abrigo conferir.
      <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={cancel}>Cancelar envio</Button>
    </p>
  );
}
