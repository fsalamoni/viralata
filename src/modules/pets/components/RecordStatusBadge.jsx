/** Aviso de registro agendado, atrasado ou em andamento ("Agendada · amanhã"). O já realizado não leva aviso. */
import { AlertTriangle, CalendarClock } from 'lucide-react';
import { cn } from '@/core/lib/utils';
import {
  PET_OPS_STATUS_LABELS, PET_OPS_STATUS_TONES, proximityLabel, recordStatus,
} from '@/modules/shelter/domain/operational/petOpsScheduling';

export function RecordStatusBadge({ record, dateField, className }) {
  const status = recordStatus(record, new Date(), dateField);
  if (status === 'done') return null;
  const when = proximityLabel(record, new Date(), dateField);
  const Icon = status === 'overdue' ? AlertTriangle : CalendarClock;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', PET_OPS_STATUS_TONES[status], className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {PET_OPS_STATUS_LABELS[status]}{when ? ` · ${when}` : ''}
    </span>
  );
}

export default RecordStatusBadge;
