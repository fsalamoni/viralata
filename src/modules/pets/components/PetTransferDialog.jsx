/**
 * Passa um pet pessoal para um abrigo que a pessoa administra. Caso comum: quem
 * começou anunciando por conta própria e depois cadastrou o abrigo.
 * Flag V4_PERSONA_PET_TRANSFER. Só aparece para o dono do pet que tem abrigo.
 */
import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/core/lib/utils';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useMyClubs } from '@/modules/organizations/hooks/useClubs';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useTransferPetToClub } from '../hooks/usePets';

export function PetTransferButton({ pet }) {
  const enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_PET_TRANSFER);
  const { user } = useAuth();
  const canTransfer = enabled && pet?.owner_type !== 'organization' && pet?.owner_id === user?.uid;
  const { data: myClubs = [] } = useMyClubs({ enabled: canTransfer });
  const clubs = myClubs.filter((c) => c.my_role === 'admin');
  const transfer = useTransferPetToClub();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(null);

  if (!canTransfer || clubs.length === 0) return null;
  const clubId = picked || (clubs.length === 1 ? clubs[0].id : null);
  const petName = pet.name || pet.title;

  async function confirm() {
    try {
      await transfer.mutateAsync({ pet, clubId });
      toast.success(`${petName} agora é de ${clubs.find((c) => c.id === clubId).name}.`);
      setOpen(false);
    } catch {
      toast.error('Não foi possível passar o pet para o abrigo. Tente novamente.');
    }
  }

  return (
    <>
      <Button variant="outline" className="w-full" onClick={() => setOpen(true)}>
        <Building2 className="mr-2 h-4 w-4" aria-hidden="true" />
        Passar para o abrigo
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Passar {petName} para o abrigo</DialogTitle>
            <DialogDescription>
              A equipe do abrigo passa a cuidar do anúncio. Os interessados e o histórico vão junto.
              Para voltar atrás, só pela administração da Viralata.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2" role="radiogroup" aria-label="Abrigo de destino">
            {clubs.map((c) => (
              <label
                key={c.id}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm font-medium',
                  clubId === c.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/40',
                )}
              >
                <input
                  type="radio"
                  name="transfer-club"
                  checked={clubId === c.id}
                  onChange={() => setPicked(c.id)}
                  className="h-4 w-4 accent-primary"
                />
                {c.name}
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={confirm} disabled={!clubId || transfer.isPending} aria-busy={transfer.isPending}>
              {transfer.isPending ? 'Passando...' : 'Passar para o abrigo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
