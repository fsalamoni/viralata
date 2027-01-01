/**
 * @fileoverview Cadastro inicial e edição do perfil.
 *
 * - Pergunta só o que falta para a página que a pessoa quer abrir. Para usar a
 *   plataforma bastam nome e cidade; as perguntas da casa aparecem para quem
 *   vai ao feed ou ao radar.
 * - No fim, o aceite dos termos. Nada é gravado antes dele.
 * - `/onboarding?edit=1`: tudo em uma página só, sem os aceites.
 *
 * O que falta é decidido em `../domain/profileCompletion.js`.
 */
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Home as HomeIcon, Trees, Building2, Tractor, Sofa, Footprints, Wind,
  UsersRound, PawPrint, Bird, Rabbit, Ban, Wallet, MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAdoption } from '@/core/hooks/useAdoption';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { getReturnTo } from '@/core/lib/returnTo';
import { logger } from '@/core/lib/logger';
import { cn } from '@/core/lib/utils';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import TermsAcceptanceModal from '@/modules/shelter/components/legal/TermsAcceptanceModal';
import { acceptTerms, getPendingTypes } from '@/modules/shelter/services/termsAcceptanceService';
import { MANDATORY_TERMS_FOR_SIGNUP } from '@/modules/shelter/domain/legal/terms';
import { isBasicProfileComplete, missingSteps, needsHomeQuestions } from '../domain/profileCompletion';

const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
];

const STEPS = {
  about: {
    title: 'Sobre você',
    description: 'O nome aparece para os abrigos e outras pessoas. A cidade serve para mostrar o que está perto.',
    icon: MapPin,
    fields: ['full_name', 'city', 'state'],
  },
  housing: {
    title: 'Onde você mora?',
    description: 'Ajuda a encontrar pets compatíveis com o seu espaço.',
    icon: HomeIcon,
    fields: ['housing_type'],
    options: [
      { value: 'house_with_yard', label: 'Casa com pátio', icon: Trees },
      { value: 'house_no_yard', label: 'Casa sem pátio', icon: HomeIcon },
      { value: 'apartment_screened', label: 'Apartamento com tela de proteção', icon: Building2 },
      { value: 'apartment_unscreened', label: 'Apartamento sem tela', icon: Building2 },
      { value: 'farm', label: 'Sítio ou fazenda', icon: Tractor },
    ],
  },
  walks: {
    title: 'Como é a sua rotina de passeios?',
    description: 'Pets com muita energia precisam de exercício todo dia.',
    icon: Footprints,
    fields: ['daily_walks'],
    options: [
      { value: 'none', label: 'Não costumo passear', icon: Sofa },
      { value: 'short', label: 'Passeios curtos (menos de 30 min)', icon: Footprints },
      { value: 'long', label: 'Passeios longos (mais de 30 min)', icon: Wind },
    ],
  },
  budget: {
    title: 'Quanto pode gastar por mês com o pet?',
    description: 'Ração, veterinário e outros cuidados.',
    icon: Wallet,
    fields: ['budget_level'],
    options: [
      { value: 'basic', label: 'Até R$ 200', icon: Wallet },
      { value: 'moderate', label: 'De R$ 200 a R$ 500', icon: Wallet },
      { value: 'high', label: 'Mais de R$ 500', icon: Wallet },
    ],
  },
  household: {
    title: 'Quem mora com você?',
    description: 'Marque o que valer. Se mora só com adultos e sem animais, é só continuar.',
    icon: UsersRound,
    fields: ['has_children', 'children_ages', 'has_elderly', 'other_pets'],
  },
};

const OTHER_PET_OPTIONS = [
  { value: 'dog', label: 'Cachorro', icon: PawPrint },
  { value: 'cat', label: 'Gato', icon: PawPrint },
  { value: 'bird', label: 'Pássaro', icon: Bird },
  { value: 'other', label: 'Outro animal', icon: Rabbit },
];

const EDIT_STEPS = ['about', 'housing', 'walks', 'household', 'budget'];

function initialAnswers(profile) {
  return {
    full_name: profile.full_name || '',
    city: profile.city || '',
    state: profile.state || '',
    housing_type: profile.housing_type || '',
    daily_walks: profile.daily_walks || '',
    has_children: Boolean(profile.has_children),
    children_ages: profile.children_ages || '',
    has_elderly: Boolean(profile.has_elderly),
    other_pets: Array.isArray(profile.other_pets) ? profile.other_pets : [],
    budget_level: profile.budget_level || '',
  };
}

export default function OnboardingQuestionnaire() {
  const { userProfile } = useAuth();
  if (!userProfile) {
    return (
      <Shell>
        <p className="text-center text-sm text-muted-foreground" role="status">Carregando seu perfil…</p>
      </Shell>
    );
  }
  return <Questions profile={userProfile} />;
}

function Questions({ profile }) {
  const { user, updateUserProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isEdit = searchParams.get('edit') === '1';
  const { adopts } = useAdoption();
  const returnTo = getReturnTo(location, adopts ? '/feed' : '/perfil');
  const [isNew] = useState(() => !isBasicProfileComplete(profile));

  // As etapas são escolhidas uma vez: salvar muda o perfil e elas sumiriam.
  const [steps] = useState(() => (isEdit
    ? EDIT_STEPS.filter((id) => adopts || id === 'about')
    : missingSteps(profile, { home: adopts && needsHomeQuestions(returnTo) })));
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState(() => initialAnswers(profile));
  const [pendingTerms, setPendingTerms] = useState([]);
  const [termsOpen, setTermsOpen] = useState(false);
  const nothingToAsk = steps.length === 0;

  useEffect(() => {
    if (isEdit) return;
    // Se a leitura falhar, o LegalGate cobra o aceite na página seguinte.
    getPendingTypes(user.uid, MANDATORY_TERMS_FOR_SIGNUP).then(setPendingTerms)
      .catch((err) => logger.warn('[onboarding] aceites', err));
  }, [isEdit, user.uid]);

  useEffect(() => {
    if (nothingToAsk) navigate(returnTo, { replace: true });
  }, [nothingToAsk, navigate, returnTo]);
  if (nothingToAsk) return null;

  const set = (field, value) => setAnswers((prev) => ({ ...prev, [field]: value }));

  function isAnswered(id) {
    if (id === 'about') return answers.full_name.trim().length >= 2 && answers.city.trim().length >= 2 && answers.state.length === 2;
    if (STEPS[id].options) return Boolean(answers[STEPS[id].fields[0]]);
    return true;
  }

  async function acceptAndSave(acceptance) {
    const consent = await acceptTerms(user, acceptance);
    setTermsOpen(false);
    setPendingTerms([]);
    await save(consent);
  }

  async function save(consent = {}) {
    setSaving(true);
    try {
      const payload = { ...consent, onboarding_completed_at: new Date().toISOString() };
      steps.flatMap((id) => STEPS[id].fields).forEach((f) => { payload[f] = answers[f]; });
      await updateUserProfile(payload);
      toast.success(isNew ? 'Tudo pronto. Boas-vindas à Viralata!' : 'Perfil salvo.');
      navigate(isEdit ? '/perfil' : returnTo, { replace: true });
    } catch (err) {
      logger.error('[onboarding] salvar perfil', err);
      toast.error('Não foi possível salvar o perfil. Tente novamente.');
      setSaving(false);
    }
  }

  if (isEdit) {
    return (
      <Shell>
        <h1 className="mb-6 text-2xl font-extrabold text-foreground">Editar perfil</h1>
        <form
          className="space-y-8"
          onSubmit={(e) => { e.preventDefault(); save(); }}
        >
          {steps.map((id) => (
            <section key={id} aria-labelledby={`titulo-${id}`}>
              <h2 id={`titulo-${id}`} className="mb-3 text-base font-bold text-foreground">{STEPS[id].title}</h2>
              <StepFields id={id} answers={answers} set={set} />
            </section>
          ))}
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={() => navigate('/perfil')} className="h-[52px] flex-1">Cancelar</Button>
            <Button type="submit" disabled={saving || !isAnswered('about')} className="h-[52px] flex-1">
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </form>
      </Shell>
    );
  }

  const id = steps[index];
  const step = STEPS[id];
  const isLast = index === steps.length - 1;
  const next = () => setIndex((i) => i + 1);
  const finish = () => (pendingTerms.length ? setTermsOpen(true) : save());

  return (
    <Shell>
      <div className="mb-5 text-center">
        <div className="mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-highlight text-primary-foreground shadow-lg">
          <step.icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mb-1 mt-3.5 text-[22px] font-extrabold text-foreground">
          {isNew ? 'Vamos começar' : 'Sua casa e rotina'}
        </h1>
        <p className="text-[13px] text-muted-foreground" aria-live="polite">Passo {index + 1} de {steps.length}</p>
        <div className="mt-2.5 flex justify-center gap-[5px]" aria-hidden="true">
          {steps.map((s, i) => (
            <PawPrint key={s} className={cn('h-[15px] w-[15px]', i <= index ? 'fill-current text-primary' : 'text-border')} />
          ))}
        </div>
      </div>

      <form
        className="arena-panel rounded-[calc(24px*var(--round))] px-6 py-[26px]"
        onSubmit={(e) => { e.preventDefault(); if (isLast) finish(); else next(); }}
      >
        <h2 className="mb-1 text-[17px] font-bold text-foreground">{step.title}</h2>
        <p className="mb-4 text-[13px] text-muted-foreground">{step.description}</p>
        <StepFields id={id} answers={answers} set={set} onPick={isLast ? undefined : next} />
        <div className="mt-6 flex gap-2.5">
          {index > 0 && (
            <Button type="button" variant="outline" onClick={() => setIndex((i) => i - 1)} className="h-[52px] flex-1">
              Voltar
            </Button>
          )}
          <Button type="submit" disabled={!isAnswered(id) || saving} className="h-[52px] flex-1">
            {saving ? 'Salvando...' : (isLast ? 'Concluir' : 'Continuar')}
          </Button>
        </div>
      </form>

      {termsOpen && (
        <TermsAcceptanceModal
          open
          onOpenChange={setTermsOpen}
          userDisplayName={answers.full_name}
          types={pendingTerms}
          onAccept={acceptAndSave}
        />
      )}
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="arena-page arena-onboarding-glow flex min-h-screen items-center justify-center px-5 py-8">
      <div className="w-full max-w-[480px]">{children}</div>
    </div>
  );
}

/** Campos de uma etapa. `onPick`: segue para a próxima ao escolher uma opção. */
function StepFields({ id, answers, set, onPick }) {
  const step = STEPS[id];
  if (step.options) {
    const field = step.fields[0];
    return (
      <div className="flex flex-col gap-[9px]">
        {step.options.map((opt) => (
          <Option key={opt.value} option={opt} active={answers[field] === opt.value} onClick={() => { set(field, opt.value); onPick?.(); }} />
        ))}
      </div>
    );
  }
  if (id === 'about') {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="full_name" className="text-xs font-bold">Nome</Label>
          <Input
            id="full_name" value={answers.full_name} onChange={(e) => set('full_name', e.target.value)}
            placeholder="Ex.: Maria Silva" autoComplete="name" maxLength={120}
          />
        </div>
        <div className="grid grid-cols-[1fr_6rem] gap-2.5">
          <div className="space-y-1.5">
            <Label htmlFor="city" className="text-xs font-bold">Cidade</Label>
            <Input
              id="city" value={answers.city} onChange={(e) => set('city', e.target.value)}
              placeholder="São Paulo" autoComplete="address-level2" maxLength={80}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="state" className="text-xs font-bold">Estado</Label>
            <select
              id="state" value={answers.state} onChange={(e) => set('state', e.target.value)} autoComplete="address-level1"
              className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">UF</option>
              {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
            </select>
          </div>
        </div>
      </div>
    );
  }
  // household
  const toggle = (pet) => set('other_pets', answers.other_pets.includes(pet)
    ? answers.other_pets.filter((p) => p !== pet)
    : [...answers.other_pets, pet]);
  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <CheckRow id="has_children" label="Crianças" checked={answers.has_children} onChange={(v) => set('has_children', v)} />
        {answers.has_children && (
          <Input
            aria-label="Idades das crianças" placeholder="Idades (ex.: 3 e 7 anos)" value={answers.children_ages}
            onChange={(e) => set('children_ages', e.target.value)} maxLength={80}
          />
        )}
        <CheckRow id="has_elderly" label="Pessoas idosas" checked={answers.has_elderly} onChange={(v) => set('has_elderly', v)} />
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-foreground">E outros animais?</p>
        <div className="grid grid-cols-2 gap-[9px]">
          {OTHER_PET_OPTIONS.map((opt) => (
            <Option key={opt.value} option={opt} active={answers.other_pets.includes(opt.value)} onClick={() => toggle(opt.value)} />
          ))}
        </div>
        <div className="mt-[9px]">
          <Option option={{ label: 'Nenhum', icon: Ban }} active={answers.other_pets.length === 0} onClick={() => set('other_pets', [])} />
        </div>
      </div>
    </div>
  );
}

function Option({ option, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-[14px] text-left text-[14.5px] transition-colors',
        active ? 'border-primary bg-primary/[0.08] font-bold text-foreground' : 'border-border bg-card font-semibold text-foreground/80 hover:border-primary/40',
      )}
    >
      <option.icon className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
      {option.label}
    </button>
  );
}

function CheckRow({ id, checked, onChange, label }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-border px-4 py-3">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="flex-1 cursor-pointer text-[14.5px] font-semibold text-foreground/80">{label}</Label>
    </div>
  );
}
