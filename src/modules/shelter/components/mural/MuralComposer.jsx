/** Escrever ou editar uma publicação do mural. Montar só quando aberto: o estado nasce da publicação. */
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { PhotoPicker } from '@/components/ui/photo-picker';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { uploadImage } from '@/core/services/storageService';
import { toLocalInput } from '@/core/utils/time';
import { ORG_MURAL_LIMITS as LIMITS, POST_INTERACTION } from '@/modules/organizations/domain/constants';
import { Choice } from '@/modules/shelter/components/operations/shared';
import { POST_STATUS, derivePostStatus } from '@/modules/shelter/domain/engagement/mural';

const INTERACTION = [
  [POST_INTERACTION.BOTH, 'Curtir e comentar'],
  [POST_INTERACTION.LIKES, 'Só curtir'],
  [POST_INTERACTION.COMMENTS, 'Só comentar'],
  [POST_INTERACTION.NONE, 'Só ler'],
];

/** @param {(input: object) => Promise<boolean>} onSave devolve se deu certo */
export default function MuralComposer({ post, onSave, onClose }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [form, setForm] = useState({
    title: post?.title || '',
    content: post?.content || '',
    attachments: post?.attachments || [],
    allow_interaction: post?.allow_interaction || POST_INTERACTION.BOTH,
    when: post?.scheduled_for ? toLocalInput(post.scheduled_for) : '',
  });
  const [dirty, setDirty] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const status = post && derivePostStatus(post);
  const wasPublic = status === POST_STATUS.PUBLISHED || status === POST_STATUS.ARCHIVED;
  const at = form.when ? new Date(form.when).getTime() : null;
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); setError(''); };

  const addPhotos = async (files) => {
    const room = LIMITS.ATTACHMENT_MAX - form.attachments.length;
    if (files.length > room) toast.error(`São até ${LIMITS.ATTACHMENT_MAX} fotos por publicação.`);
    setUploading(true);
    for (const file of files.slice(0, room)) {
      try {
        const { url, path } = await uploadImage(file, { uid: user?.uid, folder: 'club_posts' });
        setForm((f) => ({ ...f, attachments: [...f.attachments, { url, path, name: file.name, type: file.type, size: file.size }] }));
        setDirty(true);
      } catch (err) {
        toast.error(err.message);
      }
    }
    setUploading(false);
  };

  const close = async () => {
    if (!dirty || await confirm({ title: 'Sair sem salvar?', description: 'O que você escreveu se perde.', confirmLabel: 'Sair sem salvar', destructive: true })) onClose();
  };

  const save = async (nextStatus) => {
    if (!form.title.trim() && !form.content.trim() && !form.attachments.length) { setError('Escreva alguma coisa ou ponha uma foto.'); return; }
    if (nextStatus === POST_STATUS.PUBLISHED && !wasPublic && at && at <= Date.now()) { setError('A data de publicação já passou. Escolha outra ou apague.'); return; }
    setSaving(true);
    const { when: _when, ...input } = form;
    const ok = await onSave({ ...input, status: nextStatus, scheduled_for: wasPublic ? null : at });
    setSaving(false);
    if (ok) onClose();
  };

  const busy = saving || uploading;
  const main = wasPublic ? 'Salvar' : at ? 'Agendar' : 'Publicar';

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{post ? 'Editar publicação' : 'Nova publicação'}</DialogTitle>
          <DialogDescription>Aparece na aba Mural da página do abrigo.</DialogDescription>
        </DialogHeader>
        <form id="mural-form" onSubmit={(e) => { e.preventDefault(); save(status === POST_STATUS.ARCHIVED ? status : POST_STATUS.PUBLISHED); }} className="space-y-4">
          <FormField label="Título (opcional)" htmlFor="mural-title">
            <Input id="mural-title" maxLength={LIMITS.TITLE_MAX} value={form.title} onChange={(e) => set({ title: e.target.value })} />
          </FormField>
          <FormField label="Mensagem" htmlFor="mural-content" error={error}>
            <Textarea id="mural-content" rows={5} maxLength={LIMITS.CONTENT_MAX} value={form.content} onChange={(e) => set({ content: e.target.value })} />
          </FormField>
          <PhotoPicker
            photos={form.attachments} max={LIMITS.ATTACHMENT_MAX} busy={uploading} onAdd={addPhotos}
            onRemove={(i) => set({ attachments: form.attachments.filter((_, n) => n !== i) })}
          />
          <FormField label="Quem lê pode" htmlFor="mural-interaction">
            <Choice id="mural-interaction" value={form.allow_interaction} onChange={(v) => set({ allow_interaction: v })} options={INTERACTION} />
          </FormField>
          {!wasPublic && (
            <FormField label="Publicar em outro dia (opcional)" htmlFor="mural-when" helper="Deixe vazio para publicar agora.">
              <Input id="mural-when" type="datetime-local" min={toLocalInput()} value={form.when} onChange={(e) => set({ when: e.target.value })} />
            </FormField>
          )}
        </form>
        <DialogFooter className="gap-2">
          {wasPublic
            ? <Button type="button" variant="outline" onClick={close}>Cancelar</Button>
            : <Button type="button" variant="outline" disabled={busy} onClick={() => save(POST_STATUS.DRAFT)}>Salvar rascunho</Button>}
          <Button type="submit" form="mural-form" disabled={busy}>{saving ? 'Salvando…' : main}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
