/** "Já doei": quanto foi e o comprovante. O abrigo confere e confirma. */
import { useState } from 'react';
import { FileText, Paperclip } from 'lucide-react';
import { toast } from 'sonner';
import { buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/core/lib/utils';
import { DONATION_TERMS_VERSION } from '@/modules/shelter/domain/legal/donationTerms';
import { Field, FormDialog, run } from '@/modules/shelter/components/operations/shared';
import { toCents } from '@/modules/shelter/domain/store/products';
import { ORG_DONATION_LIMITS } from '../../domain/constants';
import { useSendReceipt } from '../../hooks/useClubDonations';

export default function ReceiptForm({ campaign, onClose }) {
  const send = useSendReceipt(campaign.club_id);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState(null);
  const [accepted, setAccepted] = useState(false);

  const submit = async () => {
    if (!file) { toast.error('Anexe o comprovante (imagem ou PDF).'); return; }
    if (!accepted) { toast.error('Falta aceitar a Política de Doações Financeiras.'); return; }
    const input = { file, note, amount: toCents(amount) / 100 };
    if (await run(send, { campaign, input }, 'Comprovante enviado. Você recebe um aviso quando o abrigo confirmar.')) onClose();
  };

  return (
    <FormDialog
      title="Enviar comprovante" description={`Doação para ${campaign.title}. Só você e a equipe do abrigo veem.`}
      submitLabel="Enviar" pending={send.isPending} onSubmit={submit} onClose={onClose}
    >
      <Field id="r_amount" label="Quanto você doou (R$)">
        <Input id="r_amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="50,00" required />
      </Field>
      <div>
        <input
          id="r_file" type="file" accept="image/*,application/pdf" className="peer sr-only"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <Label
          htmlFor="r_file"
          className={cn(buttonVariants({ variant: 'outline' }), 'h-auto min-h-11 w-full cursor-pointer whitespace-normal break-all py-2 peer-focus-visible:ring-2 peer-focus-visible:ring-ring')}
        >
          {file ? <FileText className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {file ? `${file.name} (trocar)` : 'Anexar comprovante, imagem ou PDF'}
        </Label>
      </div>
      <Field id="r_note" label="Recado para o abrigo (opcional)">
        <Textarea id="r_note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={ORG_DONATION_LIMITS.RECEIPT_NOTE_MAX} />
      </Field>
      {/* TASK-097: aceite da Política de Doações Financeiras (LGPD art. 8º §1º, Lei 14.063/2020). */}
      <div className="flex items-start gap-2 rounded-xl border border-border bg-secondary/40 p-3">
        <Checkbox id="r_terms" checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} className="mt-0.5" />
        <Label htmlFor="r_terms" className="text-xs font-normal leading-snug text-muted-foreground">
          Li e aceito a{' '}
          <a href="/legal/politica-de-doacoes" target="_blank" rel="noreferrer" className="text-primary underline">
            Política de Doações Financeiras
          </a>{' '}
          (versão {DONATION_TERMS_VERSION}). Estou ciente de que a doação tem
          natureza filantrópica e é <strong>irreversível</strong>, e de que pode
          haver incidência de ITCMD conforme a legislação do meu estado.
        </Label>
      </div>
    </FormDialog>
  );
}
