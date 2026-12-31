/**
 * Conversas da pessoa com abrigos, dentro da página de conversas. A equipe do
 * abrigo responde pelo painel (Engajamento, Conversas).
 */
import React from 'react';
import { Building2, ChevronRight } from 'lucide-react';
import { parseTimestamp } from '@/core/utils/timestamp';
import ClubPublicChatDialog from '@/modules/organizations/components/ClubPublicChatDialog';
import { useMyClubChatThreads } from '@/modules/organizations/hooks/useClubChat';
import { useClub } from '@/modules/organizations/hooks/useClubs';

export default function ShelterConversations({ clubId, initialText, onOpen, onClose }) {
  const { data: threads = [] } = useMyClubChatThreads();
  const { data: club } = useClub(clubId);
  const withMessages = threads.filter((t) => t.last_message);

  return (
    <>
      {withMessages.length > 0 && (
        <section aria-labelledby="shelter-conversations">
          <h2 id="shelter-conversations" className="mb-2 text-sm font-bold text-foreground">Conversas com abrigos</h2>
          <ul className="grid gap-2 lg:grid-cols-2">
            {withMessages.map((t) => (
              <li key={t.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onOpen(t.club_id)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">{t.club_name || 'Abrigo'}</span>
                    <span className="block truncate text-sm text-muted-foreground">{t.last_message}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {parseTimestamp(t.last_message_at_ms)?.toLocaleDateString('pt-BR')}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {club && (
        <ClubPublicChatDialog
          club={club}
          initialText={initialText}
          open
          onOpenChange={(open) => !open && onClose()}
        />
      )}
    </>
  );
}
