/** Admin › Números: totais e a evolução no período escolhido. */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchMetricsData, groupByDay, groupByField, groupByMonth } from '../services/metricsService';
import AdminPage from '../components/AdminPage';

const RANGES = [{ value: 30, label: '30 dias' }, { value: 90, label: '90 dias' }, { value: 365, label: '12 meses' }];
const TICK = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' };

export default function AdminMetrics() {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin-metrics'], queryFn: fetchMetricsData });
  const [days, setDays] = useState(365);
  const series = (docs, field) => (days === 365 ? groupByMonth(docs, field, 12) : groupByDay(docs, field, days));
  const adopted = data?.pets.filter((p) => p.status === 'adopted') || [];

  return (
    <AdminPage title="Números" description="Como a plataforma está crescendo.">
      {isLoading && <Skeleton className="h-64 w-full rounded-xl" />}
      {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {data && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Contas', data.users.length], ['Pets cadastrados', data.pets.length], ['Adoções concluídas', adopted.length], ['Denúncias', data.reports.length]].map(([label, total]) => (
              <div key={label} className="flex flex-col-reverse rounded-xl border border-border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-bold tabular-nums text-foreground">{total.toLocaleString('pt-BR')}</dd>
              </div>
            ))}
          </dl>
          <FilterChipsRow field="days" value={days} onChange={setDays} options={RANGES} ariaLabel="Período dos gráficos" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Chart title="Adoções" rows={series(adopted, 'adopted_at')} color="--primary" />
            <Chart title="Contas novas" rows={series(data.users, 'created_at')} color="--accent" />
            <Chart title="Denúncias" rows={series(data.reports, 'created_at')} color="--destructive" />
            <Chart title="Pets por estado, hoje" rows={groupByField(data.pets, 'state').map(({ name, count }) => ({ label: name, count }))} color="--highlight" fixed />
          </div>
        </>
      )}
    </AdminPage>
  );
}

function Chart({ title, rows, color, fixed }) {
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-bold text-foreground">{title}</h2>
      {!fixed && <p className="text-xs text-muted-foreground">{total.toLocaleString('pt-BR')} no período</p>}
      {total === 0 ? <p className="py-12 text-center text-sm text-muted-foreground">Nada no período.</p> : (
        <div className="mt-3 h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ left: -24, right: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="label" tick={TICK} tickLine={false} minTickGap={16} />
              <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} contentStyle={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: 12 }} />
              <Bar dataKey="count" name={title} fill={`hsl(var(${color}))`} radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
