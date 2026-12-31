/** Anotações de quem cuida do pet (`pets/{id}/pet_notes`). O público não vê. */
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { parseTimestamp } from '@/core/utils/timestamp';
import { useCreatePetNote, useDeletePetNote, usePetNotes } from '../hooks/usePetNotes';

export default function PetNotes({ petId }) {
  const { user, isPlatformAdmin } = useAuth();
  const { data: notes = [], isLoading } = usePetNotes(petId);
  const create = useCreatePetNote(petId);
  const remove = useDeletePetNote(petId);
  const [text, setText] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await create.mutateAsync({ text: text.trim() });
      setText('');
      toast.success('Anotação guardada.');
    } catch {
      toast.error('Não foi possível guardar a anotação. Tente de novo.');
    }
  }

  async function handleDelete(noteId) {
    if (!(await confirmDialog({ title: 'Excluir esta anotação?', confirmLabel: 'Excluir' }))) return;
    try {
      await remove.mutateAsync(noteId);
      toast.success('Anotação excluída.');
    } catch {
      toast.error('Não foi possível excluir. Tente de novo.');
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-2">
        <Label htmlFor="pet-note" className="font-normal text-muted-foreground">Recados e lembretes. O público não vê.</Label>
        <Textarea
          id="pet-note"
          rows={2}
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ex.: tem medo de trovão, gosta de dormir perto da porta"
          data-testid="pet-notes-input"
        />
        <Button type="submit" size="sm" disabled={!text.trim() || create.isPending} data-testid="pet-notes-submit">
          {create.isPending ? 'Guardando...' : 'Guardar anotação'}
        </Button>
      </form>

      {isLoading && <Skeleton className="h-16 w-full rounded-2xl" />}
      {notes.length > 0 && (
        <ul className="divide-y divide-border" data-testid="pet-notes-list">
          {notes.map((note) => (
            <li key={note.id} className="flex items-start gap-2 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-line break-words text-sm text-foreground">{note.text}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {[note.author_name, parseTimestamp(note.created_at)?.toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}
                </p>
              </div>
              {(isPlatformAdmin || note.author_uid === user?.uid) && (
                <Button size="icon" variant="ghost" className="shrink-0" aria-label="Excluir anotação" disabled={remove.isPending} onClick={() => handleDelete(note.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
