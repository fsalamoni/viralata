import { ImagePlus, Loader2, X } from 'lucide-react';

/**
 * Fotos escolhidas em miniatura, com botão de tirar, e a casa de adicionar.
 * Quem usa decide quando enviar: `onAdd` recebe só os arquivos.
 *
 * @param {{url: string}[]} photos
 * @param {(files: File[]) => void} onAdd
 * @param {(index: number) => void} onRemove
 */
export function PhotoPicker({ photos, max, onAdd, onRemove, busy = false, label = 'Fotos' }) {
  const pick = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length) onAdd(files);
  };
  return (
    <fieldset className="space-y-2">
      <legend className="text-[12.5px] font-medium text-foreground">{label} (até {max})</legend>
      <div className="flex flex-wrap gap-2">
        {photos.map((photo, i) => (
          <div key={photo.url} className="relative h-24 w-24">
            <img src={photo.url} alt={`Foto ${i + 1}`} className="h-full w-full rounded-xl border border-border object-cover" />
            <button
              type="button" onClick={() => onRemove(i)} aria-label={`Tirar a foto ${i + 1}`}
              className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1"
            >
              <span className="rounded-full border border-border bg-card p-1 text-foreground"><X className="h-4 w-4" aria-hidden="true" /></span>
            </button>
          </div>
        ))}
        {photos.length < max && (
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border text-xs text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:border-primary/50">
            {busy
              ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
            {busy ? 'Enviando…' : 'Adicionar'}
            <input type="file" accept="image/*" multiple className="sr-only" aria-label="Adicionar fotos" disabled={busy} onChange={pick} />
          </label>
        )}
      </div>
    </fieldset>
  );
}
