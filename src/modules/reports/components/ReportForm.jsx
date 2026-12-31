import { useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { PhotoPicker } from '@/components/ui/photo-picker';
import { Textarea } from '@/components/ui/textarea';
import { validateImageFile } from '@/core/services/storageService';
import { MAX_REPORT_PHOTOS, reportMapUrl } from '../domain/report';
import { useCreateAbuseReport } from '../hooks/useReports';

/** Formulário de maus-tratos. `onSent(id)` abre o documento da denúncia. */
export default function ReportForm({ onSent }) {
  const create = useCreateAbuseReport();
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [point, setPoint] = useState(null);
  const [locating, setLocating] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState('');

  function addPhotos(files) {
    const refused = files.map(validateImageFile).find(Boolean);
    if (refused) toast.error(refused);
    const room = MAX_REPORT_PHOTOS - photos.length;
    const good = files.filter((file) => !validateImageFile(file));
    if (good.length > room) toast.error(`São até ${MAX_REPORT_PHOTOS} fotos.`);
    setPhotos([...photos, ...good.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }

  function removePhoto(index) {
    URL.revokeObjectURL(photos[index].url);
    setPhotos(photos.filter((_, i) => i !== index));
  }

  function markPoint() {
    const failed = () => {
      setLocating(false);
      toast.error('Não foi possível pegar sua localização. Escreva o endereço.');
    };
    if (!navigator.geolocation) { failed(); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setPoint({ latitude: coords.latitude, longitude: coords.longitude });
      setLocating(false);
    }, failed, { timeout: 15000 });
  }

  async function submit(event) {
    event.preventDefault();
    if (!description.trim()) {
      setError('Conte o que aconteceu.');
      document.getElementById('report-description')?.focus();
      return;
    }
    try {
      const id = await create.mutateAsync({
        description: description.trim(), address: address.trim(), ...point, photoFiles: photos.map((p) => p.file),
      });
      onSent(id);
    } catch {
      toast.error('A denúncia não foi enviada. Confira a internet e tente de novo: o que você escreveu continua aqui.');
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-2xl border border-border bg-card p-5">
      <FormField
        label="O que aconteceu?" htmlFor="report-description" required error={error}
        helper="Diga quando foi, como está o animal e, se souber, quem cuida dele."
      >
        <Textarea
          id="report-description" rows={6} maxLength={4000} value={description} aria-invalid={Boolean(error)}
          onChange={(e) => { setDescription(e.target.value); setError(''); }}
        />
      </FormField>

      <div className="space-y-2">
        <FormField label="Onde foi?" htmlFor="report-address" helper="Rua, número, bairro e cidade. Um ponto de referência ajuda.">
          <Input id="report-address" maxLength={300} autoComplete="off" value={address} onChange={(e) => setAddress(e.target.value)} />
        </FormField>
        {point ? (
          <p className="flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-success" aria-hidden="true" />Local marcado</span>
            <a href={reportMapUrl(point)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-primary underline">Ver no mapa</a>
            <button type="button" onClick={() => setPoint(null)} className="min-h-11 underline">Tirar</button>
          </p>
        ) : (
          <Button type="button" variant="outline" onClick={markPoint} disabled={locating} className="w-full sm:w-auto">
            {locating
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              : <MapPin className="mr-2 h-4 w-4" aria-hidden="true" />}
            {locating ? 'Procurando…' : 'Estou no local agora'}
          </Button>
        )}
      </div>

      <PhotoPicker photos={photos} max={MAX_REPORT_PHOTOS} onAdd={addPhotos} onRemove={removePhoto} />

      <div className="space-y-2">
        <Button type="submit" size="lg" className="w-full" disabled={create.isPending}>
          {create.isPending ? 'Enviando…' : 'Enviar denúncia'}
        </Button>
        <p className="text-center text-xs text-muted-foreground">Seu nome aparece só para a administração da Viralata.</p>
      </div>
    </form>
  );
}
