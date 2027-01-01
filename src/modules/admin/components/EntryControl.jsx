/** Na ficha: entrar na gestão de um lugar, ou nos dados de uma pessoa, com justificativa registrada. */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAdminEntry, useAdminEntryEnabled, useOpenEntry } from '@/core/hooks/useAdminEntry';
import { ENTRY_MINUTES, ENTRY_REASON_MAX, ENTRY_REASON_MIN, ENTRY_REASONS } from '@/core/services/adminEntryService';

const WHAT = {
  club: { action: 'Entrar na gestão', opens: 'Você vai poder ver e mudar tudo no painel deste abrigo, menos as conversas, a ouvidoria e as assinaturas.' },
  community: { action: 'Entrar na gestão', opens: 'Você vai poder cuidar das pessoas, dos eventos, dos convites e dos dados desta comunidade.' },
  user: { action: 'Ver dados da pessoa', opens: 'Você vai ver o contato completo, os pedidos de adoção e o voluntariado desta pessoa.' },
};

/** @param {{ kind: 'club'|'community'|'user', id: string, name: string, manageTo?: string, own?: boolean }} props `own`: o lugar já é da própria administração. */
export default function EntryControl({ kind, id, name, manageTo, own }) {
  const enabled = useAdminEntryEnabled();
  const { entry } = useAdminEntry(kind, id);
  const [asking, setAsking] = useState(false);
  if (!enabled) return null;
  if (own || entry) return manageTo ? <Button asChild><Link to={manageTo}>Abrir gestão</Link></Button> : null;
  return (
    <>
      <Button onClick={() => setAsking(true)}><KeyRound className="mr-1.5 h-4 w-4" aria-hidden="true" /> {WHAT[kind].action}</Button>
      {asking && <AskDialog kind={kind} id={id} name={name} manageTo={manageTo} onClose={() => setAsking(false)} />}
    </>
  );
}

function AskDialog({ kind, id, name, manageTo, onClose }) {
  const open = useOpenEntry();
  const navigate = useNavigate();
  const [category, setCategory] = useState('');
  const [text, setText] = useState('');

  async function submit(e) {
    e.preventDefault();
    try {
      await open.mutateAsync({ kind, id, name, category, text });
      toast.success('Acesso aberto e registrado.');
      onClose();
      if (manageTo) navigate(manageTo);
    } catch (err) {
      toast.error(err?.code ? 'Não foi possível abrir o acesso. Tente de novo.' : err.message);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !open.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{WHAT[kind].action}: {name}</DialogTitle>
          <DialogDescription>{WHAT[kind].opens} O acesso vale por {ENTRY_MINUTES} minutos e fica registrado com o motivo.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-1.5">
            <Label htmlFor="entry-category">Motivo</Label>
            <select
              id="entry-category" required value={category} onChange={(e) => setCategory(e.target.value)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="" disabled>Escolha</option>
              {Object.entries(ENTRY_REASONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="entry-text">O que aconteceu</Label>
            <Textarea
              id="entry-text" rows={3} required minLength={ENTRY_REASON_MIN} maxLength={ENTRY_REASON_MAX} value={text}
              onChange={(e) => setText(e.target.value)} aria-describedby="entry-hint"
            />
            <p id="entry-hint" className="text-xs text-muted-foreground">Pelo menos {ENTRY_REASON_MIN} letras. Depois de registrado, não dá para mudar nem apagar.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={open.isPending}>{open.isPending ? 'Abrindo…' : 'Registrar e entrar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
