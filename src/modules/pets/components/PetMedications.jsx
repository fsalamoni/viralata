/** Lista de medicações do pet, só para quem cuida dele. */
import React from 'react';
import { Pill } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { RecordStatusBadge } from './RecordStatusBadge';

function formatDate(iso) {
  if (!iso) return '—';
  try {
    const d = typeof iso === 'string' ? parseISO(iso) : iso?.toDate?.();
    if (!d) return '—';
    return format(d, "dd 'de' MMM 'de' yyyy", { locale: ptBR });
  } catch {
    return '—';
  }
}

function MedicationCard({ med }) {
  return (
    <li
      className="rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-sm"
      data-testid={`medication-${med.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-[1_1_12rem]">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Pill className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-foreground">{med.name || med.medication}</p>
                <RecordStatusBadge record={med} dateField="start_date" className="text-[10px]" />
              </div>
              {med.dosage && (
                <p className="text-xs text-muted-foreground">{med.dosage}</p>
              )}
            </div>
          </div>
          {med.frequency && (
            <p className="mt-2 text-xs text-muted-foreground">
              <span className="font-medium">Frequência:</span> {med.frequency}
            </p>
          )}
          {med.start_date && (
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="font-medium">Início:</span> {formatDate(med.start_date)}
            </p>
          )}
          {med.end_date && (
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="font-medium">Fim:</span> {formatDate(med.end_date)}
            </p>
          )}
        </div>
      </div>
      {med.notes && (
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
          {med.notes}
        </p>
      )}
    </li>
  );
}

export default function PetMedications({ medications, isLoading }) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    );
  }

  if (!medications || medications.length === 0) {
    return (
      <EmptyState
        icon={Pill}
        title="Nenhuma medicação registrada"
        description="As que você registrar aparecem aqui."
      />
    );
  }

  return (
    <ul className="space-y-2" aria-label="Medicações do pet">
      {medications.map((med) => (
        <MedicationCard key={med.id} med={med} />
      ))}
    </ul>
  );
}
