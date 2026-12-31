/** Rotina, manutenção, estoque e patrimônio do abrigo (flag SHELTER_OPERATIONS_V1). */
import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { assetState } from '../domain/operational/assets';
import { isAreaClosed, routineState, todayISO } from '../domain/operational/routines';
import { stockPosition } from '../domain/operational/stock';
import {
  useAssets, useOpenMaintenance, useRoutineRuns, useRoutines, useStock,
} from '../hooks/useShelterOperations';
import { AssetsPanel } from './operations/AssetsPanel';
import { MaintenancePanel } from './operations/MaintenancePanel';
import { RoutinePanel } from './operations/RoutinePanel';
import { StockPanel } from './operations/StockPanel';
import { QueryState } from './operations/shared';

export default function ShelterOperationsTab({ clubId, isAdmin }) {
  const [tab, setTab] = useState('routine');
  const today = todayISO();
  const routines = useRoutines(clubId);
  const runs = useRoutineRuns(clubId);
  const orders = useOpenMaintenance(clubId);
  const stock = useStock(clubId);
  const assets = useAssets(clubId);

  // Só conta o que carregou: número errado aqui passaria por "nada pendente".
  const pending = routines.data && runs.data && routines.data.reduce((n, r) => {
    const s = routineState(r, runs.data.find((x) => x.routine_id === r.id && x.date === today));
    return n + s.total - s.done;
  }, 0);
  const alerts = stock.data?.filter((i) => stockPosition(i, today).alert).length;
  const closed = (orders.data || []).filter((o) => isAreaClosed(o, today));

  const tabs = [
    ['routine', 'Rotina', pending],
    ['maintenance', 'Manutenção', orders.data?.length],
    ['stock', 'Estoque', alerts],
    ['assets', 'Patrimônio', assets.data?.filter((a) => assetState(a, today).overdue.length > 0).length],
  ];

  return (
    <Tabs value={tab} onValueChange={setTab} className="space-y-4">
      <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-grid sm:w-auto sm:grid-cols-4">
        {tabs.map(([key, label, count]) => (
          <TabsTrigger key={key} value={key} className="min-h-10 px-2 sm:px-4">
            {label}{count > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{count}</span>}
          </TabsTrigger>
        ))}
      </TabsList>

      {closed.length > 0 && (
        <p role="status" className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <strong>Interditado hoje:</strong> {closed.map((o) => `${o.area} (${o.title})`).join(', ')}
        </p>
      )}

      <TabsContent value="routine">
        <QueryState queries={[routines, runs]} what="as rotinas">
          {() => <RoutinePanel clubId={clubId} routines={routines.data} runs={runs.data} today={today} />}
        </QueryState>
      </TabsContent>
      <TabsContent value="maintenance">
        <QueryState queries={[orders]} what="a manutenção">
          {() => <MaintenancePanel clubId={clubId} orders={orders.data} today={today} />}
        </QueryState>
      </TabsContent>
      <TabsContent value="stock">
        <QueryState queries={[stock]} what="o estoque">
          {() => <StockPanel clubId={clubId} items={stock.data} today={today} isAdmin={isAdmin} />}
        </QueryState>
      </TabsContent>
      <TabsContent value="assets">
        <QueryState queries={[assets]} what="o patrimônio">
          {() => <AssetsPanel clubId={clubId} assets={assets.data} today={today} isAdmin={isAdmin} />}
        </QueryState>
      </TabsContent>
    </Tabs>
  );
}
