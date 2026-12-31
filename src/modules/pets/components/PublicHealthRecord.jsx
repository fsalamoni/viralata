/**
 * Vacinas, vermífugos e antipulgas já aplicados, para quem visita a página do
 * pet. Mostra o que foi aplicado e quando: anotações, prescrição e o nome de
 * quem aplicou ficam com o abrigo. Sem registro, não ocupa lugar.
 */
import { isScheduled } from '@/modules/shelter/domain/operational/petOpsScheduling';
import { parseTimestamp } from '@/core/utils/timestamp';
import { usePetHealthRecords } from '../hooks/usePetHealthRecords';
import { HEALTH_RECORD_TYPE_LABELS } from '../services/petHealthRecordsService';

export default function PublicHealthRecord({ petId }) {
  const { data: records = [] } = usePetHealthRecords(petId);
  const applied = records.filter((r) => !isScheduled(r));
  if (applied.length === 0) return null;

  return (
    <div className="mt-4 border-t border-border pt-4" data-testid="public-health-record">
      <h3 className="mb-2 text-sm font-bold text-foreground">O que já foi aplicado</h3>
      <ul className="divide-y divide-border">
        {applied.map((r) => (
          <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 text-sm">
            <span className="text-foreground">
              <strong>{r.name}</strong>{r.dose ? `, ${r.dose}` : ''}
              <span className="ml-1.5 text-xs text-muted-foreground">{HEALTH_RECORD_TYPE_LABELS[r.type]}</span>
            </span>
            <span className="text-xs text-muted-foreground">{parseTimestamp(r.application_date)?.toLocaleDateString('pt-BR')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
