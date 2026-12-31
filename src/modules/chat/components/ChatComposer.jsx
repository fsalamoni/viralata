import React, { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AttachmentAddButton,
  PendingAttachmentList,
  useAttachmentUploader,
} from '@/components/ui/attachments';
import { CHAT_LIMITS } from '@/modules/chat/domain/constants';

/** Campo de escrever: texto, fotos e documentos. Enter envia; Shift+Enter quebra a linha. */
export default function ChatComposer({ onSend, initialText = '' }) {
  const [text, setText] = useState(initialText);
  const [sending, setSending] = useState(false);
  const { items, uploading, pick, remove, reset } = useAttachmentUploader({ folder: 'chat', max: CHAT_LIMITS.MAX_ATTACHMENTS });
  const textareaRef = useRef(null);

  const canSend = (text.trim() || items.length > 0) && !sending && !uploading;

  const submit = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      await onSend({ text, attachments: items });
      setText('');
      reset();
      textareaRef.current?.focus();
    } catch {
      toast.error('Não foi possível enviar a mensagem. Tente de novo.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-border bg-card p-3">
      <PendingAttachmentList items={items} onRemove={remove} className="mb-2" />
      <div className="flex items-end gap-2">
        <AttachmentAddButton
          onFiles={pick}
          uploading={uploading}
          iconOnly
          variant="ghost"
          label="Anexar foto ou documento"
          className="h-11 w-11 shrink-0"
        />
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={CHAT_LIMITS.MESSAGE_MAX_CHARS}
          enterKeyHint="send"
          aria-label="Mensagem"
          placeholder="Escreva uma mensagem"
          className="max-h-40 min-h-11 flex-1 resize-none rounded-2xl border border-input bg-background px-4 py-2.5 text-base outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
        />
        <Button type="button" size="icon" className="h-11 w-11 shrink-0 rounded-full" onClick={submit} disabled={!canSend} aria-label="Enviar">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
