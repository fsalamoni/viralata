/** Admin › Usuários: contas, suspensões e quem administra a plataforma. */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { UserAvatar } from '@/components/ui/user-avatar';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import AdminPage from '../components/AdminPage';
import UserActions, { UserBadges, isAdmin, isSuspended } from '../components/UserActions';
import { personName as nameOf } from '../domain/adminMap';
import { useAdminUsers } from '../hooks/useAdmin';

const PAGE_SIZE = 30;

export default function AdminUsers() {
  const { user } = useAuth();
  const { data: users = [], isLoading, isError, refetch } = useAdminUsers();
  const hub = useFeatureFlag(FEATURE_FLAG.ADMIN_HUB_V1);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const lists = useMemo(() => ({
    all: users, admins: users.filter(isAdmin), suspended: users.filter(isSuspended),
  }), [users]);
  const term = search.trim().toLowerCase();
  const found = lists[filter].filter((u) => !term || `${nameOf(u)} ${u.email || ''}`.toLowerCase().includes(term));

  return (
    <AdminPage title={hub ? 'Pessoas' : 'Usuários'} description="Encontre uma conta, suspenda quem descumpre as regras e escolha quem ajuda a administrar.">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome ou e-mail" aria-label="Buscar usuário" className="pl-9" />
        </div>
        <FilterChipsRow
          field="users" value={filter} ariaLabel="Mostrar"
          onChange={(value) => { setFilter(value); setLimit(PAGE_SIZE); }}
          options={[
            { value: 'all', label: `Todos (${lists.all.length})` },
            { value: 'admins', label: `Administradores (${lists.admins.length})` },
            { value: 'suspended', label: `Suspensos (${lists.suspended.length})` },
          ]}
        />
      </div>

      {isLoading && <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>}
      {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {!isLoading && !isError && found.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {filter === 'suspended' && !term ? 'Nenhuma conta suspensa.' : 'Ninguém encontrado.'}
        </p>
      )}

      <ul className="space-y-2">
        {found.slice(0, limit).map((u) => {
          const recordTo = hub ? `/admin/usuarios/${u.id}` : undefined;
          const label = `${nameOf(u)}${u.id === user?.uid ? ' (você)' : ''}`;
          return (
            <li key={u.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
              <UserAvatar name={nameOf(u)} photoUrl={u.photo_url} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {hub ? <Link to={recordTo} className="underline-offset-4 hover:underline">{label}</Link> : label}
                </p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                <UserBadges user={u} />
              </div>
              <UserActions user={u} recordTo={recordTo} />
            </li>
          );
        })}
      </ul>
      {found.length > limit && (
        <Button variant="outline" className="w-full" onClick={() => setLimit(limit + PAGE_SIZE)}>Mostrar mais ({found.length - limit})</Button>
      )}
    </AdminPage>
  );
}
