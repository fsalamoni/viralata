/** Admin › Usuários: contas, suspensões e quem administra a plataforma. */
import { useMemo, useState } from 'react';
import { MoreVertical, Search } from 'lucide-react';
import { toast } from 'sonner';
import { AuditLogTable } from '@/components/AuditLogTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { parseTimestamp } from '@/core/utils/timestamp';
import { useAdminUserAction, useAdminUsers } from '../hooks/useAdmin';
import { isPlatformOwnerEmail } from '../services/adminUsersService';
import AdminPage from '../components/AdminPage';

const PAGE_SIZE = 30;
const DURATIONS = [['', 'Sem prazo'], ['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']];

const nameOf = (u) => u?.full_name || u?.platform_name || u?.email || 'Sem nome';
const isAdmin = (u) => u.role === 'platform_admin';
const isSuspended = (u) => Boolean(u.banned) && (!u.banned_until || new Date(u.banned_until) > new Date());
const day = (value) => parseTimestamp(value)?.toLocaleDateString('pt-BR');

export default function AdminUsers() {
  const { user } = useAuth();
  const { data: users = [], isLoading, isError, refetch } = useAdminUsers();
  const action = useAdminUserAction();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [suspending, setSuspending] = useState(null);
  const [history, setHistory] = useState(null);
  const isOwner = isPlatformOwnerEmail(user?.email);

  const lists = useMemo(() => ({
    all: users, admins: users.filter(isAdmin), suspended: users.filter(isSuspended),
  }), [users]);
  const term = search.trim().toLowerCase();
  const found = lists[filter].filter((u) => !term || `${nameOf(u)} ${u.email || ''}`.toLowerCase().includes(term));

  async function run(payload, message) {
    try {
      await action.mutateAsync(payload);
      toast.success(message);
      return true;
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
      return false;
    }
  }

  async function ask(target, type) {
    const name = nameOf(target);
    const text = {
      release: ['Liberar a conta?', `${name} volta a entrar na hora.`, 'Liberar', 'Conta liberada.'],
      promote: ['Tornar administrador?', `${name} passa a ver e a mudar tudo na plataforma.`, 'Tornar administrador', `${name} agora administra a plataforma.`],
      demote: ['Tirar da administração?', `${name} volta a ter uma conta comum.`, 'Tirar', `${name} deixou a administração.`],
    }[type];
    if (await confirmDialog({ title: text[0], description: text[1], confirmLabel: text[2], destructive: type === 'demote' })) {
      await run({ type, uid: target.id, email: target.email }, text[3]);
    }
  }

  return (
    <AdminPage title="Usuários" description="Encontre uma conta, suspenda quem descumpre as regras e escolha quem ajuda a administrar.">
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
          const self = u.id === user?.uid;
          return (
            <li key={u.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
              <UserAvatar name={nameOf(u)} photoUrl={u.photo_url} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{nameOf(u)}{self && ' (você)'}</p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  {isAdmin(u) && <Badge variant="secondary">Administrador</Badge>}
                  {isSuspended(u) && <Badge variant="destructive">{u.banned_until ? `Suspenso até ${day(u.banned_until)}` : 'Suspenso'}</Badge>}
                  {day(u.created_at) && <span>Desde {day(u.created_at)}</span>}
                </div>
                {isSuspended(u) && u.banned_reason && <p className="mt-1 text-xs text-muted-foreground">Motivo: {u.banned_reason}</p>}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Ações para ${nameOf(u)}`}><MoreVertical className="h-5 w-5" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setHistory(u)}>Ver histórico</DropdownMenuItem>
                  {!self && isSuspended(u) && <DropdownMenuItem onSelect={() => ask(u, 'release')}>Liberar conta</DropdownMenuItem>}
                  {isOwner && !self && !isSuspended(u) && (
                    <DropdownMenuItem onSelect={() => ask(u, isAdmin(u) ? 'demote' : 'promote')}>
                      {isAdmin(u) ? 'Tirar da administração' : 'Tornar administrador'}
                    </DropdownMenuItem>
                  )}
                  {!self && !isAdmin(u) && !isSuspended(u) && (
                    <DropdownMenuItem className="text-destructive" onSelect={() => setSuspending(u)}>Suspender conta</DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          );
        })}
      </ul>
      {found.length > limit && (
        <Button variant="outline" className="w-full" onClick={() => setLimit(limit + PAGE_SIZE)}>Mostrar mais ({found.length - limit})</Button>
      )}

      {suspending && (
        <SuspendDialog
          target={suspending} saving={action.isPending} onClose={() => setSuspending(null)}
          onConfirm={async (reason, until) => {
            if (await run({ type: 'suspend', uid: suspending.id, email: suspending.email, reason, until }, 'Conta suspensa.')) setSuspending(null);
          }}
        />
      )}
      <Dialog open={Boolean(history)} onOpenChange={(open) => { if (!open) setHistory(null); }}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Histórico de {nameOf(history)}</DialogTitle>
            <DialogDescription>O que aconteceu com esta conta, do mais recente ao mais antigo.</DialogDescription>
          </DialogHeader>
          {history && <AuditLogTable userId={history.id} />}
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

function SuspendDialog({ target, saving, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('');
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Suspender {nameOf(target)}?</DialogTitle>
          <DialogDescription>A pessoa perde o acesso na hora e lê o motivo ao tentar entrar.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm(reason.trim(), days ? new Date(Date.now() + Number(days) * 86_400_000).toISOString() : null);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="suspend-reason">Motivo, que a pessoa vai ler</Label>
            <Textarea id="suspend-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required />
          </div>
          <div className="space-y-1.5">
            <Label id="suspend-days">Por quanto tempo</Label>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="suspend-days">
              {DURATIONS.map(([value, label]) => (
                <Button key={value} type="button" size="sm" variant={days === value ? 'default' : 'outline'} aria-pressed={days === value} onClick={() => setDays(value)}>{label}</Button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" variant="destructive" disabled={saving}>{saving ? 'Salvando…' : 'Suspender conta'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
