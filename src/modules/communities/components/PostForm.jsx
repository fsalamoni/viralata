/** Escrever ou editar uma publicação da comunidade. */
import { useState } from 'react';
import { useAttachmentUploader } from '@/components/ui/attachments';
import { PhotoPicker } from '@/components/ui/photo-picker';
import { Textarea } from '@/components/ui/textarea';
import { Field, FormDialog, run } from '@/modules/shelter/components/operations/shared';
import { useSavePost } from '../hooks/useCommunityContent';

export default function PostForm({ communityId, post, onClose }) {
  const save = useSavePost(communityId);
  const [text, setText] = useState(post ? post.text ?? post.content ?? '' : '');
  const photos = useAttachmentUploader({ folder: 'community_posts', max: 4, initial: post?.attachments || [] });

  const submit = async () => {
    if (await run(save, { id: post?.id, text, attachments: photos.items }, post ? 'Publicação salva.' : 'Publicação no mural.')) onClose();
  };

  return (
    <FormDialog
      title={post ? 'Editar publicação' : 'Nova publicação'} description="Aparece no mural da comunidade, para qualquer pessoa."
      submitLabel={post ? 'Salvar' : 'Publicar'} pending={save.isPending || photos.uploading} onSubmit={submit} onClose={onClose}
    >
      <Field id="post-text" label="Mensagem">
        <Textarea id="post-text" rows={5} maxLength={10000} required value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <PhotoPicker photos={photos.items} max={4} busy={photos.uploading} onAdd={photos.pick} onRemove={(i) => photos.remove(photos.items[i].path)} />
    </FormDialog>
  );
}
