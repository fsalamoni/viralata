/** Quanto entrou, quanto falta receber e o que mais vende. */
import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { plural } from '@/core/utils/plural';
import { formatBRL } from '@/modules/shelter/domain/store/products';
import { salesSummary } from '@/modules/shelter/domain/store/sales';
import { useStoreOrders } from '@/modules/shelter/hooks/useShelterStore';
import { QueryState } from '@/modules/shelter/components/operations/shared';

const PERIODS = [{ value: 30, label: 'Últimos 30 dias' }, { value: 365, label: 'Último ano' }, { value: 0, label: 'Desde o começo' }];

function Figure({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-extrabold tabular-nums text-foreground">{value}</dd>
      <dd className="text-xs text-muted-foreground">{hint}</dd>
    </div>
  );
}

export default function StoreSalesPanel({ clubId }) {
  const orders = useStoreOrders(clubId);
  const [days, setDays] = useState(30);
  return (
    <QueryState queries={[orders]} what="as vendas">
      {() => {
        if (!orders.data.length) return <EmptyState icon={BarChart3} title="Nenhuma venda ainda" description="Os números aparecem com o primeiro pedido." />;
        const s = salesSummary(orders.data, days);
        return (
          <div className="space-y-4">
            <FilterChipsRow field="periodo" ariaLabel="Período" value={days} onChange={setDays} options={PERIODS} />
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Figure label="Recebido" value={formatBRL(s.paidCents)} hint={plural(s.paidOrders, 'pedido pago', 'pedidos pagos')} />
              <Figure label="A receber" value={formatBRL(s.waitingCents)} hint={plural(s.waitingOrders, 'pedido sem pagamento', 'pedidos sem pagamento')} />
              <Figure label="Produtos vendidos" value={s.units} hint="em pedidos pagos" />
            </dl>
            {s.products.length > 0 && (
              <section>
                <h3 className="mb-2 text-sm font-bold text-foreground">Mais vendidos</h3>
                <ol className="divide-y divide-border rounded-2xl border border-border bg-card">
                  {s.products.slice(0, 10).map((p) => (
                    <li key={p.id} className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm">
                      <span className="text-foreground">{p.name} <span className="text-xs text-muted-foreground">{plural(p.units, 'unidade')}</span></span>
                      <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatBRL(p.cents)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        );
      }}
    </QueryState>
  );
}
