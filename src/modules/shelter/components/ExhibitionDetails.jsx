/** Uma feira do abrigo: dados, animais, voluntários e preparativos. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarX, CheckCircle2, ExternalLink, MoreVertical, Pencil, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { SocialShare } from '@/components/SocialShare';
import { eventWhen } from '@/core/utils/time';
import {
  exhibitionPhase, isExhibitionTerminal,
} from '@/modules/shelter/domain/operational/exhibition';
import { useExhibition, useExhibitionAction, usePostEventLogs } from '@/modules/shelter/hooks/useExhibitions';
import { ExhibitionClose } from './ExhibitionClose';
import { ExhibitionForm } from './ExhibitionForm';
import { ExhibitionOpsPanel } from './ExhibitionOpsPanel';
import { ExhibitionPets } from './ExhibitionPets';
import { ExhibitionShifts } from './ExhibitionShifts';
import { PhaseBadge, WhenWhere } from './ExhibitionsManager';
import { QueryState, run } from './operations/shared';

function Fair({ clubId, exhibition, actor }) {
  const [dialog, setDialog] = useState(null);
  const cancel = useExhibitionAction('cancelExhibition', clubId, actor);
  const logs = usePostEventLogs(clubId, exhibition.id, exhibition.status !== 'cancelled');
  const phase = exhibitionPhase(exhibition);
  const editable = !isExhibitionTerminal(exhibition.status);

  const handleCancel = async () => {
    const reason = await confirmDialog({
      title: 'Cancelar a feira?',
      description: 'Ela sai da agenda pública e os voluntários confirmados recebem um aviso.',
      input: 'Motivo (fica só para a equipe)',
      confirmLabel: 'Cancelar feira',
      cancelLabel: 'Voltar',
    });
    if (reason) await run(cancel, [exhibition.id, reason], 'Feira cancelada.');
  };

  return (
    <>
      <section className="arena-section-card space-y-4 rounded-2xl p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <PhaseBadge exhibition={exhibition} />
            <h2 className="text-xl font-bold text-foreground">{exhibition.title}</h2>
            <WhenWhere exhibition={exhibition} />
          </div>
          {exhibition.status !== 'cancelled' && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Mais opções da feira"><MoreVertical className="h-5 w-5" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild className="min-h-11">
                  <Link to={`/vitrines/${exhibition.id}`}><ExternalLink className="mr-2 h-4 w-4" /> Ver página pública</Link>
                </DropdownMenuItem>
                {editable && (
                  <DropdownMenuItem className="min-h-11 text-destructive" onSelect={handleCancel}>
                    <XCircle className="mr-2 h-4 w-4" /> Cancelar feira
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {exhibition.description && <p className="whitespace-pre-wrap text-sm text-foreground">{exhibition.description}</p>}
        {exhibition.notes && (
          <p className="whitespace-pre-wrap rounded-xl bg-muted p-3 text-sm text-muted-foreground">
            <strong className="font-semibold text-foreground">Só para a equipe: </strong>{exhibition.notes}
          </p>
        )}
        {exhibition.status === 'cancelled' && exhibition.cancellation_reason && (
          <p className="text-sm text-muted-foreground">Motivo do cancelamento: {exhibition.cancellation_reason}</p>
        )}
        {phase === 'to_close' && (
          <p className="rounded-xl bg-highlight/20 p-3 text-sm text-foreground">
            A feira já terminou. Conte para onde foi cada animal e encerre: quem foi adotado sai da lista de adoção.
          </p>
        )}
        {exhibition.status !== 'cancelled' && (
          <div className="flex flex-wrap gap-2">
            {(phase === 'now' || phase === 'to_close') && (
              <Button onClick={() => setDialog('close')}><CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Encerrar feira</Button>
            )}
            {editable && (
              <Button variant="outline" onClick={() => setDialog('edit')}><Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" /> Editar</Button>
            )}
            {editable && phase !== 'to_close' && (
              <SocialShare
                path={`/vitrines/${exhibition.id}`}
                title={exhibition.title}
                text={`${exhibition.title}: ${eventWhen(exhibition.datetime_start, exhibition.datetime_end)}. ${exhibition.venue?.address || ''}`.trim()}
              />
            )}
            {exhibition.status === 'completed' && (exhibition.pet_ids?.length > 0 || exhibition.external_pets?.length > 0) && (
              <Button variant="outline" onClick={() => setDialog('close')}><Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" /> Corrigir destinos</Button>
            )}
          </div>
        )}
      </section>

      <ExhibitionPets clubId={clubId} exhibition={exhibition} actor={actor} logs={logs.data} editable={editable} />
      {exhibition.status !== 'cancelled' && (
        <>
          <ExhibitionShifts clubId={clubId} exhibition={exhibition} actor={actor} editable={editable} />
          <ExhibitionOpsPanel clubId={clubId} exhibition={exhibition} actor={actor} editable={editable} />
        </>
      )}

      {dialog === 'edit' && <ExhibitionForm clubId={clubId} actor={actor} exhibition={exhibition} onClose={() => setDialog(null)} />}
      {dialog === 'close' && logs.data && (
        <ExhibitionClose clubId={clubId} exhibition={exhibition} actor={actor} logs={logs.data} onClose={() => setDialog(null)} />
      )}
    </>
  );
}

export function ExhibitionDetails({ clubId, exhibitionId, actor, onBack }) {
  const query = useExhibition(clubId, exhibitionId);
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Todas as feiras</Button>
      <QueryState queries={[query]} what="a feira">
        {() => (query.data
          ? <Fair clubId={clubId} exhibition={query.data} actor={actor} />
          : <EmptyState icon={CalendarX} title="Feira não encontrada" description="O link pode estar errado." />)}
      </QueryState>
    </div>
  );
}
