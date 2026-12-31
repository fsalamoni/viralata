import React, { useState } from 'react';
import { toast } from 'sonner';
import { LogOut, MoreVertical, Pencil, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { CONVERSATION_TYPE, CHAT_LIMITS } from '@/modules/chat/domain/constants';
import { conversationTitle, participantNames } from '@/modules/chat/domain/conversations';
import { useMessages, useChatActions, useMarkRead } from '@/modules/chat/hooks/useChat';
import { deleteMessage, editMessage, markConversationRead } from '@/modules/chat/services/chatService';
import { ConversationAvatar } from './ConversationList';
import ConversationView from './ConversationView';
import NewChatDialog from './NewChatDialog';

/** Conversa com uma pessoa ou com um grupo. */
export default function ChatWindow({ conversation, currentUserId, onClose, onOpenConversation }) {
  const messages = useMessages(conversation.id);
  const actions = useChatActions();
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState(null);
  const [busy, setBusy] = useState(false);
  useMarkRead(conversation, `/chat?c=${conversation.id}`, markConversationRead);

  const isGroup = conversation.type === CONVERSATION_TYPE.GROUP;

  const run = async (action, success, failure) => {
    setBusy(true);
    try {
      const result = await action();
      toast.success(success);
      return result ?? true;
    } catch {
      toast.error(failure);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addPeople = async (people, title) => {
    const id = await run(
      () => actions.startGroupFrom(conversation, people, title),
      'Grupo criado.',
      'Não foi possível criar o grupo. Tente de novo.',
    );
    if (id) {
      setAdding(false);
      onOpenConversation(id);
    }
  };

  const rename = async (e) => {
    e.preventDefault();
    const ok = await run(() => actions.rename(conversation.id, newTitle), 'Nome do grupo salvo.', 'Não foi possível salvar o nome. Tente de novo.');
    if (ok) setNewTitle(null);
  };

  const leave = async () => {
    const confirmed = await confirmDialog(isGroup
      ? { title: 'Sair do grupo?', description: 'Você deixa de ver e de receber as mensagens. Para voltar, alguém precisa criar um grupo com você.', confirmLabel: 'Sair' }
      : { title: 'Tirar da sua lista?', description: 'A conversa some só para você e volta se a outra pessoa escrever.', confirmLabel: 'Tirar da lista' });
    if (!confirmed) return;
    const ok = isGroup
      ? await run(() => actions.leave(conversation), 'Você saiu do grupo.', 'Não foi possível sair do grupo. Tente de novo.')
      : await run(() => actions.hide(conversation), 'Conversa tirada da sua lista.', 'Não foi possível tirar a conversa da lista. Tente de novo.');
    if (ok) onClose();
  };

  return (
    <>
      <ConversationView
        key={conversation.id}
        title={conversationTitle(conversation, currentUserId)}
        subtitle={isGroup ? participantNames(conversation, currentUserId) : conversation.pet_title && `Sobre ${conversation.pet_title}`}
        avatar={<ConversationAvatar conversation={conversation} currentUserId={currentUserId} />}
        messages={messages}
        currentUserId={currentUserId}
        isOurs={(m) => m.sender_id === currentUserId}
        showAuthors={isGroup}
        onBack={onClose}
        onSend={(payload) => actions.send(conversation, payload)}
        onEdit={(message, text) => editMessage(conversation, message, text)}
        onDelete={(message) => deleteMessage(conversation, message, messages.data)}
        actions={(
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" aria-label="Opções da conversa" disabled={busy}>
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setAdding(true)}>
                <UserPlus className="mr-2 h-4 w-4" /> {isGroup ? 'Criar grupo com mais gente' : 'Criar grupo com esta pessoa'}
              </DropdownMenuItem>
              {isGroup && (
                <DropdownMenuItem onClick={() => setNewTitle(conversation.title || '')}>
                  <Pencil className="mr-2 h-4 w-4" /> Mudar o nome do grupo
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={leave}>
                {isGroup ? <><LogOut className="mr-2 h-4 w-4" /> Sair do grupo</> : <><Trash2 className="mr-2 h-4 w-4" /> Tirar da lista</>}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {adding && (
        <NewChatDialog
          groupOnly
          excludeIds={conversation.member_ids}
          busy={busy}
          onClose={() => setAdding(false)}
          onConfirm={addPeople}
        />
      )}

      <Dialog open={newTitle !== null} onOpenChange={(open) => !open && setNewTitle(null)}>
        <DialogContent className="max-w-sm">
          <form onSubmit={rename} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Nome do grupo</DialogTitle>
              <DialogDescription>Todas as pessoas do grupo veem este nome.</DialogDescription>
            </DialogHeader>
            <Input value={newTitle || ''} onChange={(e) => setNewTitle(e.target.value)} maxLength={CHAT_LIMITS.GROUP_TITLE_MAX} aria-label="Nome do grupo" placeholder="Voluntários do mutirão" />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewTitle(null)}>Cancelar</Button>
              <Button type="submit" disabled={busy}>Salvar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
