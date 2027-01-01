/**
 * @fileoverview /acesso: uma pergunta só, "O que você quer fazer?".
 *
 * Primeira tela de quem acabou de criar a conta (D-PERSONA-FIRST-ACCESS-FORCED)
 * e também onde se troca de acesso. "Adotar" já vem marcado para quem é novo.
 * Com a adoção opcional, quem escolhe outra função diz também se quer ver pets.
 * O admin master não aparece aqui: fica no menu de acessos.
 */
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, HandHeart, Heart, Home, Loader2, PawPrint, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useActivePersona } from '@/core/hooks/useActivePersona';
import { useAdoption } from '@/core/hooks/useAdoption';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import {
  PERSONA_TYPE, PERSONA_LABEL, PERSONA_TAGLINE, PUBLIC_PERSONAS, SELF_SERVICE_PERSONAS,
} from '@/core/domain/personas';
import { enablePersona } from '@/core/services/personaService';
import { isBasicProfileComplete } from '@/modules/onboarding/domain/profileCompletion';
import { cn } from '@/core/lib/utils';
import { logger } from '@/core/lib/logger';
import { useSiteText } from '@/core/lib/appearanceStore';

const ICON = {
  [PERSONA_TYPE.ADOPTER]: Heart,
  [PERSONA_TYPE.DONOR]: PawPrint,
  [PERSONA_TYPE.SHELTER_STAFF]: Home,
  [PERSONA_TYPE.COMMUNITY_STAFF]: Users,
  [PERSONA_TYPE.VOLUNTEER]: HandHeart,
};

/** Para onde cada acesso leva. */
const HOME = {
  [PERSONA_TYPE.ADOPTER]: '/feed',
  [PERSONA_TYPE.DONOR]: '/meus-pets',
  [PERSONA_TYPE.SHELTER_STAFF]: '/entrar/abrigo',
  [PERSONA_TYPE.COMMUNITY_STAFF]: '/entrar/comunidade',
  [PERSONA_TYPE.VOLUNTEER]: '/voluntarios/seja',
};

export function PersonaSelection() {
  const t = useSiteText();
  const enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_SELECTION);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, userProfile } = useAuth();
  const { active, setActive, isLoading } = useActivePersona();
  const { optional, adopts, setAdopts } = useAdoption();
  const [picked, setPicked] = useState(null);
  const [adoptsToo, setAdoptsToo] = useState(null);
  const [saving, setSaving] = useState(false);

  if (!enabled) return <Navigate to="/feed" replace />;
  if (isLoading || !userProfile) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">Carregando</span>
      </div>
    );
  }

  const isNew = !isBasicProfileComplete(userProfile);
  const from = location.state?.from;
  const denied = location.state?.reason === 'persona_mismatch' && location.state?.from;
  // Barrado num painel: já deixa marcado o acesso que leva ao código de convite.
  const wanted = denied
    && (String(denied.pathname || denied).startsWith('/comunidade') ? PERSONA_TYPE.COMMUNITY_STAFF : PERSONA_TYPE.SHELTER_STAFF);
  // Veio pela porta de uma função na página inicial: já fica marcada.
  const door = PUBLIC_PERSONAS.find((type) => HOME[type] === from?.pathname);
  const selected = picked || wanted || door || (PUBLIC_PERSONAS.includes(active.type) ? active.type : PERSONA_TYPE.ADOPTER);

  // Quem chega para cuidar de um abrigo começa sem adoção; as outras contas ficam como estão.
  const wantsPets = selected === PERSONA_TYPE.ADOPTER
    || (adoptsToo ?? (isNew && selected === PERSONA_TYPE.SHELTER_STAFF ? false : adopts));

  async function confirm(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (optional && (isNew || wantsPets !== adopts)) await setAdopts(wantsPets);
      // Abrigo e comunidade são ligados na tela seguinte, depois de escolher
      // qual: sem o id, `enablePersona` recusa.
      if (SELF_SERVICE_PERSONAS.includes(selected)) {
        await enablePersona(user.uid, selected);
        await setActive(selected);
      }
      // Volta com o código de convite que veio no endereço.
      navigate(door === selected ? `${from.pathname}${from.search || ''}` : HOME[selected], { replace: true, state: { personaChosen: true } });
    } catch (err) {
      logger.error('[PersonaSelection]', err);
      toast.error('Não foi possível abrir esse acesso. Tente de novo.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={confirm} className="mx-auto max-w-lg space-y-5 px-5 py-6 sm:py-10" data-testid="persona-selection">
      <header className="text-center">
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">{t('acesso.titulo')}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{t('acesso.frase')}</p>
      </header>

      {denied && (
        <p className="flex items-start gap-2 rounded-xl border border-highlight/40 bg-highlight/10 px-3 py-2.5 text-sm text-foreground" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Só a equipe pode abrir essa página. Entre com um código de convite ou escolha outro acesso.
        </p>
      )}

      <div className="space-y-2" role="radiogroup" aria-label="O que você quer fazer?">
        {PUBLIC_PERSONAS.map((type) => {
          const Icon = ICON[type];
          return (
            <label
              key={type}
              className={cn(
                'flex min-h-[60px] cursor-pointer items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 transition-colors',
                selected === type ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40',
              )}
              data-testid={`persona-card-${type}`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-foreground">{PERSONA_LABEL[type]}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{PERSONA_TAGLINE[type]}</span>
              </span>
              <input
                type="radio" name="acesso" value={type} checked={selected === type}
                onChange={() => setPicked(type)} className="h-4 w-4 shrink-0 accent-primary"
              />
            </label>
          );
        })}
      </div>

      {optional && selected !== PERSONA_TYPE.ADOPTER && (
        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-card px-3.5 py-2.5">
          <span>
            <span className="block text-sm font-bold text-foreground">Também quero ver e adotar pets</span>
            <span className="block text-[13px] leading-snug text-muted-foreground">Dá para ligar ou desligar depois, em Preferências.</span>
          </span>
          <Switch checked={wantsPets} onCheckedChange={setAdoptsToo} aria-label="Também quero ver e adotar pets" />
        </label>
      )}

      <div className="flex gap-2.5">
        {!isNew && (
          <Button type="button" variant="outline" onClick={() => navigate(-1)} className="h-[52px] flex-1">Voltar</Button>
        )}
        <Button type="submit" disabled={saving} aria-busy={saving} className="h-[52px] flex-1" data-testid="persona-confirm-button">
          {saving ? 'Abrindo...' : 'Continuar'}
        </Button>
      </div>
    </form>
  );
}

export default PersonaSelection;
