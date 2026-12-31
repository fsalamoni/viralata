/**
 * Pedido de adoção visto por quem pediu: em que pé está, o que fazer agora,
 * a conversa com o abrigo, o termo e o acompanhamento depois da entrega.
 * Rota: `/adocoes/:clubId/:applicationId`.
 */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, Building2, CalendarClock, CheckCircle2, Circle, FileText, Loader2, PawPrint, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ErrorState, isOffline } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { cn } from '@/core/lib/utils';
import { parseTimestamp } from '@/core/utils/timestamp';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import { petDisplayName, petPhotoUrl } from '@/modules/pets/domain/petSummary';
import { getPetById } from '@/modules/pets/services/petService';
import { ReturnDialog } from '@/modules/shelter/components/AdoptionDialogs';
import { FollowUpSteps } from '@/modules/shelter/components/AdoptionFollowUp';
import {
  APPLICATION_STATUS_LABELS, APPLICATION_STATUS_TONES, formatInterviewDate, interviewMode, isTerminal,
} from '@/modules/shelter/domain/operational/adoption';
import {
  useApplication, useCancelApplication, useCancelReturnRequest, usePostAdoption, useReplyInterview,
  useRequestReturn, useSubmitCheckIn,
} from '@/modules/shelter/hooks/useAdoptionApplications';

const NEXT_STEP = {
  applied: () => 'O abrigo recebeu seu pedido e vai ler suas respostas. Você recebe um aviso a cada novidade.',
  under_review: () => 'O abrigo está analisando seu pedido. Você recebe um aviso quando houver uma decisão.',
  approved: (pet) => `Combine com o abrigo o dia de buscar ${pet}. Na entrega, o abrigo assina o termo e a adoção é concluída.`,
  adoption_completed: (pet) => `${pet} agora faz parte da sua família. Conte ao abrigo como está a adaptação nas datas abaixo.`,
  rejected: () => 'Desta vez não deu certo, mas há outros pets esperando por uma família.',
  cancelled: () => 'O abrigo cancelou este pedido.',
  withdrawn: () => 'Você desistiu deste pedido.',
};

const day = (value) => {
  const d = parseTimestamp(value);
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('pt-BR') : null;
};

function buildSteps(app) {
  const closed = ['rejected', 'cancelled', 'withdrawn'].includes(app.status);
  const approved = ['approved', 'adoption_completed'].includes(app.status);
  const steps = [{ label: 'Pedido enviado', at: day(app.created_at), state: 'done' }];
  if (app.interview_at) {
    const done = approved || closed || new Date(app.interview_at) < new Date();
    steps.push({ label: 'Conversa com o abrigo', at: day(app.interview_at), state: done ? 'done' : 'next' });
  }
  if (closed) return [...steps, { label: APPLICATION_STATUS_LABELS[app.status], at: day(app.decided_at), state: 'closed' }];
  const delivered = app.status === 'adoption_completed';
  return [
    ...steps,
    { label: approved ? 'Pedido aprovado' : 'Decisão do abrigo', at: approved ? day(app.decided_at) : null, state: approved ? 'done' : 'next' },
    { label: delivered ? 'Pet entregue' : 'Entrega do pet', at: delivered ? day(app.delivered_at) : null, state: delivered ? 'done' : 'next' },
  ];
}

const STEP_ICON = {
  done: [CheckCircle2, 'text-success'],
  next: [Circle, 'text-muted-foreground'],
  closed: [XCircle, 'text-destructive'],
};

function Card({ title, children }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      {title && <h2 className="mb-3 text-base font-bold text-foreground">{title}</h2>}
      {children}
    </section>
  );
}

export default function AdoptionDetail() {
  const { clubId, applicationId } = useParams();
  const { user } = useAuth();
  const wrapperClass = useArenaPageClasses('arena-page mx-auto w-full max-w-2xl px-4 py-6 sm:px-6');
  const [dialog, setDialog] = useState(null);

  const { data: app, isLoading, error, refetch } = useApplication(clubId, applicationId);
  const { data: club } = useClub(clubId);
  const { data: pet } = useQuery({
    queryKey: ['pet', app?.pet_id],
    queryFn: () => getPetById(app.pet_id),
    enabled: Boolean(app?.pet_id),
    staleTime: 60_000,
  });
  const { data: post } = usePostAdoption(clubId, applicationId, app?.status === 'adoption_completed');

  const reply = useReplyInterview(clubId, applicationId);
  const withdraw = useCancelApplication(clubId);
  const answer = useSubmitCheckIn(clubId, applicationId);
  const askReturn = useRequestReturn(clubId, applicationId);
  const keepPet = useCancelReturnRequest(clubId, applicationId);
  const actor = { uid: user?.uid, displayName: user?.displayName };

  async function run(action, done) {
    try {
      await action();
      toast.success(done);
      setDialog(null);
      return true;
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
      return false;
    }
  }

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3 text-muted-foreground">
      <Link to="/meu-painel"><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />Minhas adoções</Link>
    </Button>
  );

  if (isLoading) {
    return (
      <div className={wrapperClass} aria-label="Carregando pedido">
        <Skeleton className="mb-3 h-8 w-40" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-52 w-full rounded-2xl" />
      </div>
    );
  }

  if (isOffline(error)) {
    return (
      <div className={wrapperClass}>
        {back}
        <ErrorState title="Não foi possível abrir o pedido" description="Ele continua salvo. Confira a internet e tente de novo." onRetry={refetch} />
      </div>
    );
  }

  if (!app) {
    return (
      <div className={wrapperClass}>
        {back}
        <EmptyState
          icon={FileText}
          title="Pedido não encontrado"
          description="Este pedido de adoção não existe ou você não tem acesso a ele."
          action={<Button asChild variant="outline"><Link to="/meu-painel">Minhas adoções</Link></Button>}
        />
      </div>
    );
  }

  const petName = petDisplayName(pet, app.pet_name || 'o pet');
  const photo = petPhotoUrl(pet);
  const mine = app.applicant_uid === user?.uid;
  const returned = post?.status === 'returned';

  return (
    <div className={wrapperClass}>
      {back}
      <div className="space-y-4">
        <Card>
          <div className="flex items-start gap-4">
            <Link to={`/pet/${app.pet_id}`} className="shrink-0" aria-label={`Ver ${petName}`}>
              {photo ? (
                <img src={photo} alt="" className="h-20 w-20 rounded-xl object-cover" />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <PawPrint className="h-8 w-8" aria-hidden="true" />
                </span>
              )}
            </Link>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h1 className="break-words text-xl font-bold text-foreground">Adoção de {petName}</h1>
              <Badge className={APPLICATION_STATUS_TONES[app.status]}>
                {returned ? 'Devolvido ao abrigo' : APPLICATION_STATUS_LABELS[app.status] || app.status}
              </Badge>
              {club?.name && (
                <Link to={`/organizacoes/${clubId}`} className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                  <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />{club.name}
                </Link>
              )}
            </div>
          </div>
          <p className="mt-4 text-sm text-foreground">
            {returned ? `${petName} voltou ao abrigo em ${day(post.returned_at)}.` : NEXT_STEP[app.status]?.(petName)}
          </p>
          {app.decision_notes && (
            <p className="mt-3 rounded-lg bg-muted/50 p-3 text-sm text-foreground">
              <span className="font-semibold">Mensagem do abrigo: </span>{app.decision_notes}
            </p>
          )}
          {app.status === 'rejected' && (
            <Button asChild size="sm" className="mt-4"><Link to="/feed">Ver outros pets</Link></Button>
          )}
        </Card>

        {app.interview_at && !isTerminal(app.status) && (
          <InterviewCard
            app={app}
            canReply={mine}
            busy={reply.isPending}
            onReply={(input) => run(
              () => reply.mutateAsync({ reply: input, actor }),
              input.confirmed ? 'Conversa confirmada. O abrigo foi avisado.' : 'O abrigo foi avisado e vai propor outro horário.',
            )}
          />
        )}

        {post && !returned && (
          <Card title="Acompanhamento">
            {post.return_requested_at && (
              <div className="mb-4 rounded-lg bg-highlight/20 p-3 text-sm text-foreground">
                <p>Você avisou que precisa devolver {petName}. O abrigo vai falar com você para combinar.</p>
                {mine && (
                  <Button
                    size="sm" variant="outline" className="mt-2" disabled={keepPet.isPending}
                    onClick={() => run(() => keepPet.mutateAsync({ actor }), `Que bom! O abrigo já sabe que ${petName} fica com você.`)}
                  >
                    Vou ficar com {petName}
                  </Button>
                )}
              </div>
            )}
            <FollowUpSteps
              post={post}
              petName={petName}
              uid={user?.uid}
              busy={answer.isPending}
              onAnswer={mine ? async (stepIndex, input) => {
                await answer.mutateAsync({ stepIndex, input, actor });
                toast.success('Obrigado por contar! O abrigo recebeu.');
              } : undefined}
            />
          </Card>
        )}

        <Card title="Andamento">
          <ol className="space-y-3">
            {buildSteps(app).map((step) => {
              const [Icon, tone] = STEP_ICON[step.state];
              return (
                <li key={step.label} className="flex items-center gap-3 text-sm">
                  <Icon className={cn('h-5 w-5 shrink-0', tone)} aria-hidden="true" />
                  <span className={step.state === 'next' ? 'text-muted-foreground' : 'font-medium text-foreground'}>{step.label}</span>
                  {step.at && <span className="ml-auto text-xs text-muted-foreground">{step.at}</span>}
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {app.terms_accepted_at && (
              <Button asChild size="sm" variant="outline">
                <Link to={`/adocoes/${clubId}/${applicationId}/termo`}><FileText className="mr-1.5 h-4 w-4" aria-hidden="true" />Ver termo de adoção</Link>
              </Button>
            )}
            {mine && !isTerminal(app.status) && (
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialog('withdraw')}>Desistir do pedido</Button>
            )}
            {mine && post?.status === 'active' && !post.return_requested_at && (
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialog('return')}>Preciso devolver</Button>
            )}
          </div>
        </Card>
      </div>

      <AlertDialog open={dialog === 'withdraw'} onOpenChange={(open) => !open && setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desistir de adotar {petName}?</AlertDialogTitle>
            <AlertDialogDescription>O abrigo recebe um aviso. Se mudar de ideia, você pode enviar outro pedido.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={withdraw.isPending}
              onClick={() => run(() => withdraw.mutateAsync({ applicationId, reason: null, actor }), 'Pedido retirado. O abrigo foi avisado.')}
            >
              Desistir do pedido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {dialog === 'return' && (
        <ReturnDialog
          petName={petName}
          busy={askReturn.isPending}
          onClose={() => setDialog(null)}
          onConfirm={(reason) => run(() => askReturn.mutateAsync({ reason, actor }), 'O abrigo foi avisado e vai falar com você.')}
        />
      )}
    </div>
  );
}

function InterviewCard({ app, canReply, busy, onReply }) {
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const mode = interviewMode(app.interview_mode);
  const past = new Date(app.interview_at) < new Date();
  const isLink = /^https?:\/\//.test(app.interview_place || '');

  return (
    <Card title="Conversa com o abrigo">
      <div className="flex items-start gap-3">
        <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-foreground first-letter:uppercase">{formatInterviewDate(app.interview_at)}</p>
          <p className="break-words text-muted-foreground">
            {mode?.label}
            {app.interview_place && (isLink
              ? <>{' · '}<a href={app.interview_place} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">Abrir a chamada</a></>
              : ` · ${app.interview_place}`)}
          </p>
          {app.interview_status === 'confirmed' && <p className="mt-1 font-medium text-success">Você confirmou.</p>}
          {app.interview_status === 'reschedule' && (
            <p className="mt-1 text-muted-foreground">Você pediu outro horário: {app.interview_reply}</p>
          )}
        </div>
      </div>
      {canReply && !past && app.interview_status === 'scheduled' && !asking && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => onReply({ confirmed: true })}>
            {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />}Confirmar
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setAsking(true)}>Pedir outro horário</Button>
        </div>
      )}
      {asking && app.interview_status === 'scheduled' && (
        <form
          className="mt-4 space-y-2"
          onSubmit={(e) => { e.preventDefault(); if (message.trim()) onReply({ confirmed: false, message: message.trim() }); }}
        >
          <Label htmlFor="interview-message">Quando você pode?</Label>
          <Input id="interview-message" value={message} maxLength={500} placeholder="Ex.: depois das 18h, ou no sábado" onChange={(e) => setMessage(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={busy || !message.trim()}>Enviar ao abrigo</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(false)}>Voltar</Button>
          </div>
        </form>
      )}
    </Card>
  );
}
