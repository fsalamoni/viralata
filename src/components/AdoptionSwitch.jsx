/** Ligar ou desligar a adoção na própria conta. Usado nas preferências e na tela de adoção desligada. */
import { useState } from 'react';
import { toast } from 'sonner';
import { HeartOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Switch } from '@/components/ui/switch';
import { useAdoption } from '@/core/hooks/useAdoption';

function useSaveAdoption() {
  const { adopts, setAdopts } = useAdoption();
  const [saving, setSaving] = useState(false);
  const save = async (value) => {
    setSaving(true);
    try {
      await setAdopts(value);
      toast.success(value ? 'Adoção ligada. Os pets voltaram ao seu menu.' : 'Adoção desligada.');
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  };
  return { adopts, saving, save };
}

export function AdoptionSwitch() {
  const { adopts, saving, save } = useSaveAdoption();
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2 text-sm font-medium">
      Quero ver e adotar pets
      <Switch checked={adopts} disabled={saving} onCheckedChange={save} aria-label="Quero ver e adotar pets" />
    </label>
  );
}

/** No lugar do feed, do radar e do pedido, para quem desligou a adoção. */
export function AdoptionOff() {
  const { saving, save } = useSaveAdoption();
  return (
    <div className="mx-auto max-w-xl px-4 py-10" data-testid="adoption-off">
      <h1 className="sr-only">Adoção desligada</h1>
      <EmptyState
        icon={HeartOff}
        title="A adoção está desligada na sua conta"
        description="Você usa o Viralata sem ver pets para adotar. Ligue quando quiser: o resto da conta continua igual."
        action={<Button onClick={() => save(true)} disabled={saving}>{saving ? 'Ligando…' : 'Ligar adoção'}</Button>}
      />
    </div>
  );
}
