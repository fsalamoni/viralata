/** O que a administração faz com uma conta: ver o histórico, suspender, liberar e escolher administradores. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, MoreVertical } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { parseTimestamp } from '@/core/utils/timestamp';
import { run } from '@/modules/shelter/components/operations/shared';
import { personName } from '../domain/adminMap';
import { useAdminUserAction } from '../hooks/useAdmin';
import { isPlatformOwnerEmail } from '../services/adminUsersService';

const DURATIONS = [['', 'Sem prazo'], ['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']];

export const isAdmin = (u) => u.role === 'platform_admin';
export const isSuspended = (u) => Boolean(u.banned) && (!u.banned_until || new Date(u.banned_until) > new Date());
const day = (value) => parseTimestamp(value)?.toLocaleDateString('pt-BR');

export function UserBadges({ user: u }) {
  return (
    <>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        {isAdmin(u) && <Badge variant="secondary">Administrador</Badge>}
        {isSuspended(u) && <Badge variant="destructive">{u.banned_until ? `Suspenso até ${day(u.banned_until)}` : 'Suspenso'}</Badge>}
        {day(u.created_at) && <span>Desde {day(u.created_at)}</span>}
      </div>
      {isSuspended(u) && u.banned_reason && <p className="mt-1 text-xs text-muted-foreground">Motivo: {u.banned_reason}</p>}
    </>
  );
}

/** @param {{ user: object, recordTo?: string, labelled?: boolean }} props `recordTo`: com ele, o menu leva à ficha. `labelled`: botão escrito, fora de uma lista. */
export default function UserActions({ user: target, recordTo, labelled }) {
  const { user } = useAuth();
  const action = useAdminUserAction();
  const [suspending, setSuspending] = useState(false);
  const [history, setHistory] = useState(false);
  const self = target.id === user?.uid;
  const name = personName(target);

  async function ask(type) {
    const text = {
      release: ['Liberar a conta?', `${name} volta a entrar na hora.`, 'Liberar', 'Conta liberada.'],
      promote: ['Tornar administrador?', `${name} passa a ver e a mudar tudo na plataforma.`, 'Tornar administrador', `${name} agora administra a plataforma.`],
      demote: ['Tirar da administração?', `${name} volta a ter uma conta comum.`, 'Tirar', `${name} deixou a administração.`],
    }[type];
    if (await confirmDialog({ title: text[0], description: text[1], confirmLabel: text[2], destructive: type === 'demote' })) {
      await run(action, { type, uid: target.id, email: target.email }, text[3]);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {labelled
            ? <Button variant="outline" className="self-start sm:self-auto">Ações da conta <ChevronDown className="ml-1.5 h-4 w-4" aria-hidden="true" /></Button>
            : <Button variant="ghost" size="icon" aria-label={`Ações para ${name}`}><MoreVertical className="h-5 w-5" /></Button>}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {recordTo && <DropdownMenuItem asChild><Link to={recordTo}>Abrir ficha</Link></DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => setHistory(true)}>Ver histórico</DropdownMenuItem>
          {!self && isSuspended(target) && <DropdownMenuItem onSelect={() => ask('release')}>Liberar conta</DropdownMenuItem>}
          {isPlatformOwnerEmail(user?.email) && !self && !isSuspended(target) && (
            <DropdownMenuItem onSelect={() => ask(isAdmin(target) ? 'demote' : 'promote')}>
              {isAdmin(target) ? 'Tirar da administração' : 'Tornar administrador'}
            </DropdownMenuItem>
          )}
          {!self && !isAdmin(target) && !isSuspended(target) && (
            <DropdownMenuItem className="text-destructive" onSelect={() => setSuspending(true)}>Suspender conta</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {suspending && (
        <SuspendDialog
          name={name} saving={action.isPending} onClose={() => setSuspending(false)}
          onConfirm={async (reason, until) => {
            if (await run(action, { type: 'suspend', uid: target.id, email: target.email, reason, until }, 'Conta suspensa.')) setSuspending(false);
          }}
        />
      )}
      {history && (
        <Dialog open onOpenChange={(open) => { if (!open) setHistory(false); }}>
          <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Histórico de {name}</DialogTitle>
              <DialogDescription>O que aconteceu com esta conta, do mais recente ao mais antigo.</DialogDescription>
            </DialogHeader>
            <AuditLogTable userId={target.id} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function SuspendDialog({ name, saving, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('');
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Suspender {name}?</DialogTitle>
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
