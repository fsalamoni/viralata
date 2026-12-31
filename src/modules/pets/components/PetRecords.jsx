import { useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PetOpsDialog } from '@/modules/shelter/components/PetOpsForm';
import { usePetRecordActions, usePetRecords } from '@/modules/shelter/hooks/usePetRecords';
import { PET_OPS_CONFIGS } from '@/modules/shelter/domain/operational/petOpsConfigs';
import { effectiveDate, lasts, nextCareDate, recordStatus } from '@/modules/shelter/domain/operational/petOpsScheduling';
import RecordStatusBadge from './RecordStatusBadge';

const FIRST = 3;

/**
 * Um tipo de registro do pet (vacina, consulta, cuidado...): ver, registrar,
 * concluir, corrigir e excluir no mesmo lugar. `kind` é chave de PET_OPS_CONFIGS.
 */
export default function PetRecords({ pet, kind, onSaved }) {
  const config = PET_OPS_CONFIGS[kind];
  const { dateField, icon: Icon } = config;
  const { data: records = [], isLoading, isError, refetch } = usePetRecords(pet.id, kind);
  const actions = usePetRecordActions(kind, pet.owner_type === 'organization' ? pet.owner_id : null);
  // undefined: fechado; null: registro novo; registro: edição.
  const [editing, setEditing] = useState();
  const [showAll, setShowAll] = useState(false);

  const sorted = [...records].sort((a, b) => (effectiveDate(b, dateField) ?? 0) - (effectiveDate(a, dateField) ?? 0));
  const visible = showAll ? sorted : sorted.slice(0, FIRST);

  return (
    <section className="rounded-3xl border border-border bg-card p-4 sm:p-5" aria-labelledby={`records-${kind}`} data-testid={`records-${kind}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={`records-${kind}`} className="flex min-w-0 items-center gap-2 font-bold text-foreground">
          <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /> {config.title}
        </h2>
        <Button size="sm" variant="outline" onClick={() => setEditing(null)} aria-label={`Registrar: ${config.one.toLowerCase()}`}>
          <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Registrar
        </Button>
      </div>

      {isLoading && <Skeleton className="mt-3 h-14 w-full rounded-2xl" />}
      {isError && (
        <p className="mt-2 text-sm text-muted-foreground">
          Não deu para carregar. <button type="button" className="font-semibold text-primary underline" onClick={() => refetch()}>Tentar de novo</button>
        </p>
      )}
      {!isLoading && !isError && records.length === 0 && <p className="mt-1 text-sm text-muted-foreground">Nada registrado ainda.</p>}

      {visible.length > 0 && (
        <ul className="mt-3 divide-y divide-border">
          {visible.map((r) => {
            const details = [effectiveDate(r, dateField)?.toLocaleDateString('pt-BR'), ...config.details(r)].filter(Boolean);
            const next = kind === 'care_log' && nextCareDate(r, records);
            const open = recordStatus(r, new Date(), dateField) !== 'done';
            const name = config.name(r) || config.one;
            return (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-[1_1_14rem]">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                    <span className="min-w-0 break-words">{name}</span>
                    <RecordStatusBadge record={r} dateField={dateField} />
                  </p>
                  <p className="mt-0.5 break-words text-sm text-muted-foreground">{details.join(' · ')}</p>
                  {next && <p className="mt-0.5 text-sm font-medium text-foreground">Próxima vez: {next.toLocaleDateString('pt-BR')}</p>}
                  {r.notes && <p className="mt-1 whitespace-pre-line break-words text-sm text-foreground/85">{r.notes}</p>}
                </div>
                <div className="-mr-2 flex shrink-0 items-center">
                  {open && (
                    <Button size="sm" variant="ghost" className="text-primary" onClick={() => actions.complete(pet.id, r)} disabled={actions.isPending}>
                      <Check className="mr-1 h-4 w-4" aria-hidden="true" /> {lasts(dateField) ? 'Encerrar' : 'Feito'}
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" aria-label={`Editar ${name}`} onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Excluir ${name}`} onClick={() => actions.remove(pet.id, r)} disabled={actions.isPending}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {sorted.length > FIRST && (
        <Button variant="link" size="sm" className="mt-1 px-0" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Ver menos' : `Ver todos (${sorted.length})`}
        </Button>
      )}

      {editing !== undefined && (
        <PetOpsDialog
          config={config}
          pets={[pet]}
          record={editing}
          submitting={actions.isPending}
          onClose={() => setEditing(undefined)}
          onSubmit={async (petId, data) => {
            if (!(await actions.save(petId, editing, data))) return;
            setEditing(undefined);
            if (!editing) onSaved?.(data);
          }}
        />
      )}
    </section>
  );
}
