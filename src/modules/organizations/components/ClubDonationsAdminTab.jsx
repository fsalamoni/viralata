/** Doações no painel do abrigo: primeiro os comprovantes que esperam resposta, depois as campanhas. */
import { useState } from 'react';
import { Check, Edit2, ExternalLink, HandCoins, Plus, Trash2, Undo2, X } from 'lucide-react';
import { SocialShare } from '@/components/SocialShare';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { UserAvatar } from '@/components/ui/user-avatar';
import { plural } from '@/core/utils/plural';
import { formatRelativeTime } from '@/core/utils/time';
import { Field, FormDialog, QueryState, Section, run } from '@/modules/shelter/components/operations/shared';
import { centsToInput, formatBRL, toCents } from '@/modules/shelter/domain/store/products';
import { RECEIPT_STATUS } from '../domain/constants';
import { isEnded, isReceiptWaiting, sortCampaigns } from '../domain/donations';
import {
  useAllClubReceipts, useCampaignEnded, useClubDonations, useDeleteCampaign, useDeleteReceipt, useRecordDonation, useRejectReceipt, useUndoDonation,
} from '../hooks/useClubDonations';
import CampaignForm from './donations/CampaignForm';
import CampaignSummary from './donations/CampaignSummary';

/** `canFinance`: a pessoa também cuida da prestação de contas. */
export default function ClubDonationsAdminTab({ club, canFinance }) {
  const campaigns = useClubDonations(club.id);
  const receipts = useAllClubReceipts(club.id);
  const [form, setForm] = useState(null); // {} = nova campanha
  const [recording, setRecording] = useState(null); // { campaign, receipt }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-foreground">Doações</h2>
        <Button onClick={() => setForm({})}><Plus className="h-4 w-4" aria-hidden="true" /> Nova campanha</Button>
      </div>
      <QueryState queries={[campaigns, receipts]} what="as doações">
        {() => {
          const campaignOf = (receipt) => campaigns.data.find((c) => c.id === receipt.donation_id);
          const waiting = receipts.data.filter(isReceiptWaiting);
          const done = receipts.data.filter((r) => !isReceiptWaiting(r));
          const list = (items) => (
            <ul className="divide-y divide-border">
              {items.map((r) => (
                <ReceiptRow
                  key={r.id} clubId={club.id} receipt={r} campaign={campaignOf(r)} canFinance={canFinance}
                  onConfirm={() => setRecording({ receipt: r, campaign: campaignOf(r) })}
                />
              ))}
            </ul>
          );
          return (
            <>
              {waiting.length > 0 && (
                <Section title={`${plural(waiting.length, 'comprovante', 'comprovantes')} para conferir`} description="Veja se o dinheiro chegou na conta e confirme.">
                  {list(waiting)}
                </Section>
              )}
              {campaigns.data.length === 0 ? (
                <EmptyState
                  icon={HandCoins} title="Nenhuma campanha ainda"
                  description="Diga para que é o dinheiro, a meta e a chave PIX. A campanha aparece na página do abrigo."
                  action={<Button onClick={() => setForm({})}>Abrir a primeira campanha</Button>}
                />
              ) : (
                <div className="grid items-start gap-4 lg:grid-cols-2">
                  {sortCampaigns(campaigns.data).map((c) => (
                    <Campaign key={c.id} campaign={c} club={club} onEdit={() => setForm({ campaign: c })} onRecord={() => setRecording({ campaign: c })} />
                  ))}
                </div>
              )}
              {done.length > 0 && (
                <details className="arena-section-card rounded-2xl p-4 sm:p-6">
                  <summary className="cursor-pointer font-semibold text-foreground">Comprovantes já conferidos ({done.length})</summary>
                  <div className="mt-4">{list(done)}</div>
                </details>
              )}
            </>
          );
        }}
      </QueryState>
      {form && <CampaignForm clubId={club.id} campaign={form.campaign} last={campaigns.data?.[0]} onClose={() => setForm(null)} />}
      {recording && <RecordForm clubId={club.id} {...recording} canFinance={canFinance} onClose={() => setRecording(null)} />}
    </div>
  );
}

function Campaign({ campaign, club, onEdit, onRecord }) {
  const end = useCampaignEnded(club.id);
  const remove = useDeleteCampaign(club.id);
  const ended = isEnded(campaign);

  const toggle = async () => {
    const ok = ended || await confirmDialog({
      title: 'Encerrar esta campanha?', description: 'Ela continua na página do abrigo como encerrada e para de receber doações. Depois dá para reabrir ou excluir.', confirmLabel: 'Encerrar',
    });
    if (ok) await run(end, { id: campaign.id, ended: !ended }, ended ? 'Campanha reaberta.' : 'Campanha encerrada.');
  };
  const erase = async () => {
    const ok = await confirmDialog({
      title: 'Excluir esta campanha?', description: 'Ela some da página do abrigo. O que já entrou na prestação de contas continua lá.', confirmLabel: 'Excluir', destructive: true,
    });
    if (ok) await run(remove, campaign.id, 'Campanha excluída.');
  };

  return (
    <section className="arena-section-card space-y-4 rounded-2xl p-4 sm:p-6">
      <CampaignSummary
        campaign={campaign}
        action={(
          <div className="flex shrink-0">
            {!ended && <SocialShare variant="icon" path={`/organizacoes/${club.id}?tab=donations`} title={`${campaign.title}, ${club.name}`} />}
            <Button size="icon" variant="ghost" onClick={onEdit} aria-label={`Editar ${campaign.title}`}><Edit2 className="h-4 w-4" /></Button>
          </div>
        )}
      />
      <div className="flex flex-wrap gap-2">
        {!ended && <Button size="sm" onClick={onRecord}>Registrar doação</Button>}
        <Button size="sm" variant="outline" disabled={end.isPending} onClick={toggle}>{ended ? 'Reabrir' : 'Encerrar'}</Button>
        {ended && (
          <Button size="sm" variant="ghost" className="text-destructive" disabled={remove.isPending} onClick={erase}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Excluir
          </Button>
        )}
      </div>
    </section>
  );
}

function ReceiptRow({ clubId, receipt, campaign, canFinance, onConfirm }) {
  const reject = useRejectReceipt(clubId);
  const undo = useUndoDonation(clubId);
  const remove = useDeleteReceipt(clubId);
  const waiting = isReceiptWaiting(receipt);
  const confirmed = receipt.status === RECEIPT_STATUS.CONFIRMED;
  const amount = receipt.confirmed_amount || receipt.amount;
  const details = [campaign?.title || 'Campanha excluída', receipt.created_at_ms && formatRelativeTime(new Date(receipt.created_at_ms))];

  const refuse = async () => {
    const ok = await confirmDialog({
      title: 'O dinheiro não chegou?', description: `${receipt.user_name} recebe um aviso para falar com vocês.`, confirmLabel: 'Não chegou',
    });
    if (ok) await run(reject, { receipt, rejected: true }, 'Marcado como não recebido.');
  };
  const revert = async () => {
    const ok = await confirmDialog({
      title: 'Desfazer a confirmação?', description: `O valor sai do arrecadado${receipt.entry_id ? ' e é estornado na prestação de contas' : ''}.`, confirmLabel: 'Desfazer',
    });
    if (ok) await run(undo, receipt, 'Confirmação desfeita. O comprovante voltou para a fila.');
  };
  const erase = async () => {
    if (await confirmDialog({ title: 'Excluir este comprovante?', confirmLabel: 'Excluir', destructive: true })) await run(remove, receipt, 'Comprovante excluído.');
  };

  return (
    <li className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <UserAvatar name={receipt.user_name} photoUrl={receipt.user_photo} size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">
            {receipt.user_name}{amount ? `: ${formatBRL(Math.round(amount * 100))}` : ''}
          </p>
          <p className="text-sm text-muted-foreground">{details.filter(Boolean).join(' · ')}</p>
          {receipt.note && <p className="mt-1 text-sm text-foreground">{receipt.note}</p>}
          {receipt.admin_note && <p className="mt-1 text-sm text-muted-foreground">Anotação da equipe: {receipt.admin_note}</p>}
        </div>
        {!waiting && <Badge variant={confirmed ? 'success' : 'destructive'}>{confirmed ? 'Recebido' : 'Não chegou'}</Badge>}
      </div>
      <div className="flex flex-wrap gap-2">
        {waiting && <Button size="sm" onClick={onConfirm}><Check className="h-4 w-4" aria-hidden="true" /> Chegou</Button>}
        {waiting && <Button size="sm" variant="outline" disabled={reject.isPending} onClick={refuse}><X className="h-4 w-4" aria-hidden="true" /> Não chegou</Button>}
        <Button size="sm" variant={waiting ? 'outline' : 'ghost'} asChild>
          <a href={receipt.file_url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" /> Ver comprovante</a>
        </Button>
        {/* Com lançamento na prestação de contas, só quem cuida das contas estorna. */}
        {confirmed && (canFinance || !receipt.entry_id) && (
          <Button size="sm" variant="ghost" disabled={undo.isPending} onClick={revert}><Undo2 className="h-4 w-4" aria-hidden="true" /> Desfazer</Button>
        )}
        {!waiting && !confirmed && (
          <>
            <Button size="sm" variant="ghost" disabled={reject.isPending} onClick={() => run(reject, { receipt, rejected: false }, 'O comprovante voltou para a fila.')}>Conferir de novo</Button>
            <Button size="sm" variant="ghost" className="text-destructive" disabled={remove.isPending} onClick={erase}>Excluir</Button>
          </>
        )}
      </div>
    </li>
  );
}

function RecordForm({ clubId, campaign, receipt, canFinance, onClose }) {
  const record = useRecordDonation(clubId);
  const [amount, setAmount] = useState(receipt?.amount ? centsToInput(Math.round(receipt.amount * 100)) : '');
  const [ledger, setLedger] = useState(canFinance);
  const submit = async () => {
    const vars = { campaign, receipt, amount: toCents(amount) / 100, ledger };
    if (await run(record, vars, receipt ? `Doação confirmada. ${receipt.user_name} recebe um aviso.` : 'Doação registrada.')) onClose();
  };
  return (
    <FormDialog
      title={receipt ? 'Confirmar doação' : 'Registrar doação'}
      description={receipt ? `${receipt.user_name}, para ${campaign?.title || 'campanha excluída'}` : `Dinheiro que chegou sem comprovante, para ${campaign.title}`}
      submitLabel={receipt ? 'Confirmar' : 'Registrar'} pending={record.isPending} onSubmit={submit} onClose={onClose}
    >
      <Field id="d_amount" label="Quanto chegou (R$)">
        <Input id="d_amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="50,00" required />
      </Field>
      {canFinance ? (
        <div className="flex items-center justify-between gap-3">
          <div>
            <Label htmlFor="d_ledger">Lançar na prestação de contas</Label>
            <p className="text-xs text-muted-foreground">Entra como receita de hoje. Desligue se já foi lançado.</p>
          </div>
          <Switch id="d_ledger" checked={ledger} onCheckedChange={setLedger} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Soma no arrecadado da campanha. Quem cuida das contas ainda precisa lançar na prestação de contas.</p>
      )}
    </FormDialog>
  );
}
