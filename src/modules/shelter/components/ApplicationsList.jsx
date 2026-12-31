/**
 * Pedidos de adoção do abrigo, do envio ao acompanhamento: respostas, conversa,
 * decisão, entrega com termo assinado e notícias da família.
 * Flag: `shelter_adoption_workflow`.
 */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { CalendarClock, Check, FileText, Loader2, Mail, PawPrint, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/core/lib/utils';
import { parseTimestamp } from '@/core/utils/timestamp';
import { petDisplayName, petPhotoUrl, petSummaryLine } from '@/modules/pets/domain/petSummary';
import { getPetById } from '@/modules/pets/services/petService';
import { CompleteAdoptionDialog, InterviewDialog, ReturnDialog } from '@/modules/shelter/components/AdoptionDialogs';
import { FollowUpSteps } from '@/modules/shelter/components/AdoptionFollowUp';
import ApplicantAnswers from '@/modules/shelter/components/ApplicantAnswers';
import { WhatsAppLink, normalizePhoneToWhatsApp } from '@/modules/users/components/WhatsAppLink';
import {
  APPLICATION_STATUS_LABELS, APPLICATION_STATUS_TONES, formatInterviewDate, interviewMode,
} from '@/modules/shelter/domain/operational/adoption';
import { pendingFollowUps } from '@/modules/shelter/domain/operational/postAdoption';
import {
  useAdoptionNotes, useApplications, useCancelApplication, useCompleteAdoption, useConfirmReturn,
  useDecideApplication, usePostAdoptions, useSaveAdoptionNote, useScheduleInterview,
} from '@/modules/shelter/hooks/useAdoptionApplications';

const FILTERS = [
  { key: 'open', label: 'Para decidir', statuses: ['applied', 'under_review'] },
  { key: 'approved', label: 'Para entregar', statuses: ['approved'] },
  { key: 'adopted', label: 'Adotados', statuses: ['adoption_completed'] },
  { key: 'closed', label: 'Encerrados', statuses: ['rejected', 'cancelled', 'withdrawn'] },
];

const EMPTY_TEXT = {
  open: 'Quando alguém pedir para adotar um pet do abrigo, o pedido aparece aqui e a equipe recebe um aviso.',
  approved: 'Os pedidos aprovados pela equipe ficam aqui até a entrega do pet.',
  adopted: 'Depois da entrega, as notícias que a família mandar aparecem aqui.',
  closed: 'Pedidos recusados, cancelados ou retirados ficam guardados aqui.',
};

// Textos prontos: a recusa exige motivo e a pessoa recebe exatamente este texto.
const REJECTION_REASONS = [
  'Escolhemos outra família para este pet.',
  'A moradia não é adequada para as necessidades deste pet.',
  'Não conseguimos contato para conversar sobre a adoção.',
];

const DECISION = {
  approved: {
    title: (name, pet) => `Aprovar ${name} para adotar ${pet}?`,
    description: 'O pet sai da busca, os outros pedidos para ele são recusados e todos recebem um aviso.',
    label: 'Mensagem para a pessoa (opcional)',
    placeholder: 'Ex.: Pode buscar no sábado, das 10h às 16h.',
    confirm: 'Aprovar adoção',
    done: 'Adoção aprovada. A pessoa foi avisada.',
  },
  rejected: {
    title: (name) => `Recusar o pedido de ${name}?`,
    description: 'A pessoa recebe um aviso com o motivo.',
    label: 'Motivo',
    placeholder: 'Explique com gentileza o motivo da recusa.',
    confirm: 'Recusar pedido',
    done: 'Pedido recusado. A pessoa foi avisada.',
    required: true,
  },
  cancelled: {
    title: (name) => `Desfazer a aprovação de ${name}?`,
    description: 'O pet volta para a busca e a pessoa recebe um aviso com o motivo.',
    label: 'Motivo',
    placeholder: 'Ex.: A família desistiu na entrega.',
    confirm: 'Desfazer aprovação',
    done: 'Aprovação desfeita. O pet voltou para a busca.',
    required: true,
  },
};

function applicantName(app) {
  return app.applicant_form?.full_name || 'Pessoa interessada';
}

/** Adoção que pede atenção da equipe: devolução, pedido de ajuda ou silêncio. */
function needsAttention(post) {
  if (post?.status !== 'active') return false;
  const answers = Object.values(post.check_ins || {}).sort((a, b) => b.at.localeCompare(a.at));
  return Boolean(post.return_requested_at) || answers[0]?.mood === 'help' || pendingFollowUps(post).some((s) => s.late);
}

/** Com `petId`, mostra todos os pedidos daquele pet, sem filtros (página do pet). */
export function ApplicationsList({ shelterClubId, petId, canAdmin = false, actor }) {
  const [filter, setFilter] = useState('open');
  const [decision, setDecision] = useState(null);
  // Diálogo aberto fora da decisão: { kind: 'interview' | 'complete' | 'return', app }.
  const [dialog, setDialog] = useState(null);
  const { data: apps = [], isLoading, isError, refetch } = useApplications(shelterClubId, { petId });
  const decide = useDecideApplication(shelterClubId);
  const cancel = useCancelApplication(shelterClubId);
  const schedule = useScheduleInterview(shelterClubId);
  const complete = useCompleteAdoption(shelterClubId);
  const giveBack = useConfirmReturn(shelterClubId);
  const { data: posts = {} } = usePostAdoptions(shelterClubId);
  const { data: notes = {} } = useAdoptionNotes(shelterClubId);
  const busy = [decide, cancel, schedule, complete, giveBack].some((m) => m.isPending);

  const petIds = useMemo(() => [...new Set(apps.map((a) => a.pet_id).filter(Boolean))], [apps]);
  const petQueries = useQueries({
    queries: petIds.map((id) => ({ queryKey: ['pet', id], queryFn: () => getPetById(id), staleTime: 60_000 })),
  });
  const petById = Object.fromEntries(petIds.map((id, i) => [id, petQueries[i]?.data]));

  const counts = Object.fromEntries(FILTERS.map((f) => [f.key, apps.filter((a) => f.statuses.includes(a.status)).length]));
  const stage = (a) => FILTERS.findIndex((f) => f.statuses.includes(a.status));
  const visible = apps
    .filter((a) => petId || FILTERS[stage(a)]?.key === filter)
    .sort((a, b) => needsAttention(posts[b.id]) - needsAttention(posts[a.id]) || stage(a) - stage(b));
  const attention = apps.filter((a) => needsAttention(posts[a.id])).length;

  async function runDialog(mutation, vars, done) {
    try {
      await mutation.mutateAsync({ applicationId: dialog.app.id, actor, ...vars });
      toast.success(done);
      setDialog(null);
    } catch (err) {
      toast.error(err?.code === 'permission-denied'
        ? 'Você não tem permissão para cuidar deste pedido.'
        : err?.message || 'Não foi possível salvar. Tente de novo.');
    }
  }

  async function changeStatus(app, toStatus, notes) {
    try {
      if (toStatus === 'cancelled') {
        await cancel.mutateAsync({ applicationId: app.id, reason: notes, actor });
      } else {
        await decide.mutateAsync({
          applicationId: app.id,
          decision: { to_status: toStatus, ...(notes ? { decision_notes: notes } : {}) },
          actor,
        });
      }
      toast.success(DECISION[toStatus]?.done || 'Pedido atualizado. A pessoa foi avisada.');
      setDecision(null);
    } catch (err) {
      toast.error(err?.code === 'permission-denied'
        ? 'Você não tem permissão para decidir este pedido.'
        : err?.message || 'Não foi possível salvar a decisão. Tente de novo.');
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-3" aria-label="Carregando pedidos de adoção">
        <Skeleton className="h-10 w-72 rounded-xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        icon={PawPrint}
        title="Não foi possível carregar os pedidos"
        description="Verifique sua conexão e tente de novo."
        action={<Button variant="outline" onClick={() => refetch()}>Tentar de novo</Button>}
      />
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="applications-title" data-testid="applications-list">
      <div>
        <h2 id="applications-title" className="text-lg font-bold text-foreground">Pedidos de adoção</h2>
        <p className="text-sm text-muted-foreground">Leia as respostas, converse com a pessoa e decida.</p>
      </div>

      {!petId && <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar pedidos">
        {FILTERS.map((f) => (
          <Button
            key={f.key}
            size="sm"
            variant={filter === f.key ? 'default' : 'outline'}
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
          >
            {f.label} ({counts[f.key]})
            {f.key === 'adopted' && attention > 0 && (
              <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground" title="Precisam de atenção">{attention}</span>
            )}
          </Button>
        ))}
      </div>}

      {visible.length === 0 ? (
        <EmptyState
          icon={PawPrint}
          title={petId ? 'Nenhum pedido ainda' : 'Nenhum pedido aqui'}
          description={petId ? 'Quando alguém pedir para adotar, o pedido aparece aqui e a equipe recebe um aviso.' : EMPTY_TEXT[filter]}
        />
      ) : (
        <ol className="space-y-3">
          {visible.map((app) => (
            <ApplicationCard
              key={app.id}
              app={app}
              pet={petById[app.pet_id]}
              canAdmin={canAdmin}
              busy={busy}
              post={posts[app.id]}
              note={notes[app.id]}
              clubId={shelterClubId}
              actor={actor}
              onOpen={(kind) => setDialog({ kind, app })}
              onDecide={(toStatus) => setDecision({ app, toStatus })}
            />
          ))}
        </ol>
      )}

      {decision && (
        <DecisionDialog
          app={decision.app}
          toStatus={decision.toStatus}
          petName={petDisplayName(petById[decision.app.pet_id], decision.app.pet_name || 'este pet')}
          busy={busy}
          onClose={() => setDecision(null)}
          onConfirm={(text) => changeStatus(decision.app, decision.toStatus, text)}
        />
      )}
      {dialog?.kind === 'interview' && (
        <InterviewDialog
          app={dialog.app}
          name={applicantName(dialog.app)}
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(input) => runDialog(schedule, { input }, 'Conversa marcada. A pessoa foi avisada.')}
        />
      )}
      {dialog?.kind === 'complete' && (
        <CompleteAdoptionDialog
          app={dialog.app}
          name={applicantName(dialog.app)}
          petName={petDisplayName(petById[dialog.app.pet_id], dialog.app.pet_name || 'o pet')}
          signerName={actor?.displayName}
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(input) => runDialog(complete, { input }, 'Adoção concluída. O termo está assinado pelos dois lados.')}
        />
      )}
      {dialog?.kind === 'return' && (
        <ReturnDialog
          byShelter
          petName={petDisplayName(petById[dialog.app.pet_id], dialog.app.pet_name || 'O pet')}
          initialReason={posts[dialog.app.id]?.return_reason || ''}
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(reason) => runDialog(giveBack, { reason }, 'Volta registrada. O pet está na busca de novo.')}
        />
      )}
    </section>
  );
}

function ApplicationCard({ app, pet, post, note, clubId, actor, canAdmin, busy, onOpen, onDecide }) {
  const name = applicantName(app);
  const petName = petDisplayName(pet, app.pet_name || 'Pet');
  const photo = petPhotoUrl(pet);
  const sentAt = parseTimestamp(app.created_at)?.toLocaleDateString('pt-BR');
  const { phone, email } = app.applicant_form || {};
  const isOpen = ['applied', 'under_review'].includes(app.status);
  const adopted = app.status === 'adoption_completed';
  const returned = post?.status === 'returned';
  const answers = <ApplicantAnswers form={app.applicant_form} petForm={pet?.adoption_form} formAnswers={app.form_answers} />;

  return (
    <li className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Link to={`/pet/${app.pet_id}`} className="shrink-0" aria-label={`Ver ${petName}`}>
          {photo ? (
            <img src={photo} alt="" className="h-14 w-14 rounded-xl object-cover" loading="lazy" />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <PawPrint className="h-6 w-6" aria-hidden="true" />
            </span>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-semibold text-foreground">{name} {adopted ? 'adotou' : 'quer adotar'} {petName}</h3>
          <p className="text-xs text-muted-foreground">
            {[
              petSummaryLine(pet),
              adopted && app.delivered_at ? `Entregue em ${new Date(app.delivered_at).toLocaleDateString('pt-BR')}` : sentAt && `Enviado em ${sentAt}`,
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
        <Badge className={cn('shrink-0', APPLICATION_STATUS_TONES[app.status])}>
          {returned ? 'Devolvido' : APPLICATION_STATUS_LABELS[app.status] || app.status}
        </Badge>
      </div>

      {adopted && post && (
        <div className="mt-4 space-y-4">
          {post.return_requested_at && !returned && (
            <p className="rounded-lg bg-destructive/10 p-3 text-sm text-foreground">
              <span className="font-semibold">A família precisa devolver: </span>{post.return_reason}
            </p>
          )}
          {returned
            ? <p className="text-sm text-muted-foreground">Voltou ao abrigo em {new Date(post.returned_at).toLocaleDateString('pt-BR')}{post.return_reason ? `: ${post.return_reason}` : '.'}</p>
            : <FollowUpSteps post={post} petName={petName} />}
        </div>
      )}

      {adopted ? (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-primary">Respostas do pedido</summary>
          <div className="mt-3">{answers}</div>
        </details>
      ) : (
        <div className="mt-4">{answers}</div>
      )}

      {app.interview_at && !adopted && <InterviewLine app={app} />}

      {app.decision_notes && (
        <p className="mt-3 rounded-lg bg-muted/50 p-3 text-sm text-foreground">
          <span className="font-semibold">Mensagem enviada: </span>{app.decision_notes}
        </p>
      )}

      {canAdmin && <TeamNote clubId={clubId} applicationId={app.id} note={note} actor={actor} />}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        {normalizePhoneToWhatsApp(phone) ? (
          <WhatsAppLink phone={phone} message={adopted ? `Olá, ${name}! Como ${petName} está?` : `Olá, ${name}! Sou do abrigo e recebi seu pedido para adotar ${petName}.`} />
        ) : email && (
          <Button asChild size="sm" variant="outline">
            <a href={`mailto:${email}`}><Mail className="mr-1.5 h-4 w-4" aria-hidden="true" />Enviar e-mail</a>
          </Button>
        )}
        {adopted && app.terms_accepted_at && (
          <Button asChild size="sm" variant="outline">
            <Link to={`/adocoes/${clubId}/${app.id}/termo`}><FileText className="mr-1.5 h-4 w-4" aria-hidden="true" />Ver termo</Link>
          </Button>
        )}
        {canAdmin && (isOpen || app.status === 'approved') && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onOpen('interview')}>
            <CalendarClock className="mr-1.5 h-4 w-4" aria-hidden="true" />{app.interview_at ? 'Remarcar conversa' : 'Marcar conversa'}
          </Button>
        )}
        {canAdmin && isOpen && (
          <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onDecide('rejected')}>
              <X className="mr-1.5 h-4 w-4" aria-hidden="true" />Recusar
            </Button>
            <Button size="sm" disabled={busy} onClick={() => onDecide('approved')}>
              <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />Aprovar
            </Button>
          </div>
        )}
        {canAdmin && app.status === 'approved' && (
          <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDecide('cancelled')}>Desfazer aprovação</Button>
            <Button size="sm" disabled={busy} onClick={() => onOpen('complete')}>
              <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />Entregar pet
            </Button>
          </div>
        )}
        {canAdmin && adopted && post?.status === 'active' && (
          <Button size="sm" variant={post.return_requested_at ? 'destructive' : 'ghost'} className="sm:ml-auto" disabled={busy} onClick={() => onOpen('return')}>
            O pet voltou ao abrigo
          </Button>
        )}
      </div>
    </li>
  );
}

const INTERVIEW_STATUS = {
  scheduled: 'Aguardando a pessoa confirmar',
  confirmed: 'Confirmada',
  reschedule: 'Pediu outro horário',
};

function InterviewLine({ app }) {
  return (
    <p className="mt-3 flex items-start gap-2 rounded-lg bg-primary/5 p-3 text-sm text-foreground">
      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 break-words">
        <span className="font-semibold">Conversa: </span>
        {[formatInterviewDate(app.interview_at), interviewMode(app.interview_mode)?.label, app.interview_place].filter(Boolean).join(' · ')}
        <span className="block text-muted-foreground">
          {INTERVIEW_STATUS[app.interview_status]}{app.interview_reply ? `: ${app.interview_reply}` : '.'}
        </span>
      </span>
    </p>
  );
}

/** Anotação interna. Abre com um toque e mostra o começo do texto quando existe. */
function TeamNote({ clubId, applicationId, note, actor }) {
  const save = useSaveAdoptionNote(clubId);
  const [text, setText] = useState(note?.text || '');
  const [open, setOpen] = useState(false);
  const saved = note?.text || '';
  return (
    <div className="mt-3 text-sm">
      {!open ? (
        <button
          type="button"
          className="text-left font-semibold text-primary hover:underline"
          onClick={() => { setText(saved); setOpen(true); }}
        >
          {saved ? 'Anotação da equipe' : 'Anotar para a equipe'}
          {saved && <span className="block whitespace-pre-line font-normal text-foreground">{saved}</span>}
        </button>
      ) : (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await save.mutateAsync({ applicationId, text, actor });
              setOpen(false);
            } catch {
              toast.error('Não foi possível salvar a anotação. Tente de novo.');
            }
          }}
        >
          <Label htmlFor={`note-${applicationId}`}>Anotação da equipe (quem pediu a adoção não vê)</Label>
          <Textarea id={`note-${applicationId}`} rows={3} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={save.isPending || text.trim() === saved}>Salvar anotação</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Voltar</Button>
          </div>
        </form>
      )}
    </div>
  );
}

function DecisionDialog({ app, toStatus, petName, busy, onClose, onConfirm }) {
  const [notes, setNotes] = useState('');
  const text = DECISION[toStatus];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{text.title(applicantName(app), petName)}</DialogTitle>
          <DialogDescription>{text.description}</DialogDescription>
        </DialogHeader>
        {toStatus === 'rejected' && (
          <div className="flex flex-col items-start gap-2">
            {REJECTION_REASONS.map((reason) => (
              <Button key={reason} type="button" size="sm" variant="outline" className="h-auto whitespace-normal py-2 text-left" onClick={() => setNotes(reason)}>
                {reason}
              </Button>
            ))}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="decision-notes">{text.label}</Label>
          <Textarea
            id="decision-notes"
            rows={4}
            maxLength={2000}
            value={notes}
            placeholder={text.placeholder}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Voltar</Button>
          <Button
            type="button"
            variant={toStatus === 'approved' ? 'default' : 'destructive'}
            disabled={busy || (text.required && !notes.trim())}
            onClick={() => onConfirm(notes.trim())}
          >
            {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />}
            {text.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ApplicationsList;
