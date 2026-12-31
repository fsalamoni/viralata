import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Check, Users, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { UserAvatar } from '@/components/ui/user-avatar';
import { ErrorState } from '@/components/ErrorState';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useChatUserDirectory } from '@/modules/chat/hooks/useChat';
import { CHAT_LIMITS } from '@/modules/chat/domain/constants';
import { toMember } from '@/modules/chat/domain/conversations';
import { filterByText } from '@/modules/shelter/domain/search';
import { cn } from '@/core/lib/utils';

const SHOWN = 30;

/**
 * Escolher com quem conversar. Um toque na pessoa já abre a conversa; "Criar
 * um grupo" deixa marcar várias.
 *
 * @param {object} props
 * @param {(people, title) => Promise} props.onConfirm
 * @param {string[]} [props.excludeIds] quem já está na conversa
 * @param {boolean} [props.groupOnly] chamar mais gente a partir de uma conversa
 */
export default function NewChatDialog({ onClose, onConfirm, excludeIds = [], groupOnly = false, busy = false }) {
  const { user } = useAuth();
  const { data: people = [], isLoading, isError, refetch } = useChatUserDirectory();
  const [search, setSearch] = useState('');
  const [grouping, setGrouping] = useState(groupOnly);
  const [selected, setSelected] = useState([]);
  const [title, setTitle] = useState('');

  const found = useMemo(() => {
    const others = people
      .filter((p) => p.id && p.id !== user?.uid && !excludeIds.includes(p.id))
      .map((p) => ({ ...toMember(p), place: [p.city, p.state].filter(Boolean).join(', ') }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    return filterByText(others, search, (p) => `${p.name} ${p.place}`);
  }, [people, search, excludeIds, user?.uid]);

  const isSelected = (uid) => selected.some((p) => p.uid === uid);
  const toggle = ({ uid, name, photo_url }) => setSelected((prev) => (
    prev.some((p) => p.uid === uid) ? prev.filter((p) => p.uid !== uid) : [...prev, { uid, name, photo_url }]
  ));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{grouping ? 'Novo grupo' : 'Nova conversa'}</DialogTitle>
          <DialogDescription>
            {groupOnly
              ? 'Quem já está nesta conversa entra no grupo novo. Escolha quem mais chamar.'
              : grouping ? 'Marque as pessoas do grupo.' : 'Com quem você quer falar?'}
          </DialogDescription>
        </DialogHeader>

        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome ou cidade" aria-label="Buscar pessoa" />

        {selected.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {selected.map((p) => (
              <li key={p.uid}>
                <button type="button" onClick={() => toggle(p)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-sm font-medium text-primary hover:bg-primary/20" aria-label={`Tirar ${p.name}`}>
                  {p.name} <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="h-64 overflow-y-auto rounded-xl border border-border p-1">
          {isError ? (
            <ErrorState title="Não foi possível carregar as pessoas" onRetry={refetch} />
          ) : isLoading ? (
            <div className="space-y-2 p-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
          ) : found.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">Ninguém encontrado.</p>
          ) : (
            <>
              {found.slice(0, SHOWN).map((person) => (
                <button
                  key={person.uid}
                  type="button"
                  disabled={busy}
                  aria-pressed={grouping ? isSelected(person.uid) : undefined}
                  onClick={() => (grouping ? toggle(person) : onConfirm([person]))}
                  className={cn('flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-secondary/60', isSelected(person.uid) && 'bg-primary/10')}
                >
                  <UserAvatar name={person.name} photoUrl={person.photo_url} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{person.name}</span>
                    {person.place && <span className="block truncate text-xs text-muted-foreground">{person.place}</span>}
                  </span>
                  {isSelected(person.uid) && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
                </button>
              ))}
              {found.length > SHOWN && <p className="p-3 text-center text-xs text-muted-foreground">Digite o nome para achar mais gente.</p>}
            </>
          )}
        </div>

        {grouping ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="group-title">Nome do grupo (opcional)</Label>
              <Input id="group-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={CHAT_LIMITS.GROUP_TITLE_MAX} placeholder="Voluntários do mutirão" />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={groupOnly ? onClose : () => { setGrouping(false); setSelected([]); }} disabled={busy}>
                {groupOnly ? 'Cancelar' : 'Voltar'}
              </Button>
              <Button onClick={() => onConfirm(selected, title)} disabled={busy || selected.length === 0}>
                {busy ? 'Criando…' : 'Criar grupo'}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setGrouping(true)}><Users className="h-4 w-4" /> Criar um grupo</Button>
            <Button asChild variant="outline" size="sm"><Link to="/organizacoes"><Building2 className="h-4 w-4" /> Falar com um abrigo</Link></Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
