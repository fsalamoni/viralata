/** Diálogos do caminho da adoção: marcar conversa, concluir a entrega e devolver. */
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { INTERVIEW_MODES, interviewMode } from '@/modules/shelter/domain/operational/adoption';

const pad = (n) => String(n).padStart(2, '0');
/** Data local no formato dos campos nativos (`toISOString` usaria UTC). */
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localDateTime = (d) => `${localDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

function tomorrowAtTen() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return d;
}

function FormDialog({ title, description, confirm, busy, valid = true, destructive = false, onClose, onSubmit, children }) {
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(e) => { e.preventDefault(); if (valid && !busy) onSubmit(); }}
        >
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Voltar</Button>
            <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={busy || !valid}>
              {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />}
              {confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Botões de escolha única, do tamanho do dedo. */
export function ChoiceButtons({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Button
          key={o.value}
          type="button"
          size="sm"
          variant={value === o.value ? 'default' : 'outline'}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

export function InterviewDialog({ app, name, busy, onClose, onConfirm }) {
  const current = app.interview_at ? new Date(app.interview_at) : null;
  const [when, setWhen] = useState(() => localDateTime(current && current > new Date() ? current : tomorrowAtTen()));
  const [mode, setMode] = useState(app.interview_mode || 'video');
  const [place, setPlace] = useState(app.interview_place || '');
  const date = new Date(when);
  const valid = !Number.isNaN(date.getTime()) && date > new Date();
  const { placeLabel, placeHint } = interviewMode(mode);

  return (
    <FormDialog
      title={`Conversar com ${name}`}
      description="A pessoa recebe um aviso e confirma se pode."
      confirm={current ? 'Remarcar' : 'Marcar conversa'}
      busy={busy}
      valid={valid}
      onClose={onClose}
      onSubmit={() => onConfirm({ at: date.toISOString(), mode, place: place.trim() || undefined })}
    >
      <ChoiceButtons label="Como vai ser a conversa" options={INTERVIEW_MODES} value={mode} onChange={setMode} />
      <div className="space-y-1.5">
        <Label htmlFor="interview-when">Dia e hora</Label>
        <Input id="interview-when" type="datetime-local" min={localDateTime(new Date())} value={when} onChange={(e) => setWhen(e.target.value)} required />
        {!valid && <p className="text-xs text-destructive">Escolha um horário que ainda não passou.</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="interview-place">{placeLabel} (opcional)</Label>
        <Input id="interview-place" value={place} maxLength={300} placeholder={placeHint} onChange={(e) => setPlace(e.target.value)} />
      </div>
    </FormDialog>
  );
}

export function CompleteAdoptionDialog({ app, name, petName, signerName, busy, onClose, onConfirm }) {
  const today = localDay(new Date());
  const [day, setDay] = useState(today);
  const [signature, setSignature] = useState(signerName || '');
  return (
    <FormDialog
      title={`Entregar ${petName} para ${name}`}
      description="Você assina o termo pelo abrigo, a adoção é concluída e o acompanhamento começa."
      confirm="Assinar e concluir"
      busy={busy}
      valid={Boolean(day) && day <= today && signature.trim().length >= 3}
      onClose={onClose}
      onSubmit={() => onConfirm({ delivered_on: day, signature_text: signature.trim() })}
    >
      {!app.terms_accepted_at && (
        <p className="rounded-lg bg-highlight/20 p-3 text-sm text-foreground">
          Este pedido foi enviado sem o termo assinado pela pessoa. Colha a assinatura dela em papel na entrega.
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="delivered-on">Dia da entrega</Label>
        <Input id="delivered-on" type="date" max={today} value={day} onChange={(e) => setDay(e.target.value)} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="shelter-signature">Seu nome completo, como assinatura do abrigo</Label>
        <Input id="shelter-signature" value={signature} maxLength={120} autoComplete="name" onChange={(e) => setSignature(e.target.value)} required />
      </div>
    </FormDialog>
  );
}

const RETURN_REASONS = ['Mudança de casa ou cidade', 'Problema de saúde na família', 'A adaptação não funcionou', 'Falta de condições para cuidar'];

/** Usado pela família (pede a devolução) e pelo abrigo (registra a volta). */
export function ReturnDialog({ petName, byShelter = false, initialReason = '', busy, onClose, onConfirm }) {
  const [reason, setReason] = useState(initialReason);
  return (
    <FormDialog
      title={byShelter ? `${petName} voltou ao abrigo?` : `Devolver ${petName}`}
      description={byShelter
        ? 'O pet volta para a busca e o acompanhamento termina. A família recebe um aviso.'
        : 'O abrigo recebe um aviso e combina com você o dia. Até lá, o pet continua sob seus cuidados.'}
      confirm={byShelter ? 'Registrar a volta' : 'Avisar o abrigo'}
      destructive
      busy={busy}
      valid={reason.trim().length >= 3}
      onClose={onClose}
      onSubmit={() => onConfirm(reason.trim())}
    >
      <ChoiceButtons label="Motivos comuns" options={RETURN_REASONS.map((r) => ({ value: r, label: r }))} value={reason} onChange={setReason} />
      <div className="space-y-1.5">
        <Label htmlFor="return-reason">Motivo</Label>
        <Textarea id="return-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </FormDialog>
  );
}
