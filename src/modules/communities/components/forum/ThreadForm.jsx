/** Começar uma conversa, com foto, PDF ou enquete se precisar. */
import { useState } from 'react';
import { BarChart3, Plus, X } from 'lucide-react';
import { AttachmentAddButton, PendingAttachmentList, useAttachmentUploader } from '@/components/ui/attachments';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, FormDialog, run } from '@/modules/shelter/components/operations/shared';
import { useCreateThread } from '../../hooks/useCommunityContent';

export default function ThreadForm({ communityId, onClose, onSaved }) {
  const create = useCreateThread(communityId);
  const files = useAttachmentUploader({ folder: 'community_threads', max: 4 });
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [options, setOptions] = useState(null); // null: sem enquete
  const setOption = (i, value) => setOptions(options.map((o, n) => (n === i ? value : o)));

  const submit = async () => {
    const id = await run(create, { title, text, attachments: files.items, poll: options && { options } }, 'Conversa aberta.');
    if (id) onSaved(id);
  };

  return (
    <FormDialog
      title="Nova conversa" description="Qualquer pessoa pode ler. Quem participa da comunidade responde."
      submitLabel="Abrir conversa" pending={create.isPending || files.uploading} onSubmit={submit} onClose={onClose}
    >
      <Field id="thread-title" label="Assunto">
        <Input id="thread-title" required minLength={3} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Alguém para transporte no sábado?" />
      </Field>
      <Field id="thread-text" label="Mensagem">
        <Textarea id="thread-text" required rows={4} maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <PendingAttachmentList items={files.items} onRemove={files.remove} />
      {options && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">Opções da enquete</legend>
          {options.map((option, i) => (
            <div key={i} className="flex gap-2">
              <Input required maxLength={120} value={option} aria-label={`Opção ${i + 1}`} placeholder={`Opção ${i + 1}`} onChange={(e) => setOption(i, e.target.value)} />
              {options.length > 2 && (
                <Button type="button" variant="ghost" size="icon" aria-label={`Tirar a opção ${i + 1}`} onClick={() => setOptions(options.filter((_, n) => n !== i))}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {options.length < 10 && <Button type="button" size="sm" variant="outline" onClick={() => setOptions([...options, ''])}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Outra opção</Button>}
            <Button type="button" size="sm" variant="ghost" onClick={() => setOptions(null)}>Tirar a enquete</Button>
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap gap-2">
        <AttachmentAddButton onFiles={files.pick} uploading={files.uploading} label="Foto ou PDF" />
        {!options && <Button type="button" size="sm" variant="outline" onClick={() => setOptions(['', ''])}><BarChart3 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Enquete</Button>}
      </div>
    </FormDialog>
  );
}
