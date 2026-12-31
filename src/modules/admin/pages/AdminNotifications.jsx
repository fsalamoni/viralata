/** Admin › Avisos: escreve para um grupo e confere o que saiu no sino das pessoas. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { usePlatformSettings } from '@/core/lib/FeatureFlagsContext';
import { formatAuditDate } from '@/core/services/auditService';
import { resolveNotificationTarget } from '@/core/services/notificationService';
import BroadcastComposer from '../components/BroadcastComposer';
import { useAdminNotifications, useAdminUsers } from '../hooks/useAdmin';
import AdminPage from '../components/AdminPage';

const PAGE_SIZE = 30;

export default function AdminNotifications() {
  const { settings } = usePlatformSettings();
  const { data: notices = [], isLoading, isError, refetch } = useAdminNotifications(settings.operational_limits.admin_notifications_limit);
  const { data: users = [] } = useAdminUsers();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const names = new Map(users.map((u) => [u.id, u.full_name || u.platform_name || u.email]));
  const nameOf = (id) => names.get(id) || 'conta excluída';
  const term = search.trim().toLowerCase();
  const found = notices
    .filter((n) => filter === 'all' || Boolean(n.read) === (filter === 'read'))
    .filter((n) => !term || [n.title, n.message, n.actor_name, nameOf(n.user_id)].join(' ').toLowerCase().includes(term));

  return (
    <AdminPage title="Avisos" description="A mensagem chega no sino do app. Não envia e-mail.">
      <BroadcastComposer />

      <section className="space-y-3" aria-labelledby="recent-notices">
        <h2 id="recent-notices" className="font-bold text-foreground">Avisos recentes</h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pessoa ou assunto" aria-label="Buscar aviso" className="pl-9" />
        </div>
        <FilterChipsRow
          field="notices" value={filter} ariaLabel="Mostrar" onChange={(value) => { setFilter(value); setLimit(PAGE_SIZE); }}
          options={[{ value: 'all', label: 'Todos' }, { value: 'unread', label: 'Não lidos' }, { value: 'read', label: 'Lidos' }]}
        />
        {isLoading && <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>}
        {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
        {!isLoading && !isError && found.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum aviso encontrado.</p>}
        {found.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {found.slice(0, limit).map((n) => {
              const target = resolveNotificationTarget(n);
              return (
                <li key={n.id} className="space-y-0.5 p-3">
                  <p className="text-sm font-semibold text-foreground">{n.title || 'Sem título'}</p>
                  {n.message && <p className="break-words text-sm text-muted-foreground">{n.message}</p>}
                  <p className="text-xs text-muted-foreground">
                    Para {nameOf(n.user_id)} · {formatAuditDate(n.created_at, n.created_at_ms)} · {n.read ? 'lido' : 'não lido'}
                    {target && <> · <Link to={target} className="text-primary underline">Abrir</Link></>}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        {found.length > limit && <Button variant="outline" className="w-full" onClick={() => setLimit(limit + PAGE_SIZE)}>Mostrar mais ({found.length - limit})</Button>}
      </section>
    </AdminPage>
  );
}
