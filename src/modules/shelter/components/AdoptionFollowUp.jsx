/**
 * Etapas do acompanhamento depois da adoção. A família responde
 * (`onAnswer`); o abrigo só lê as respostas.
 */
import { useState } from 'react';
import { Camera, CheckCircle2, Circle, CircleAlert, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { compressImageFile, uploadImage, validateImageFile } from '@/core/services/storageService';
import { ChoiceButtons } from '@/modules/shelter/components/AdoptionDialogs';
import { CHECK_IN_MOODS, checkInMoodLabel, followUpSteps } from '@/modules/shelter/domain/operational/postAdoption';

const day = (date) => new Date(date).toLocaleDateString('pt-BR');

const STATE = {
  done: { icon: CheckCircle2, tone: 'text-success' },
  due: { icon: CircleAlert, tone: 'text-primary' },
  upcoming: { icon: Circle, tone: 'text-muted-foreground' },
};

export function FollowUpSteps({ post, petName, uid, busy, onAnswer }) {
  const steps = followUpSteps(post);
  const active = post.status === 'active';
  // Uma pergunta por vez: a primeira que já pode ser respondida.
  const [openIndex, setOpenIndex] = useState(() => steps.find((s) => s.state === 'due')?.index ?? null);

  return (
    <ol className="space-y-3">
      {steps.map((step) => {
        const { icon: Icon, tone } = STATE[step.state];
        const canAnswer = Boolean(onAnswer) && active && step.state === 'due';
        return (
          <li key={step.index} className="flex gap-3">
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-medium text-foreground">
                  {step.title}{' '}
                  <span className="font-normal text-muted-foreground">
                    {step.checkIn
                      ? `Respondido em ${day(step.checkIn.at)}`
                      : step.state === 'due' ? `Desde ${day(step.dueAt)}` : day(step.dueAt)}
                  </span>
                </p>
                {canAnswer && openIndex !== step.index && (
                  <Button size="sm" variant="outline" onClick={() => setOpenIndex(step.index)}>Contar como está</Button>
                )}
                {!onAnswer && active && step.state === 'due' && (
                  <span className={`text-xs font-semibold ${step.late ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {step.late ? 'Sem resposta há mais de uma semana' : 'Aguardando resposta'}
                  </span>
                )}
              </div>
              {step.checkIn && <Answer checkIn={step.checkIn} petName={petName} />}
              {canAnswer && openIndex === step.index && (
                <CheckInForm
                  petName={petName}
                  uid={uid}
                  busy={busy}
                  onSubmit={async (input) => { await onAnswer(step.index, input); setOpenIndex(null); }}
                />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Answer({ checkIn, petName }) {
  return (
    <div className="mt-1.5 rounded-lg bg-muted/50 p-3 text-sm text-foreground">
      <p className={checkIn.mood === 'help' ? 'font-semibold text-destructive' : 'font-semibold'}>{checkInMoodLabel(checkIn.mood)}</p>
      {checkIn.note && <p className="mt-1 whitespace-pre-line break-words">{checkIn.note}</p>}
      {checkIn.photo_url && (
        <img src={checkIn.photo_url} alt={`Foto de ${petName} enviada pela família`} loading="lazy" className="mt-2 max-h-56 rounded-lg object-cover" />
      )}
    </div>
  );
}

function CheckInForm({ petName, uid, busy, onSubmit }) {
  const [mood, setMood] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  const [sending, setSending] = useState(false);
  const waiting = busy || sending;

  function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = validateImageFile(file);
    if (problem) toast.error(problem);
    else setPhoto(file);
  }

  async function submit(e) {
    e.preventDefault();
    if (!mood || waiting) return;
    setSending(true);
    try {
      let photoUrl;
      if (photo) {
        const { file } = await compressImageFile(photo);
        photoUrl = (await uploadImage(file, { uid, folder: 'post-adoption' })).url;
      }
      await onSubmit({ mood, note: note.trim() || undefined, photo_url: photoUrl });
    } catch (err) {
      toast.error(err?.message || 'Não foi possível enviar. Tente de novo.');
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-border bg-background p-4">
      <p className="text-sm font-semibold text-foreground">Como {petName} está?</p>
      <ChoiceButtons label={`Como ${petName} está`} options={CHECK_IN_MOODS} value={mood} onChange={setMood} />
      <div className="space-y-1.5">
        <Label htmlFor="check-in-note">Quer contar mais? (opcional)</Label>
        <Textarea id="check-in-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild type="button" size="sm" variant="outline">
          <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
            <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" />
            <span className="max-w-[12rem] truncate">{photo ? photo.name : 'Juntar foto (opcional)'}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={pickPhoto} disabled={waiting} />
          </label>
        </Button>
        <Button type="submit" size="sm" disabled={!mood || waiting}>
          {waiting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />}
          Enviar
        </Button>
      </div>
    </form>
  );
}
