/** Conferência do selo de abrigo verificado, em Admin › Abrigos (flag SHELTER_VERIFIED_V1). */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { isValidCnpj } from '@/core/lib/cnpjUtils';
import {
  useDecideVerification, useIsVerified, usePendingVerifications, useVerificationEnabled,
} from '@/modules/organizations/hooks/useVerification';

export default function VerificationRequests() {
  return useVerificationEnabled() ? <Requests /> : null;
}

function Requests() {
  const { data: requests = [], isError, refetch } = usePendingVerifications();
  if (!requests.length && !isError) return null;
  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title">Pedidos de selo verificado</h3>
        <p className="arena-section-card-description">Confira se o abrigo existe e se a pessoa responde por ele.</p>
      </div>
      <div className="arena-section-card-body space-y-3">
        {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
        {requests.map((r) => <Request key={r.club_id} request={r} />)}
      </div>
    </section>
  );
}

function Request({ request }) {
  const [refusing, setRefusing] = useState(false);
  const decide = useDecideVerification();
  let cnpj = 'Sem CNPJ';
  if (request.cnpj) cnpj = `CNPJ ${request.cnpj}${isValidCnpj(request.cnpj) ? '' : ' (dígitos não conferem)'}`;

  const approve = async () => {
    try {
      await decide.mutateAsync({ clubId: request.club_id, reason: null, request });
      toast.success('Selo concedido.');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível conceder o selo.');
    }
  };

  return (
    <article className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <Link to={`/organizacoes/${request.club_id}`} className="font-bold text-foreground underline underline-offset-4">{request.club_name}</Link>
        <p className="text-xs text-muted-foreground">
          {cnpj} · Responsável: {request.responsible} · {new Date(request.requested_at_ms).toLocaleDateString('pt-BR')}
        </p>
      </div>
      <p className="whitespace-pre-wrap break-words text-sm">{request.proof}</p>
      {refusing ? <RefuseForm clubId={request.club_id} label="Recusar" onDone={() => setRefusing(false)} /> : (
        <div className="flex gap-2">
          <Button className="flex-1 sm:flex-none" onClick={approve} disabled={decide.isPending}>Conceder selo</Button>
          <Button className="flex-1 sm:flex-none" variant="outline" onClick={() => setRefusing(true)}>Recusar</Button>
        </div>
      )}
    </article>
  );
}

function RefuseForm({ clubId, label, onDone }) {
  const [reason, setReason] = useState('');
  const decide = useDecideVerification();
  const submit = async (e) => {
    e.preventDefault();
    try {
      await decide.mutateAsync({ clubId, reason });
      toast.success('O abrigo foi avisado.');
      onDone();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar.');
    }
  };
  return (
    <form onSubmit={submit} className="w-full space-y-2">
      <Label htmlFor={`refuse-${clubId}`}>Motivo, que o abrigo vai ler</Label>
      <Textarea id={`refuse-${clubId}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} required />
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancelar</Button>
        <Button type="submit" variant="destructive" disabled={decide.isPending}>{label}</Button>
      </div>
    </form>
  );
}

/** Na lista de abrigos: retira o selo de quem já tem. */
export function RevokeVerification({ club }) {
  const verified = useIsVerified(club);
  const [open, setOpen] = useState(false);
  if (!verified) return null;
  return open
    ? <RefuseForm clubId={club.id} label="Retirar selo" onDone={() => setOpen(false)} />
    : <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(true)}>Retirar selo</Button>;
}
