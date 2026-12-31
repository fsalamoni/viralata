/** Lista do que aconteceu na plataforma (ou com uma pessoa, quando recebe `userId`). */
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Download, Search } from 'lucide-react';
import {
  AUDIT_ACTION_LABELS, AUDIT_PAGE_SIZE, formatAuditDate, listAuditLogs, listUserAuditLogs,
} from '@/core/services/auditService';
import { parseTimestamp } from '@/core/utils/timestamp';
import { plural } from '@/core/utils/plural';
import { Button } from '@/components/ui/button';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

const MODULE_LABELS = Object.freeze({
  all: 'Tudo',
  shelter: 'Pets e adoções',
  community: 'Abrigos e comunidades',
  admin: 'Administração',
  core: 'Contas e termos',
});

export function classifyAuditModule(action = '') {
  if (/^(volunteer|adoption|pet|foster|exhibition|shelter|medication|interest)_/.test(action)) return 'shelter';
  if (/^(community|club)_/.test(action)) return 'community';
  if (/^(platform|admin|partner)_/.test(action) || /^user_(banned|unbanned)$/.test(action)) return 'admin';
  return 'core';
}

const labelOf = (log) => AUDIT_ACTION_LABELS[log.action] || log.action_label || log.action || '';
const actorOf = (log) => log.actor_name || log.actor_email || 'Sistema';
/** Só quando a ação foi sobre outra pessoa: `user_*` repete o autor nos demais casos. */
const targetOf = (log) => (log.details?.target_email
  || (log.user_id && log.user_id !== log.actor_id && (log.user_name || log.user_email)) || '');

function detailsOf({ details }) {
  if (!details || typeof details === 'string') return details || '';
  return Object.entries(details)
    .map(([key, value]) => `${key}: ${value && typeof value === 'object' ? JSON.stringify(value) : value ?? '—'}`)
    .join(' · ');
}

function exportCsv(rows) {
  const cell = (value) => {
    const text = String(value ?? '');
    // Apóstrofo na frente: o Excel executaria como fórmula.
    return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
  };
  const lines = rows.map((log) => [
    formatAuditDate(log.created_at, log.created_at_ms), labelOf(log), MODULE_LABELS[classifyAuditModule(log.action)],
    actorOf(log), targetOf(log), detailsOf(log),
  ]);
  const text = [['data', 'ação', 'área', 'quem fez', 'sobre quem', 'detalhes'], ...lines].map((line) => line.map(cell).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: 'historico-de-acoes.csv' }).click();
  URL.revokeObjectURL(url);
}

export function AuditLogTable({ userId }) {
  return userId ? <UserHistory userId={userId} /> : <PlatformHistory />;
}

function UserHistory({ userId }) {
  const { data: logs = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['audit-logs', 'user', userId], queryFn: () => listUserAuditLogs(userId),
  });
  return <LogList logs={logs} isLoading={isLoading} isError={isError} refetch={refetch} />;
}

function PlatformHistory() {
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const startMs = parseTimestamp(from)?.getTime();
  const endMs = parseTimestamp(to)?.setHours(23, 59, 59, 999);
  const query = useInfiniteQuery({
    queryKey: ['audit-logs', startMs || null, endMs || null],
    queryFn: ({ pageParam }) => listAuditLogs({ startMs, endMs, before: pageParam }),
    initialPageParam: null,
    getNextPageParam: (page) => (page.length === AUDIT_PAGE_SIZE ? page.at(-1).created_at_ms : undefined),
  });
  const loaded = query.data?.pages.flat() || [];
  const term = search.trim().toLowerCase();
  const logs = loaded.filter((log) => (module === 'all' || classifyAuditModule(log.action) === module)
    && (!term || [labelOf(log), actorOf(log), log.actor_email, targetOf(log), log.user_email, detailsOf(log)].join(' ').toLowerCase().includes(term)));

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pessoa ou ação" aria-label="Buscar no histórico" className="pl-9" />
        </div>
        <FilterChipsRow
          field="module" value={module} onChange={setModule} ariaLabel="Área"
          options={Object.entries(MODULE_LABELS).map(([value, label]) => ({ value, label }))}
        />
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="space-y-1"><Label htmlFor="audit-from">De</Label><Input id="audit-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="audit-to">Até</Label><Input id="audit-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
      </div>
      {logs.length > 0 && (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{plural(logs.length, 'registro')}{query.hasNextPage && ' entre os mais recentes'}</span>
          <Button variant="ghost" size="sm" onClick={() => exportCsv(logs)}><Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> Baixar planilha</Button>
        </div>
      )}
      <LogList logs={logs} isLoading={query.isLoading} isError={query.isError} refetch={query.refetch} />
      {query.hasNextPage && (
        <Button variant="outline" className="w-full" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          {query.isFetchingNextPage ? 'Carregando…' : 'Carregar mais antigos'}
        </Button>
      )}
    </div>
  );
}

function LogList({ logs, isLoading, isError, refetch }) {
  if (isLoading) return <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>;
  if (isError) return <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>;
  if (!logs.length) return <p className="py-8 text-center text-sm text-muted-foreground">Nada encontrado.</p>;
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {logs.map((log) => {
        const details = detailsOf(log);
        return (
          <li key={log.id} className="space-y-1 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="text-sm font-semibold text-foreground">{labelOf(log)}</p>
              <p className="text-xs text-muted-foreground">{formatAuditDate(log.created_at, log.created_at_ms)}</p>
            </div>
            <p className="text-xs text-muted-foreground">Por {actorOf(log)}{targetOf(log) && ` · sobre ${targetOf(log)}`}</p>
            {details && (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer py-1">Detalhes técnicos</summary>
                <p className="break-words">{details}</p>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
