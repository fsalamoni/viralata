/**
 * @fileoverview ProposeFosterDialog: o abrigo escolhe o pet, a pessoa e as
 * datas; a pessoa recebe um aviso e responde em /perfil#lares-temporarios.
 */
import { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { useProposeFoster } from '@/modules/shelter/hooks/useFosters';
import { FOSTER_LIVE_STATUSES, fosterDateToIso } from '@/modules/shelter/domain/operational/foster';

const SELECT = 'min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** 'AAAA-MM-DD' de hoje + n dias, no fuso de quem usa. */
function localDay(plus = 0) {
  const d = new Date();
  d.setDate(d.getDate() + plus);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export async function copyFosterInvite(clubId, toast) {
  const url = `${window.location.origin}/voluntarios/seja?abrigo=${clubId}&lar=1`;
  try {
    await navigator.clipboard.writeText(url);
    toast.success('Link copiado.', { description: 'Envie para quem pode acolher um pet.' });
  } catch {
    toast.info('Copie o link de convite:', { description: url });
  }
}

/**
 * @param {object} props
 * @param {string} props.shelterClubId
 * @param {string} [props.shelterName]
 * @param {Array<{uid: string, name: string, email?: string, phone?: string, offered?: boolean}>} props.people
 * @param {string} [props.initialUid] pessoa já escolhida
 * @param {Array} props.placements acolhimentos do abrigo (tira da lista o pet já acolhido)
 * @param {{uid: string}} props.actor
 * @param {() => void} props.onClose
 */
export default function ProposeFosterDialog({
  shelterClubId, shelterName, people, initialUid = '', placements, actor, onClose,
}) {
  const { toast } = useToast();
  const { data: pets = [], isLoading: loadingPets, isError: petsFailed } = useMyPets(shelterClubId);
  const propose = useProposeFoster();
  const [petId, setPetId] = useState('');
  const [uid, setUid] = useState(initialUid);
  const [start, setStart] = useState(() => localDay());
  const [end, setEnd] = useState(() => localDay(30));

  const freePets = useMemo(() => {
    const busy = new Set(placements.filter((p) => FOSTER_LIVE_STATUSES.includes(p.status)).map((p) => p.pet_id));
    return pets
      .filter((p) => !busy.has(p.id) && p.status !== 'adopted')
      .map((p) => ({ ...p, label: p.name || p.title || 'Sem nome' }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [pets, placements]);

  const offered = people.filter((p) => p.offered);
  const others = people.filter((p) => !p.offered);
  const pet = freePets.find((p) => p.id === petId);
  const person = people.find((p) => p.uid === uid);
  const badDates = Boolean(start && end && end <= start);
  const ready = pet && person && start && end && !badDates && !propose.isPending;

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) return;
    try {
      await propose.mutateAsync({
        input: {
          shelter_club_id: shelterClubId,
          shelter_name: shelterName || undefined,
          pet_id: pet.id,
          pet_name: pet.label,
          pet_photo_url: pet.photos?.[0] || undefined,
          foster_uid: person.uid,
          full_name: person.name,
          email: person.email || undefined,
          phone: person.phone || undefined,
          start_date: fosterDateToIso(start),
          end_date: fosterDateToIso(end),
        },
        actor,
      });
      toast.success('Proposta enviada.', { description: `${person.name} recebeu um aviso para responder.` });
      onClose();
    } catch (err) {
      toast.error('Não foi possível enviar a proposta', { description: String(err?.message || err) });
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Propor lar temporário</DialogTitle>
          <DialogDescription>
            A pessoa recebe um aviso, lê o termo e responde se pode acolher.
          </DialogDescription>
        </DialogHeader>

        {people.length === 0 ? (
          <div className="space-y-3 text-sm">
            <p>
              Ainda não há voluntários neste abrigo. Envie o link de convite: quem se inscrever
              por ele já aparece aqui como lar temporário.
            </p>
            <Button type="button" onClick={() => copyFosterInvite(shelterClubId, toast)}>
              <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Copiar link de convite
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="foster-pet">Pet</Label>
              <select id="foster-pet" className={SELECT} value={petId} onChange={(e) => setPetId(e.target.value)} required>
                <option value="">
                  {loadingPets ? 'Carregando…' : petsFailed ? 'Não carregou. Feche e abra de novo' : freePets.length ? 'Escolha o pet' : 'Nenhum pet livre no abrigo'}
                </option>
                {freePets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="foster-person">Quem vai acolher</Label>
              <select id="foster-person" className={SELECT} value={uid} onChange={(e) => setUid(e.target.value)} required>
                <option value="">Escolha a pessoa</option>
                {offered.length > 0 && (
                  <optgroup label="Lares temporários">
                    {offered.map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                  </optgroup>
                )}
                {others.length > 0 && (
                  <optgroup label="Outras pessoas do abrigo">
                    {others.map((p) => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                  </optgroup>
                )}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="foster-start">Começa em</Label>
                <Input id="foster-start" type="date" className="min-h-[44px]" value={start} onChange={(e) => setStart(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="foster-end">Vai até</Label>
                <Input
                  id="foster-end" type="date" className="min-h-[44px]" value={end} min={start}
                  onChange={(e) => setEnd(e.target.value)} required
                  aria-invalid={badDates} aria-describedby={badDates ? 'foster-end-err' : undefined}
                />
              </div>
            </div>
            {badDates && (
              <p id="foster-end-err" className="text-xs text-destructive">A data final precisa ser depois do começo.</p>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Voltar</Button>
              <Button type="submit" disabled={!ready}>{propose.isPending ? 'Enviando…' : 'Enviar proposta'}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
