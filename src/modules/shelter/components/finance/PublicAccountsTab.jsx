/**
 * Prestação de contas na página pública do abrigo: totais por período e por
 * categoria. As observações dos lançamentos ficam no painel, porque a equipe
 * pode ter escrito o nome de quem doou.
 */
import { Wallet } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { useShelterLedger } from '../../hooks/useShelterLedger';
import {
  LedgerMonths, LedgerSummary, PeriodPicker, useLedgerPeriod,
} from './LedgerSummary';

const NONE = [];

export default function PublicAccountsTab({ clubId }) {
  const { data: entries = NONE, isLoading, isError, refetch } = useShelterLedger(clubId);
  const { choice, setChoice, filtered } = useLedgerPeriod(entries);

  if (isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  if (isError) return <ErrorState title="Não foi possível carregar a prestação de contas" onRetry={refetch} />;
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="Ainda sem prestação de contas"
        description="Quando o abrigo registrar receitas e despesas, os totais aparecem aqui."
      />
    );
  }
  return (
    <div className="space-y-4">
      <PeriodPicker entries={entries} choice={choice} setChoice={setChoice} />
      <LedgerSummary entries={filtered} />
      <LedgerMonths entries={entries} />
    </div>
  );
}
