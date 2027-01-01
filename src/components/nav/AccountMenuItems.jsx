/**
 * Itens do menu da conta (flag `places_v1`). Só aparece o que a pessoa usa: pets
 * dela e voluntariado entram quando existem. Montado apenas com o menu aberto,
 * então estas consultas não rodam a cada página.
 */
import { Link } from 'react-router-dom';
import {
  AlertTriangle, HandHeart, Heart, LifeBuoy, LogOut, Monitor, Moon, PawPrint, Plus, Radar, Settings, ShoppingBag, Sun, User,
} from 'lucide-react';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAdoption } from '@/core/hooks/useAdoption';
import { useColorMode } from '@/core/hooks/useColorMode';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { cn } from '@/core/lib/utils';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { useVolunteerProfile } from '@/modules/shelter/hooks/useVolunteerProfile';

const THEMES = [['light', 'Claro', Sun], ['dark', 'Escuro', Moon], ['system', 'Automático', Monitor]];

export default function AccountMenuItems({ onSignOut }) {
  const { user } = useAuth();
  const { mode, setMode } = useColorMode();
  const { adopts } = useAdoption();
  const store = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_STORE_V1);
  const help = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const { data: pets = [] } = useMyPets(user?.uid);
  const { data: volunteer } = useVolunteerProfile(user?.uid);
  const hasPets = pets.some((p) => (p?.owner_type || 'user') === 'user');

  const links = [
    ['/perfil', 'Minha área', User],
    adopts && ['/meu-painel', 'Minhas adoções', Heart],
    hasPets && ['/meus-pets', 'Pets que eu anunciei', PawPrint],
    volunteer?.terms_accepted_at && ['/perfil/voluntario', 'Meu voluntariado', HandHeart],
    store && ['/meus-pedidos', 'Minhas compras', ShoppingBag],
    adopts && ['/radar', 'Radar de pets', Radar],
    null,
    ['/acesso', 'Adicionar uma função', Plus],
    ['/preferencias', 'Preferências', Settings],
    help && ['/ajuda', 'Ajuda', LifeBuoy],
    ['/denuncias/nova', 'Fazer denúncia', AlertTriangle],
  ].filter((item) => item !== false && item !== undefined);

  return (
    <>
      {links.map((item) => {
        if (!item) return <DropdownMenuSeparator key="separator" />;
        const [to, label, Icon] = item;
        return (
          <DropdownMenuItem key={to} asChild>
            <Link to={to} className="flex min-h-10 cursor-pointer items-center gap-2"><Icon className="h-4 w-4" aria-hidden="true" /> {label}</Link>
          </DropdownMenuItem>
        );
      })}
      <DropdownMenuSeparator />
      <div role="group" aria-label="Tema" className="flex gap-1 px-1">
        {THEMES.map(([key, label, Icon]) => (
          <DropdownMenuItem
            key={key}
            role="menuitemradio"
            aria-checked={mode === key}
            // Fica aberto: dá para ver o tema mudar e escolher outro.
            onSelect={(e) => { e.preventDefault(); setMode(key); }}
            className={cn('flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-1 px-1 text-xs', mode === key && 'bg-primary/10 font-semibold text-primary')}
          >
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </DropdownMenuItem>
        ))}
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onSignOut} className="flex min-h-10 cursor-pointer items-center gap-2 text-destructive">
        <LogOut className="h-4 w-4" aria-hidden="true" /> Sair
      </DropdownMenuItem>
    </>
  );
}
