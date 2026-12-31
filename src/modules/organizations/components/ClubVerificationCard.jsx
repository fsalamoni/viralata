/** Pedido do selo de verificado, em Configurações › Dados gerais (flag SHELTER_VERIFIED_V1). */
import { useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  useIsVerified, useRequestVerification, useVerificationEnabled, useVerificationRequest,
} from '../hooks/useVerification';

export default function ClubVerificationCard({ club }) {
  return useVerificationEnabled() ? <Card club={club} /> : null;
}

function Card({ club }) {
  const verified = useIsVerified(club);
  const { data: request, isLoading, isError, refetch } = useVerificationRequest(club.id);
  const [open, setOpen] = useState(false);

  let text = 'Um sinal, ao lado do nome, de que a Viralata conferiu que o abrigo existe e quem responde por ele.';
  if (verified) text = 'O selo aparece na página do abrigo e no diretório. Se o nome ou o CNPJ mudar, ele sai até uma nova conferência.';
  else if (request?.status === 'pending') text = 'Pedido enviado. Avisamos no sino quando a conferência terminar.';
  else if (request?.status === 'refused') text = `Ainda não foi possível conceder o selo: ${request.reason}`;
  else if (request?.status === 'verified') text = 'O nome ou o CNPJ mudou desde a conferência. Peça de novo para o selo voltar.';

  return (
    <section className="arena-section-card">
      <header className="arena-section-card-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BadgeCheck className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h3 className="arena-section-card-title">{verified ? 'Abrigo verificado' : 'Selo de abrigo verificado'}</h3>
            {!isLoading && !isError && <p className="arena-section-card-description">{text}</p>}
          </div>
        </div>
      </header>
      <div className="arena-section-card-body empty:hidden">
        {isLoading && <Skeleton className="h-10 w-full" />}
        {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
        {!isLoading && !isError && !verified && request?.status !== 'pending' && (open
          ? <Form club={club} request={request} onDone={() => setOpen(false)} />
          : <Button className="w-full sm:w-auto" onClick={() => setOpen(true)}>{request ? 'Pedir de novo' : 'Pedir o selo'}</Button>)}
      </div>
    </section>
  );
}

function Form({ club, request, onDone }) {
  const send = useRequestVerification(club);
  const [form, setForm] = useState({ responsible: request?.responsible || '', proof: request?.proof || '' });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      await send.mutateAsync(form);
      toast.success('Pedido enviado.');
      onDone();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível enviar o pedido.');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="ver-responsible">Quem responde pelo abrigo</Label>
        <Input id="ver-responsible" value={form.responsible} onChange={set('responsible')} maxLength={80} autoComplete="name" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ver-proof">Como podemos conferir</Label>
        <Textarea
          id="ver-proof" value={form.proof} onChange={set('proof')} maxLength={1000} rows={4} required
          placeholder="Site ou rede social, veterinário que atende, telefone para contato."
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Conferimos o nome {club.name}
        {club.cnpj ? ` e o CNPJ ${club.cnpj}.` : '. Se o abrigo tem CNPJ, preencha e salve em Institucional antes de pedir.'}
        {' '}Só a administração do abrigo e a equipe da Viralata leem este pedido.
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onDone}>Cancelar</Button>
        <Button type="submit" disabled={send.isPending}>{send.isPending ? 'Enviando' : 'Enviar pedido'}</Button>
      </div>
    </form>
  );
}
