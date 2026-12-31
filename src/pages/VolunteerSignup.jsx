/**
 * @fileoverview VolunteerSignup — página pública /voluntarios/seja
 * (TASK-235 / Regra A §A.3).
 *
 * Fluxo de inscrição de voluntários em 4 passos:
 *   1. Ler e aceitar o termo (clickwrap)
 *   2. Preencher perfil de voluntário (habilidades, disponibilidade…)
 *   3. Escolher um abrigo
 *   4. Confirmar + submit (com captcha) → useJoinShelterAsVolunteer
 *
 * Auth obrigatória (anônimo é redirecionado para /login com `from`).
 * Com a flag `shelter_volunteer_profile_v1` desligada, só avisa que a
 * inscrição ainda não abriu.
 *
 * Sucesso → /perfil/voluntario.
 */

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  HeartHandshake, ScrollText, ClipboardList, Building2, CheckCircle2,
  ChevronRight, ChevronLeft, ShieldCheck, AlertCircle, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import {
  VOLUNTEER_TERMS_VERSION,
} from '@/modules/shelter/domain/legal/volunteerTerms';
import { VOLUNTEER_TERMS_TEXT_V2 } from '@/modules/shelter/domain/legal/texts/volunteerTerms.v2';
import { sortForVisitor } from '@/modules/organizations/domain/directory';
import { useClubs } from '@/modules/organizations/hooks/useClubs';
import { normalizePlaceText } from '@/modules/pets/domain/geoDistance';
import { filterByText } from '@/modules/shelter/domain/search';
import {
  useVolunteerProfile,
  useAcceptVolunteerTerms,
  useJoinShelterAsVolunteer,
} from '@/modules/shelter/hooks/useVolunteerProfile';
import { VolunteerProfileForm } from '@/modules/shelter/components/VolunteerProfileForm';
import VolunteerSignupCaptcha from '@/modules/shelter/components/VolunteerSignupCaptcha';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useScrollEnd } from '@/core/hooks/useScrollEnd';
import { cn } from '@/core/lib/utils';

const STEPS = [
  { id: 'terms', label: 'Termo', icon: ScrollText },
  { id: 'profile', label: 'Perfil', icon: ClipboardList },
  { id: 'shelter', label: 'Abrigo', icon: Building2 },
  { id: 'confirm', label: 'Confirmar', icon: CheckCircle2 },
];

function Stepper({ current }) {
  const idx = STEPS.findIndex((s) => s.id === current);
  return (
    <ol
      aria-label="Progresso da inscrição"
      className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
    >
      {STEPS.map((step, i) => {
        const Icon = step.icon;
        const done = i < idx;
        const active = i === idx;
        return (
          <li
            key={step.id}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors',
              active && 'border-primary bg-primary/10 text-primary',
              done && 'border-accent/30 bg-accent/10 text-accent',
              !active && !done && 'border-border bg-muted/40 text-muted-foreground',
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-medium">{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function SoonMessage() {
  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-primary" aria-hidden="true" />
          A inscrição ainda não abriu
        </h3>
        <p className="arena-section-card-description">
          Enquanto isso, fale direto com o abrigo que você quer ajudar.
        </p>
      </div>
      <div className="arena-section-card-body flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/voluntarios">Voltar ao programa</Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/voluntarios/termo">Ler o termo</Link>
        </Button>
      </div>
    </section>
  );
}

function NotAuthed() {
  const location = useLocation();
  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          Entre para se inscrever
        </h3>
        <p className="arena-section-card-description">
          Use sua conta Google. Depois de entrar, você volta para esta página.
        </p>
      </div>
      <div className="arena-section-card-body">
        <Button asChild>
          <Link to="/login" state={{ from: location }}>
            Entrar para continuar
          </Link>
        </Button>
      </div>
    </section>
  );
}

function ShelterPicker({ clubs, homeCity, isLoading, value, onChange }) {
  const [query, setQuery] = useState('');
  const filtered = sortForVisitor(
    filterByText(clubs, query, (c) => `${c.name} ${c.city} ${c.state}`),
    normalizePlaceText(homeCity),
  );

  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (!clubs || clubs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum abrigo recebendo voluntários agora. Volte em alguns dias.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="shelter-search" className="text-sm">Buscar abrigo</Label>
        <Input
          id="shelter-search"
          type="search"
          placeholder="Nome ou cidade"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <ul role="radiogroup" aria-label="Abrigos disponíveis" className="space-y-2">
        {filtered.map((club) => {
          const checked = value === club.id;
          return (
            <li key={club.id}>
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors hover:bg-muted/40',
                  checked ? 'border-primary bg-primary/5' : 'border-border bg-card',
                )}
              >
                <input
                  type="radio"
                  name="shelter"
                  value={club.id}
                  checked={checked}
                  onChange={() => onChange(club.id)}
                  className="h-4 w-4 accent-[hsl(var(--primary))]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {club.name || 'Abrigo sem nome'}
                  </p>
                  {club.city || club.state ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {[club.city, club.state].filter(Boolean).join(' / ')}
                    </p>
                  ) : null}
                </div>
              </label>
            </li>
          );
        })}
        {filtered.length === 0 && (
          <li className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            Nenhum abrigo encontrado para “{query}”.
          </li>
        )}
      </ul>
    </div>
  );
}

export default function VolunteerSignup() {
  const navigate = useNavigate();
  const { user, userProfile, isAuthenticated, isLoadingAuth } = useAuth();
  const { toast } = useToast();
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-3xl px-5 py-6 pb-12 space-y-6');

  const flagEnabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1);

  const [step, setStep] = useState('terms');
  // D-VOLUNTEER-SIGN-PERSIST (2026-07-28): signatureText persistido em
  // sessionStorage para sobreviver a reloads entre passos do fluxo. Sem
  // isso, ao recarregar entre aceitação do termo e confirmação, o state
  // local reseta para '' e o zod rejeita 'too_small signature_text'.
  const [signatureText, setSignatureTextState] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.sessionStorage.getItem('viralata:volunteer-signature-text') || '';
    } catch { return ''; }
  });
  const setSignatureText = (val) => {
    setSignatureTextState(val);
    if (typeof window !== 'undefined') {
      try {
        if (val) {
          window.sessionStorage.setItem('viralata:volunteer-signature-text', val);
        } else {
          window.sessionStorage.removeItem('viralata:volunteer-signature-text');
        }
      } catch { /* sessionStorage indisponível */ }
    }
  };
  const [accepted, setAccepted] = useState(false);
  const termScrollRef = useRef(null);
  const scrolledToEnd = useScrollEnd(termScrollRef, { tolerance: 8 });
  // TASK-205: ?abrigo=<clubId> pré-seleciona o abrigo (CTA vindo da
  // página pública do abrigo). Validado contra a lista de clubs abaixo.
  const [searchParams] = useSearchParams();
  const preselectedShelter = searchParams.get('abrigo');
  const [selectedShelter, setSelectedShelter] = useState(preselectedShelter || null);
  // ?lar=1: veio para ser lar temporário; a atividade já chega marcada.
  const wantsFoster = searchParams.get('lar') === '1';
  const [captchaToken, setCaptchaToken] = useState(null);

  const { data: profile, isLoading: isProfileLoading } = useVolunteerProfile(
    flagEnabled && user?.uid ? user.uid : null,
  );
  const { data: clubs = [], isLoading: isClubsLoading } = useClubs();

  const acceptTermsMutation = useAcceptVolunteerTerms(user?.uid);
  const joinMutation = useJoinShelterAsVolunteer();

  const hasAcceptedTerms = Boolean(profile?.terms_accepted_at)
    && profile?.terms_version === VOLUNTEER_TERMS_VERSION;
  const hasProfile = Boolean(profile?.skills || profile?.availability)
    && (!wantsFoster || Boolean(profile?.skills?.includes('foster_home')));

  // Quem veio da página de um abrigo já escolheu: pula o passo da escolha.
  const afterProfile = clubs.some((c) => c.id === preselectedShelter) ? 'confirm' : 'shelter';

  // Abre no primeiro passo que falta. Só na chegada, senão o "Voltar" não volta.
  const positioned = useRef(false);
  useEffect(() => {
    if (positioned.current || !user?.uid || isProfileLoading || isClubsLoading) return;
    positioned.current = true;
    if (hasAcceptedTerms) setStep(hasProfile ? afterProfile : 'profile');
  }, [user?.uid, isProfileLoading, isClubsLoading, hasAcceptedTerms, hasProfile, afterProfile]);

  // Quem já aceitou esta versão não precisa rolar o termo de novo.
  const allowAccept = scrolledToEnd || hasAcceptedTerms;

  if (!flagEnabled) {
    return (
      <div className={wrapperClass}>
        <SoonMessage />
      </div>
    );
  }

  if (isLoadingAuth) {
    return (
      <div className={wrapperClass}>
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className={wrapperClass}>
        <NotAuthed />
      </div>
    );
  }

  const handleAcceptTerms = async () => {
    if (!signatureText || signatureText.trim().length < 3) {
      toast.error('Digite seu nome completo para assinar (mínimo 3 caracteres).');
      return;
    }
    if (!allowAccept) {
      toast.error('Role até o fim do termo antes de aceitar.', {
        description: 'Conforme a Lei 14.063/2020, a leitura integral é obrigatória.',
      });
      return;
    }
    try {
      await acceptTermsMutation.mutateAsync({
        acceptance: {
          terms_version: VOLUNTEER_TERMS_VERSION,
          signature_text: signatureText.trim(),
        },
        actor: { uid: user.uid, email: user.email },
      });
      toast.success('Termo aceito.');
      setStep('profile');
    } catch (err) {
      toast.error('Não foi possível registrar o aceite', { description: String(err?.message || err) });
    }
  };

  const handleProfileSaved = () => {
    setStep(afterProfile);
  };

  const handleSubmitJoin = async () => {
    if (!selectedShelter) {
      toast.error('Selecione um abrigo.');
      return;
    }
    if (!captchaToken && import.meta.env.VITE_HCAPTCHA_SITE_KEY) {
      toast.error('Conclua a verificação de segurança.');
      return;
    }
    const club = clubs.find((c) => c.id === selectedShelter);
    // D-VOLUNTEER-SIGNATURE-SOURCE (2026-07-28): usar signature_text do
    // volunteer_profile (Firestore) como fonte canônica. Se cair no passo
    // 'confirm' sem ter digitado no passo 1 (termo já aceito em sessão
    // anterior via useEffect que auto-avança o step), o state local
    // signatureText pode estar vazio mas profile.signature_text tem o valor.
    const joinSignature = (profile?.signature_text && profile.signature_text.length >= 3)
      ? profile.signature_text
      : signatureText.trim();
    if (!joinSignature || joinSignature.length < 3) {
      toast.error('Assinatura não encontrada. Volte ao passo 1 e digite seu nome novamente.');
      return;
    }
    try {
      // D-VOLUNTEER-SIGN-MIN-3 (2026-07-28): schema exige >= 3 chars.
      const joinResult = await joinMutation.mutateAsync({
        input: {
          shelter_club_id: selectedShelter,
          volunteer_uid: user.uid,
          volunteer_name: (userProfile?.full_name || user.displayName || user.email || '').trim(),
          volunteer_email: user.email || undefined,
          volunteer_phone: userProfile?.phone || undefined,
          volunteer_photo_url: userProfile?.photo_url || user.photoURL || undefined,
          terms_version: VOLUNTEER_TERMS_VERSION,
          signature_text: joinSignature,
        },
        actor: { uid: user.uid, email: user.email },
      });
      // FIX DEFINITIVO (sw-v85): se já existia, mostrar mensagem específica
      // (D-IDEMPOTENT-JOIN: chamar 2x = mesmo resultado)
      if (joinResult?._alreadyExisted) {
        toast.success(`Você já é voluntário em ${club?.name || 'este abrigo'}.`);
      } else {
        toast.success('Inscrição confirmada!', { description: `Você agora faz parte do ${club?.name || 'abrigo'}.` });
      }
      // D-VOLUNTEER-SIGN-PERSIST: limpar cache após sucesso
      setSignatureText('');
      navigate('/perfil/voluntario', { replace: true });
    } catch (err) {
      toast.error('Erro na inscrição', { description: String(err?.message || err) });
    }
  };

  return (
    <div className={wrapperClass}>
      <header className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-muted-foreground">
          {wantsFoster ? 'Lar temporário' : 'Inscrição de voluntário'}
        </div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-foreground sm:text-3xl">
          <HeartHandshake className="h-6 w-6 text-primary" aria-hidden="true" />
          {wantsFoster ? 'Seja lar temporário' : 'Seja voluntário'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {wantsFoster
            ? 'Leia o termo e conte sobre você. Quando houver um pet, o abrigo manda uma proposta e você responde se pode.'
            : 'Leia o termo, conte como pode ajudar e escolha o abrigo.'}
        </p>
      </header>

      <Stepper current={step} />

      {/* ── Step 1: Termo ── */}
      {step === 'terms' && (
        <section className="arena-section-card">
          <div className="arena-section-card-header">
            <h3 className="arena-section-card-title">1. Leia e aceite o termo de voluntariado</h3>
            <p className="arena-section-card-description">
              Role até o fim para liberar o aceite.
            </p>
          </div>
          <div className="arena-section-card-body space-y-3">
            <div
              ref={termScrollRef}
              tabIndex={0}
              role="document"
              aria-label="Texto integral do termo de voluntariado"
              className="max-h-[50vh] overflow-y-auto rounded-md border border-primary/10 bg-white/65 p-3 text-xs leading-6 text-foreground/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <pre className="whitespace-pre-wrap font-mono">{VOLUNTEER_TERMS_TEXT_V2}</pre>
            </div>
            {!allowAccept && (
              <p className="text-xs text-muted-foreground">
                Role até o fim do termo para habilitar o aceite.
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="signup-signature">Assinatura (digite seu nome completo)</Label>
              <Input
                id="signup-signature"
                value={signatureText}
                onChange={(e) => setSignatureText(e.target.value)}
                placeholder="Maria Silva"
                maxLength={120}
                autoComplete="name"
              />
            </div>
            <label className="flex items-start gap-2 text-sm text-foreground/80">
              <Checkbox
                checked={accepted}
                onCheckedChange={setAccepted}
                disabled={!allowAccept}
                aria-describedby="accept-hint"
              />
              <span id="accept-hint">
                Li integralmente o termo de voluntariado e declaro que concordo com todas as suas cláusulas,
                em especial com o tratamento dos meus Dados Pessoais (LGPD).
              </span>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button asChild variant="ghost" size="sm">
                <Link to="/voluntarios">
                  <ChevronLeft className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Voltar
                </Link>
              </Button>
              <Button
                onClick={handleAcceptTerms}
                disabled={!accepted || signatureText.trim().length < 3 || (!allowAccept && !hasAcceptedTerms) || acceptTermsMutation.isPending}
              >
                {acceptTermsMutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                    Aceitando…
                  </>
                ) : (
                  <>
                    Aceitar e continuar <ChevronRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* ── Step 2: Perfil ── */}
      {step === 'profile' && (
        <section className="arena-section-card">
          <div className="arena-section-card-header">
            <h3 className="arena-section-card-title">2. Seu perfil de voluntário</h3>
            <p className="arena-section-card-description">
              O abrigo usa isso para chamar você para as atividades certas.
            </p>
          </div>
          <div className="arena-section-card-body space-y-4">
            <VolunteerProfileForm
              uid={user.uid}
              actor={{ uid: user.uid, email: user.email }}
              existing={profile || null}
              onSaved={handleProfileSaved}
              presetSkill={wantsFoster ? 'foster_home' : undefined}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <Button variant="ghost" size="sm" onClick={() => setStep('terms')}>
                <ChevronLeft className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Voltar
              </Button>
              {hasProfile && (
                <Button variant="outline" size="sm" onClick={() => setStep(afterProfile)}>
                  Continuar sem mudar <ChevronRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── Step 3: Abrigo ── */}
      {step === 'shelter' && (
        <section className="arena-section-card">
          <div className="arena-section-card-header">
            <h3 className="arena-section-card-title">3. Escolha um abrigo</h3>
            <p className="arena-section-card-description">
              Você pode ajudar mais de um: basta repetir a inscrição.
            </p>
          </div>
          <div className="arena-section-card-body space-y-4">
            <ShelterPicker
              clubs={clubs}
              homeCity={userProfile?.city}
              isLoading={isClubsLoading}
              value={selectedShelter}
              onChange={setSelectedShelter}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <Button variant="ghost" size="sm" onClick={() => setStep('profile')}>
                <ChevronLeft className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Voltar
              </Button>
              <Button
                size="sm"
                onClick={() => setStep('confirm')}
                disabled={!selectedShelter}
              >
                Continuar <ChevronRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* ── Step 4: Confirmar ── */}
      {step === 'confirm' && (
        <section className="arena-section-card">
          <div className="arena-section-card-header">
            <h3 className="arena-section-card-title">4. Confirme sua inscrição</h3>
            <p className="arena-section-card-description">
              Confira os dados. O abrigo recebe seu nome, seus contatos e sua disponibilidade.
            </p>
          </div>
          <div className="arena-section-card-body space-y-4">
            <dl className="grid grid-cols-1 gap-2 rounded-md border border-border bg-white/65 p-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Nome</dt>
                <dd className="text-sm">{userProfile?.full_name || user.displayName || user.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">E-mail</dt>
                <dd className="text-sm">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Termo de voluntariado</dt>
                <dd className="text-sm">Aceito</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Abrigo escolhido</dt>
                <dd className="text-sm">
                  {clubs.find((c) => c.id === selectedShelter)?.name || '—'}
                </dd>
              </div>
            </dl>
            <VolunteerSignupCaptcha
              onVerify={(token) => setCaptchaToken(token)}
              onError={() => setCaptchaToken(null)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <Button variant="ghost" size="sm" onClick={() => setStep('shelter')}>
                <ChevronLeft className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Voltar
              </Button>
              <Button
                onClick={handleSubmitJoin}
                disabled={
                  joinMutation.isPending
                  || (Boolean(import.meta.env.VITE_HCAPTCHA_SITE_KEY) && !captchaToken)
                }
              >
                {joinMutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                    Confirmando…
                  </>
                ) : (
                  <>
                    Confirmar inscrição <CheckCircle2 className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
