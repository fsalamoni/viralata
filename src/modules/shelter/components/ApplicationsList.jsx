/**
 * Pedidos de adoção do abrigo: quem pediu, para qual pet, as respostas e a
 * decisão. Flag: `shelter_adoption_workflow`.
 */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { Check, Loader2, Mail, PawPrint, X } from 'lucide-react';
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
import ApplicantAnswers from '@/modules/shelter/components/ApplicantAnswers';
import { WhatsAppLink, normalizePhoneToWhatsApp } from '@/modules/users/components/WhatsAppLink';
import {
  APPLICATION_STATUS_LABELS, APPLICATION_STATUS_TONES,
} from '@/modules/shelter/domain/operational/adoption';
import {
  useApplications, useCancelApplication, useDecideApplication,
} from '@/modules/shelter/hooks/useAdoptionApplications';

const FILTERS = [
  { key: 'open', label: 'Para decidir', statuses: ['applied', 'under_review'] },
  { key: 'approved', label: 'Aprovados', statuses: ['approved', 'adoption_completed'] },
  { key: 'closed', label: 'Encerrados', statuses: ['rejected', 'cancelled', 'withdrawn'] },
];

const EMPTY_TEXT = {
  open: 'Quando alguém pedir para adotar um pet do abrigo, o pedido aparece aqui e a equipe recebe um aviso.',
  approved: 'Os pedidos aprovados pela equipe ficam aqui até a entrega do pet.',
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

export function ApplicationsList({ shelterClubId, canAdmin = false, actor }) {
  const [filter, setFilter] = useState('open');
  const [decision, setDecision] = useState(null);
  const { data: apps = [], isLoading, isError, refetch } = useApplications(shelterClubId);
  const decide = useDecideApplication(shelterClubId);
  const cancel = useCancelApplication(shelterClubId);
  const busy = decide.isPending || cancel.isPending;

  const petIds = useMemo(() => [...new Set(apps.map((a) => a.pet_id).filter(Boolean))], [apps]);
  const petQueries = useQueries({
    queries: petIds.map((id) => ({ queryKey: ['pet', id], queryFn: () => getPetById(id), staleTime: 60_000 })),
  });
  const petById = Object.fromEntries(petIds.map((id, i) => [id, petQueries[i]?.data]));

  const counts = Object.fromEntries(FILTERS.map((f) => [f.key, apps.filter((a) => f.statuses.includes(a.status)).length]));
  const visible = apps.filter((a) => FILTERS.find((f) => f.key === filter).statuses.includes(a.status));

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

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar pedidos">
        {FILTERS.map((f) => (
          <Button
            key={f.key}
            size="sm"
            variant={filter === f.key ? 'default' : 'outline'}
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
          >
            {f.label} ({counts[f.key]})
          </Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={PawPrint} title="Nenhum pedido aqui" description={EMPTY_TEXT[filter]} />
      ) : (
        <ol className="space-y-3">
          {visible.map((app) => (
            <ApplicationCard
              key={app.id}
              app={app}
              pet={petById[app.pet_id]}
              canAdmin={canAdmin}
              busy={busy}
              onReview={() => changeStatus(app, 'under_review')}
              onComplete={() => changeStatus(app, 'adoption_completed')}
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
          onConfirm={(notes) => changeStatus(decision.app, decision.toStatus, notes)}
        />
      )}
    </section>
  );
}

function ApplicationCard({ app, pet, canAdmin, busy, onReview, onComplete, onDecide }) {
  const name = applicantName(app);
  const petName = petDisplayName(pet, app.pet_name || 'Pet');
  const photo = petPhotoUrl(pet);
  const sentAt = parseTimestamp(app.created_at)?.toLocaleDateString('pt-BR');
  const { phone, email } = app.applicant_form || {};
  const isOpen = ['applied', 'under_review'].includes(app.status);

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
          <h3 className="break-words font-semibold text-foreground">{name} quer adotar {petName}</h3>
          <p className="text-xs text-muted-foreground">
            {[petSummaryLine(pet), sentAt && `Enviado em ${sentAt}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        <Badge className={cn('shrink-0', APPLICATION_STATUS_TONES[app.status])}>
          {APPLICATION_STATUS_LABELS[app.status] || app.status}
        </Badge>
      </div>

      <div className="mt-4">
        <ApplicantAnswers form={app.applicant_form} petForm={pet?.adoption_form} formAnswers={app.form_answers} />
      </div>

      {app.decision_notes && (
        <p className="mt-3 rounded-lg bg-muted/50 p-3 text-sm text-foreground">
          <span className="font-semibold">Mensagem enviada: </span>{app.decision_notes}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        {normalizePhoneToWhatsApp(phone) ? (
          <WhatsAppLink phone={phone} message={`Olá, ${name}! Sou do abrigo e recebi seu pedido para adotar ${petName}.`} />
        ) : email && (
          <Button asChild size="sm" variant="outline">
            <a href={`mailto:${email}`}><Mail className="mr-1.5 h-4 w-4" aria-hidden="true" />Enviar e-mail</a>
          </Button>
        )}
        {canAdmin && isOpen && (
          <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
            {app.status === 'applied' && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={onReview}>Marcar em análise</Button>
            )}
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
            <Button size="sm" disabled={busy} onClick={onComplete}>
              <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />Pet entregue
            </Button>
          </div>
        )}
      </div>
    </li>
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
