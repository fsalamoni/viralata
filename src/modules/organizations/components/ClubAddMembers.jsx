/**
 * Chamar para a equipe quem já usa a Viralata: buscar pelo nome e convidar em
 * um toque. A pessoa recebe um aviso e decide.
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useChatUserDirectory } from '@/modules/chat/hooks/useChat';
import {
  useCancelClubInvite, useClubInvites, useClubMembers, useInviteMemberToClub,
} from '@/modules/organizations/hooks/useClubs';
import { normalizeText } from '@/modules/shelter/domain/search';

const MIN_SEARCH = 2;
const MAX_RESULTS = 8;

export function ClubAddMembers({ club }) {
  const [search, setSearch] = useState('');
  const term = normalizeText(search).trim();
  const searching = term.length >= MIN_SEARCH;
  const { data: people = [], isLoading, isError } = useChatUserDirectory({ enabled: searching });
  const { data: members = [] } = useClubMembers(club.id);
  const { data: invites = [] } = useClubInvites(club.id);
  const invite = useInviteMemberToClub(club);
  const cancelInvite = useCancelClubInvite(club.id);

  const taken = new Set([...members, ...invites].map((m) => m.user_id));
  const found = searching
    ? people.filter((p) => p.platform_name && !taken.has(p.id) && normalizeText(`${p.platform_name} ${p.city || ''}`).includes(term))
    : [];

  const run = async (promise, success) => {
    try {
      await promise;
      toast.success(success);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível concluir. Tente de novo.');
    }
  };

  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title">Chamar quem já usa a Viralata</h3>
        <p className="arena-section-card-description">A pessoa recebe um aviso e decide se aceita.</p>
      </div>
      <div className="arena-section-card-body space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" aria-label="Buscar pessoa" placeholder="Buscar pelo nome ou cidade" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {searching && (
          <div aria-live="polite">
            {isLoading && <p className="text-sm text-muted-foreground">Buscando…</p>}
            {isError && <p className="text-sm text-destructive">Não foi possível buscar. Tente de novo.</p>}
            {!isLoading && !isError && found.length === 0 && (
              <p className="text-sm text-muted-foreground">Ninguém encontrado. Se a pessoa ainda não tem conta, envie o link de convite.</p>
            )}
            <ul className="divide-y divide-border">
              {found.slice(0, MAX_RESULTS).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <UserAvatar name={p.platform_name} photoUrl={p.photo_url} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{p.platform_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{[p.city, p.state].filter(Boolean).join(', ')}</span>
                  </span>
                  <Button
                    size="sm"
                    disabled={invite.isPending}
                    onClick={() => run(invite.mutateAsync({ user_id: p.id, user_name: p.platform_name, photo_url: p.photo_url || '' }), `Convite enviado para ${p.platform_name}.`)}
                  >
                    Convidar
                  </Button>
                </li>
              ))}
            </ul>
            {found.length > MAX_RESULTS && <p className="pt-2 text-xs text-muted-foreground">Há mais resultados. Escreva mais um pedaço do nome.</p>}
          </div>
        )}

        {invites.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-foreground">Convites sem resposta ({invites.length})</h4>
            <ul className="divide-y divide-border">
              {invites.map((inv) => (
                <li key={inv.id} className="flex items-center gap-3 py-2">
                  <UserAvatar name={inv.user_name} photoUrl={inv.photo_url} />
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{inv.user_name}</span>
                  <Button size="sm" variant="ghost" disabled={cancelInvite.isPending} onClick={() => run(cancelInvite.mutateAsync(inv), 'Convite cancelado.')}>
                    Cancelar
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
