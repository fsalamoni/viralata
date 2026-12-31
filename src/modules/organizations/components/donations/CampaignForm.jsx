/** Criar ou editar uma campanha de doação. */
import { useState } from 'react';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Field, FormDialog, run } from '@/modules/shelter/components/operations/shared';
import { centsToInput, toCents } from '@/modules/shelter/domain/store/products';
import { ORG_DONATION_LIMITS } from '../../domain/constants';
import { useSaveCampaign } from '../../hooks/useClubDonations';

const money = (reais) => (reais ? centsToInput(Math.round(reais * 100)) : '');

/** `campaign`: a que está sendo editada. `last`: a mais recente, de onde vem a forma de pagamento. */
export default function CampaignForm({ clubId, campaign, last, onClose }) {
  const save = useSaveCampaign(clubId);
  const from = campaign || last;
  const [form, setForm] = useState({
    title: campaign?.title || '',
    description: campaign?.description || '',
    goal: money(campaign?.goal),
    raised: money(campaign?.raised),
    deadline: campaign?.deadline || '',
    pix_key: from?.pix_key || '',
    pix_qr_url: from?.pix_qr_url || '',
    bank_info: from?.bank_info || '',
    enable_receipt_upload: campaign?.enable_receipt_upload !== false,
  });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async () => {
    const input = { ...form, goal: toCents(form.goal) / 100, raised: toCents(form.raised) / 100 };
    if (await run(save, { campaign, input }, campaign ? 'Campanha atualizada.' : 'Campanha aberta. Agora é só compartilhar.')) onClose();
  };

  return (
    <FormDialog
      title={campaign ? 'Editar campanha' : 'Nova campanha'}
      description="Aparece na página do abrigo. O dinheiro vai direto para a sua conta."
      submitLabel={campaign ? 'Salvar' : 'Abrir campanha'}
      pending={save.isPending} onSubmit={submit} onClose={onClose}
    >
      <Field id="d_title" label="Nome da campanha">
        <Input id="d_title" value={form.title} onChange={set('title')} maxLength={ORG_DONATION_LIMITS.TITLE_MAX} placeholder="Ex.: Ração de janeiro" required />
      </Field>
      <Field id="d_description" label="Para que é o dinheiro (opcional)">
        <Textarea id="d_description" value={form.description} onChange={set('description')} maxLength={ORG_DONATION_LIMITS.DESCRIPTION_MAX} rows={3} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="d_goal" label="Meta (R$)">
          <Input id="d_goal" inputMode="decimal" value={form.goal} onChange={set('goal')} placeholder="1.500,00" required />
        </Field>
        <Field id="d_deadline" label="Até quando (opcional)">
          <Input id="d_deadline" type="date" value={form.deadline} onChange={set('deadline')} />
        </Field>
      </div>
      {campaign && (
        <Field id="d_raised" label="Já arrecadado (R$)" hint="Soma sozinho quando você confirma uma doação. Mude só para corrigir.">
          <Input id="d_raised" inputMode="decimal" value={form.raised} onChange={set('raised')} />
        </Field>
      )}
      <Field id="d_pix_key" label="Chave PIX" hint={!campaign && last ? 'A mesma da última campanha.' : undefined}>
        <Input id="d_pix_key" value={form.pix_key} onChange={set('pix_key')} maxLength={ORG_DONATION_LIMITS.PIX_KEY_MAX} placeholder="CNPJ, e-mail, telefone ou chave aleatória" />
      </Field>
      <details className="rounded-xl border border-border p-3" open={Boolean(form.bank_info || form.pix_qr_url) || undefined}>
        <summary className="cursor-pointer text-sm font-medium text-foreground">Outras formas de receber</summary>
        <div className="mt-4 space-y-4">
          <Field id="d_bank_info" label="Conta para transferência">
            <Textarea
              id="d_bank_info" value={form.bank_info} onChange={set('bank_info')} maxLength={ORG_DONATION_LIMITS.BANK_INFO_MAX} rows={3}
              placeholder={'Banco, agência e conta\nNome de quem recebe'}
            />
          </Field>
          <Field label="Imagem do QR Code do seu banco">
            <ImageUpload value={form.pix_qr_url} onChange={(url) => setForm((f) => ({ ...f, pix_qr_url: url }))} folder="donations" label="Enviar imagem" />
          </Field>
        </div>
      </details>
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="d_receipts">Receber comprovantes</Label>
          <p className="text-xs text-muted-foreground">Quem doa envia o comprovante e você confirma com um toque.</p>
        </div>
        <Switch id="d_receipts" checked={form.enable_receipt_upload} onCheckedChange={(v) => setForm((f) => ({ ...f, enable_receipt_upload: v }))} />
      </div>
    </FormDialog>
  );
}
