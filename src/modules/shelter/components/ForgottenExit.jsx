/** Chegada antiga sem saída: pede a hora em que a pessoa foi embora. */
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ForgottenExit({ label = 'A que horas você saiu?', busy, onSave }) {
  const id = useId();
  const [hhmm, setHhmm] = useState('');
  return (
    <form className="min-w-0 space-y-1.5" onSubmit={(e) => { e.preventDefault(); onSave(hhmm); }}>
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input id={id} type="time" required value={hhmm} onChange={(e) => setHhmm(e.target.value)} />
        <Button type="submit" disabled={busy}>Salvar</Button>
      </div>
    </form>
  );
}
