/**
 * Conversas (`/chat`): pessoas, grupos e abrigos numa lista só. No computador,
 * a lista fica ao lado da conversa; no celular, uma coisa de cada vez.
 *
 * O endereço diz o que está aberto: `?c=ID` (ou `/chat/ID`) uma conversa,
 * `?abrigo=ID` a conversa com um abrigo e `?pet=ID` a conversa com quem cuida
 * daquele pet.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { MessageCircle, MessagesSquare, Plus } from 'lucide-react';
import Seo from '@/components/Seo';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import { useConversations, useChatActions } from '@/modules/chat/hooks/useChat';
import { CONVERSATION_TYPE } from '@/modules/chat/domain/constants';
import { conversationTitle, lastMessagePreview } from '@/modules/chat/domain/conversations';
import ConversationList from '@/modules/chat/components/ConversationList';
import { ConversationPane } from '@/modules/chat/components/ConversationView';
import ChatWindow from '@/modules/chat/components/ChatWindow';
import ShelterWindow from '@/modules/chat/components/ShelterWindow';
import NewChatDialog from '@/modules/chat/components/NewChatDialog';
import { petDisplayName } from '@/modules/pets/domain/petSummary';
import { usePet } from '@/modules/pets/hooks/usePets';
import { filterByText } from '@/modules/shelter/domain/search';

const SEARCH_FROM = 6;

export default function ChatPage() {
  const { conversationId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { conversations, isLoading, isError, refetch } = useConversations();
  const actions = useChatActions();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');

  const go = (query = '', options) => navigate(`/chat${query}`, options);

  // Pet de abrigo abre a conversa com a equipe; pet de uma pessoa, a conversa direta com ela.
  const petId = params.get('pet');
  const pet = usePet(petId);
  const petClubId = pet.data?.owner_type === 'organization' ? pet.data.owner_id : null;
  const clubId = params.get('abrigo') || petClubId;
  const selectedId = params.get('c') || conversationId || null;

  useEffect(() => {
    if (pet.isError) {
      toast.error('Não foi possível abrir a conversa. Tente de novo.');
      go('', { replace: true });
      return;
    }
    if (!pet.data || petClubId || !user?.uid) return;
    if (pet.data.owner_id === user.uid) {
      toast.info('Este pet é seu. Quem se interessar por ele aparece aqui.');
      go('', { replace: true });
      return;
    }
    actions.startAboutPet(pet.data)
      .then((id) => go(`?c=${id}`, { replace: true }))
      .catch(() => {
        toast.error('Não foi possível abrir a conversa. Tente de novo.');
        go('', { replace: true });
      });
    // O gatilho é o pet do endereço; `actions` e `go` mudam a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet.data, petClubId, pet.isError, user?.uid]);

  const shown = useMemo(
    () => filterByText(conversations, search, (c) => `${conversationTitle(c, user?.uid)} ${lastMessagePreview(c)}`),
    [conversations, search, user?.uid],
  );
  const current = conversations.find((c) => (clubId ? c.club_id === clubId : c.id === selectedId));
  const isOpen = Boolean(clubId || selectedId || petId);

  const open = (c) => go(c.type === CONVERSATION_TYPE.SHELTER ? `?abrigo=${c.club_id}` : `?c=${c.id}`, { replace: isOpen });
  const close = () => go('', { replace: true });

  const create = async (people, title) => {
    setBusy(true);
    try {
      const id = people.length > 1 ? await actions.createGroup(people, title) : await actions.startDirect(people[0]);
      setCreating(false);
      go(`?c=${id}`, { replace: isOpen });
    } catch {
      toast.error('Não foi possível abrir a conversa. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const newButton = <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Nova conversa</Button>;

  let pane;
  if (clubId) {
    pane = (
      <ShelterWindow
        clubId={clubId}
        conversation={current}
        currentUserId={user?.uid}
        initialText={petClubId ? `Olá! Quero saber mais sobre ${petDisplayName(pet.data)}.` : ''}
        onClose={close}
      />
    );
  } else if (current) {
    pane = <ChatWindow conversation={current} currentUserId={user?.uid} onClose={close} onOpenConversation={(id) => go(`?c=${id}`, { replace: true })} />;
  } else if (petId || (selectedId && isLoading)) {
    pane = <div className="space-y-3 p-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40" /></div>;
  } else if (selectedId) {
    pane = (
      <EmptyState
        icon={MessagesSquare}
        title="Esta conversa não está na sua lista"
        description="Ela pode ter sido apagada, ou você saiu do grupo."
        action={<Button variant="outline" onClick={close}>Ver minhas conversas</Button>}
      />
    );
  } else {
    pane = <EmptyState icon={MessagesSquare} title="Escolha uma conversa" className="m-auto" />;
  }

  return (
    <div className="mx-auto max-w-6xl lg:px-6 lg:py-6" data-testid="chat-page">
      <Seo title="Conversas" />
      <div className="lg:grid lg:h-[calc(100dvh-4rem-3rem-max(5rem,var(--legal-footer-height,0px)))] lg:grid-cols-[22rem,1fr] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-card">
        <section className={cn('flex min-h-0 flex-col px-4 py-6 lg:border-r lg:border-border lg:p-4', isOpen && 'hidden lg:flex')} aria-label="Suas conversas">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-2xl font-extrabold text-foreground">Conversas</h1>
            {conversations.length > 0 && newButton}
          </div>
          {conversations.length >= SEARCH_FROM && (
            <Input type="search" className="mb-3" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nas conversas" aria-label="Buscar nas conversas" />
          )}
          <div className="-mx-2 min-h-0 flex-1 overflow-y-auto">
            {isError ? (
              <ErrorState title="Não foi possível carregar suas conversas" onRetry={refetch} />
            ) : isLoading ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
            ) : conversations.length === 0 ? (
              <EmptyState
                icon={MessageCircle}
                title="Nenhuma conversa ainda"
                description="Fale com quem cuida de um pet, com um abrigo ou com outras pessoas."
                action={newButton}
              />
            ) : shown.length === 0 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">Nenhuma conversa encontrada.</p>
            ) : (
              <ConversationList conversations={shown} selectedId={current?.id} currentUserId={user?.uid} onSelect={open} />
            )}
          </div>
        </section>

        <ConversationPane open={isOpen}>{pane}</ConversationPane>
      </div>

      {creating && <NewChatDialog busy={busy} onClose={() => setCreating(false)} onConfirm={create} />}
    </div>
  );
}
