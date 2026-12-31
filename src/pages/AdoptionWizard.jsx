/**
 * "Quero adotar" (/quero-adotar/:petId, exige login).
 *
 * Dois passos: a pessoa confere os próprios dados (preenchidos a partir do
 * cadastro) e depois assina o Termo de Adoção. Pet de tutor individual não tem
 * termo com abrigo, então o pedido segue já no primeiro passo e aparece para o
 * tutor em "Interessados".
 *
 * O aceite do termo mantém texto integral, leitura até o fim, assinatura e
 * hash SHA-256 (Lei 14.063/2020).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft, ArrowRight, CheckCircle2, FileText, Loader2, MessageCircle, PawPrint,
} from 'lucide-react';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { Seo } from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { ErrorState, isOffline } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/core/lib/utils';
import { AdoptionFormFields } from '@/modules/pets/components/AdoptionFormFill';
import { hasQuestions, validateAnswers } from '@/modules/pets/domain/adoptionForm';
import { isAdoptable, petDisplayName, petPhotoUrl, petSummaryLine } from '@/modules/pets/domain/petSummary';
import { useCreateInterest, usePet } from '@/modules/pets/hooks/usePets';
import { AdoptionReading } from '@/modules/shelter/components/PublishedDocuments';
import { ADOPTION_TERMS_TEXT, ADOPTION_TERMS_VERSION } from '@/modules/shelter/domain/legal/adoptionTerms';
import {
  HOUSING_OPTIONS, applicantDefaults, isTerminal, toApplicantForm,
} from '@/modules/shelter/domain/operational/adoption';
import { useMyApplications, useSubmitApplication } from '@/modules/shelter/hooks/useAdoptionApplications';

const REASON_MIN = 10;

function validateAbout(form, pet, answers) {
  const errors = {};
  if (form.full_name.trim().length < 2) errors.full_name = 'Informe seu nome completo.';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Informe um e-mail válido.';
  if (!form.housing) errors.housing = 'Escolha o tipo de moradia.';
  if (form.reason_to_adopt.trim().length < REASON_MIN) {
    errors.reason_to_adopt = `Escreva pelo menos ${REASON_MIN} caracteres.`;
  }
  return { ...errors, ...validateAnswers(pet?.adoption_form, answers).errors };
}

function PageShell({ petId, children }) {
  return (
    <div className="arena-page mx-auto w-full max-w-2xl px-4 py-6 sm:px-6" data-testid="adoption-wizard-page">
      <Seo title="Quero adotar" description="Envie seu pedido de adoção para o responsável pelo pet." />
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3">
        <Link to={petId ? `/pet/${petId}` : '/feed'}>
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Voltar para o pet
        </Link>
      </Button>
      {children}
    </div>
  );
}

function PetHeader({ pet }) {
  const photo = petPhotoUrl(pet);
  return (
    <div className="flex items-center gap-4">
      {photo ? (
        <img src={photo} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
      ) : (
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <PawPrint className="h-8 w-8" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-extrabold tracking-tight text-foreground">
          Quero adotar {petDisplayName(pet)}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{petSummaryLine(pet)}</p>
      </div>
    </div>
  );
}

function Panel({ title, description, children }) {
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function CheckRow({ id, checked, onChange, children, disabled }) {
  return (
    <label htmlFor={id} className={cn('flex min-h-[44px] items-center gap-3 text-sm text-foreground', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(c) => onChange(Boolean(c))} />
      <span>{children}</span>
    </label>
  );
}

function AboutStep({ form, setField, errors, pet, answers, setAnswer }) {
  const field = (id, extra = {}) => ({
    id,
    value: form[id],
    onChange: (e) => setField(id, e.target.value),
    'aria-invalid': Boolean(errors[id]),
    ...extra,
  });
  return (
    <div className="space-y-5">
      <Panel title="Seus dados" description="O responsável pelo pet usa estes dados para falar com você.">
        <FormField label="Nome completo" htmlFor="full_name" required error={errors.full_name}>
          <Input {...field('full_name', { autoComplete: 'name' })} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="WhatsApp ou telefone" htmlFor="phone" helper="Agiliza a resposta.">
            <Input {...field('phone', { type: 'tel', autoComplete: 'tel', placeholder: '(51) 99999-9999' })} />
          </FormField>
          <FormField label="E-mail" htmlFor="email" required error={errors.email}>
            <Input {...field('email', { type: 'email', autoComplete: 'email' })} />
          </FormField>
        </div>
      </Panel>

      <Panel title="Sua casa">
        <fieldset>
          <legend className="mb-2 text-[12.5px] font-medium text-foreground">
            Onde o pet vai morar? <span className="text-destructive" aria-hidden="true">*</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {HOUSING_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring',
                  form.housing === opt.value
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-foreground hover:border-primary/50',
                )}
              >
                <input
                  type="radio"
                  name="housing"
                  className="sr-only"
                  value={opt.value}
                  checked={form.housing === opt.value}
                  onChange={() => setField('housing', opt.value)}
                />
                {opt.label}
              </label>
            ))}
          </div>
          {errors.housing && <p className="mt-1.5 text-xs text-destructive" role="alert">{errors.housing}</p>}
        </fieldset>
        <div>
          {form.housing === 'apartment' && (
            <CheckRow id="landlord_allows_pets" checked={form.landlord_allows_pets} onChange={(v) => setField('landlord_allows_pets', v)}>
              O condomínio ou o locador permite animais
            </CheckRow>
          )}
          <CheckRow id="has_children" checked={form.has_children} onChange={(v) => setField('has_children', v)}>
            Moram crianças em casa
          </CheckRow>
          <CheckRow id="has_other_pets" checked={form.has_other_pets} onChange={(v) => setField('has_other_pets', v)}>
            Tenho outros animais
          </CheckRow>
          {form.has_other_pets && (
            <Input
              {...field('other_pets_description', { maxLength: 500, placeholder: 'Ex.: uma gata castrada de 4 anos' })}
              aria-label="Quais animais você tem"
            />
          )}
          <CheckRow id="agreed_to_home_visit" checked={form.agreed_to_home_visit} onChange={(v) => setField('agreed_to_home_visit', v)}>
            Posso receber uma visita antes da adoção
          </CheckRow>
        </div>
        <FormField
          label={`Por que você quer adotar ${petDisplayName(pet)}?`}
          htmlFor="reason_to_adopt"
          required
          error={errors.reason_to_adopt}
          helper="Conte sobre a rotina da casa e quem vai cuidar do pet."
        >
          <Textarea {...field('reason_to_adopt', { rows: 4, maxLength: 2000 })} />
        </FormField>
      </Panel>

      {hasQuestions(pet?.adoption_form) && (
        <Panel title="Perguntas de quem cuida do pet">
          <AdoptionFormFields form={pet.adoption_form} answers={answers} errors={errors} onAnswer={setAnswer} />
        </Panel>
      )}
    </div>
  );
}

function TermsStep({ terms, setTerms, errors }) {
  const boxRef = useRef(null);
  const checkEnd = () => {
    const el = boxRef.current;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setTerms((t) => ({ ...t, read: true }));
  };
  return (
    <Panel
      title="Termo de Adoção Responsável"
      description={`Versão ${ADOPTION_TERMS_VERSION}. Leia até o fim para liberar a assinatura.`}
    >
      <div
        ref={boxRef}
        onScroll={checkEnd}
        tabIndex={0}
        role="document"
        aria-label="Texto do Termo de Adoção"
        className="max-h-[55vh] overflow-y-auto whitespace-pre-line break-words rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {ADOPTION_TERMS_TEXT}
      </div>
      {!terms.read && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight })}
        >
          <FileText className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Ir para o fim do termo
        </Button>
      )}
      <div>
        <CheckRow
          id="accept-terms"
          checked={terms.accepted}
          disabled={!terms.read}
          onChange={(accepted) => setTerms((t) => ({ ...t, accepted }))}
        >
          Li e aceito o Termo de Adoção Responsável. O aceite eletrônico tem validade jurídica (Lei 14.063/2020).
        </CheckRow>
        {errors.accepted && <p className="text-xs text-destructive" role="alert">{errors.accepted}</p>}
      </div>
      <FormField label="Assinatura: digite seu nome completo" htmlFor="signature" required error={errors.signature}>
        <Input
          id="signature"
          value={terms.signature}
          maxLength={120}
          aria-invalid={Boolean(errors.signature)}
          onChange={(e) => setTerms((t) => ({ ...t, signature: e.target.value }))}
        />
      </FormField>
    </Panel>
  );
}

function SentMessage({ title, description, trackTo, petId }) {
  return (
    <div className="py-10 text-center" data-testid="adoption-sent">
      <CheckCircle2 className="mx-auto h-14 w-14 text-success" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-extrabold text-foreground">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild><Link to={trackTo}>Acompanhar meu pedido</Link></Button>
        <Button asChild variant="outline">
          <Link to={`/chat?pet=${petId}`}>
            <MessageCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Conversar com o responsável
          </Link>
        </Button>
      </div>
    </div>
  );
}

export default function AdoptionWizardV3() {
  const { petId } = useParams();
  const { user, userProfile } = useAuth();
  const { data: pet, isLoading, error, refetch } = usePet(petId);
  const { data: myApplications = [] } = useMyApplications(user?.uid);
  const submitApplication = useSubmitApplication();
  const createInterest = useCreateInterest();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => applicantDefaults(user, userProfile));
  const [answers, setAnswers] = useState({});
  const [terms, setTerms] = useState({ read: false, accepted: false, signature: '' });
  const [errors, setErrors] = useState({});
  const [sentTo, setSentTo] = useState(null);

  useEffect(() => { window.scrollTo?.({ top: 0 }); }, [step, sentTo]);

  if (isLoading) {
    return (
      <PageShell petId={petId}>
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="mt-6 h-96 w-full rounded-2xl" />
      </PageShell>
    );
  }

  if (isOffline(error)) {
    return (
      <PageShell petId={petId}>
        <ErrorState title="Não foi possível abrir o pedido de adoção" description="Confira a internet e tente de novo." onRetry={refetch} />
      </PageShell>
    );
  }

  const petName = petDisplayName(pet);

  if (sentTo) {
    return (
      <PageShell petId={petId}>
        <SentMessage
          title="Pedido enviado"
          description={`O responsável por ${petName} recebeu seu pedido. Você recebe um aviso aqui no Viralata quando houver resposta.`}
          trackTo={sentTo}
          petId={petId}
        />
      </PageShell>
    );
  }

  if (!pet || !isAdoptable(pet)) {
    return (
      <PageShell petId={pet ? petId : null}>
        <EmptyState
          icon={PawPrint}
          title={pet ? `${petName} não está para adoção agora` : 'Pet não encontrado'}
          description="Há outros pets esperando por uma casa."
          action={<Button asChild><Link to="/feed">Ver pets para adoção</Link></Button>}
        />
      </PageShell>
    );
  }

  const openApplication = myApplications.find((a) => a.pet_id === petId && !isTerminal(a.status));
  if (openApplication) {
    return (
      <PageShell petId={petId}>
        <SentMessage
          title={`Você já pediu para adotar ${petName}`}
          description="Acompanhe a resposta do abrigo ou converse com a equipe."
          trackTo={`/adocoes/${openApplication.shelter_club_id}/${openApplication.id}`}
          petId={petId}
        />
      </PageShell>
    );
  }

  const isShelterPet = pet.owner_type === 'organization';
  const isSubmitting = submitApplication.isPending || createInterest.isPending;
  const isLastStep = !isShelterPet || step === 1;

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  function validate() {
    if (step === 0) return validateAbout(form, pet, answers);
    const result = {};
    if (!terms.accepted) result.accepted = 'Leia o termo até o fim e marque o aceite.';
    if (terms.signature.trim().length < 3) result.signature = 'Digite seu nome completo para assinar.';
    return result;
  }

  async function submit() {
    const applicantForm = toApplicantForm(form);
    const formAnswers = hasQuestions(pet.adoption_form) ? validateAnswers(pet.adoption_form, answers).answers : undefined;
    if (!isShelterPet) {
      await createInterest.mutateAsync({ petId, formAnswers, applicantForm });
      return '/meu-painel';
    }
    const { id } = await submitApplication.mutateAsync({
      input: {
        pet_id: petId,
        pet_name: petName,
        shelter_club_id: pet.owner_id,
        applicant_form: applicantForm,
        form_answers: formAnswers,
        terms_signature_text: terms.signature.trim(),
      },
      actor: { uid: user.uid, displayName: user.displayName, email: user.email },
    });
    return `/adocoes/${pet.owner_id}/${id}`;
  }

  async function handleNext() {
    const found = validate();
    setErrors(found);
    const firstError = Object.keys(found).find((key) => found[key]);
    if (firstError) {
      toast.error('Confira os campos destacados.');
      document.getElementById(firstError)?.focus();
      return;
    }
    if (!isLastStep) {
      setStep(1);
      return;
    }
    try {
      setSentTo(await submit());
    } catch (err) {
      toast.error(err?.code === 'permission-denied'
        ? 'Não foi possível enviar seu pedido agora. Entre de novo e tente outra vez.'
        : err?.message || 'Não foi possível enviar seu pedido. Tente de novo.');
    }
  }

  return (
    <PageShell petId={petId}>
      <PetHeader pet={pet} />
      <p className="mb-5 mt-4 text-sm text-muted-foreground" aria-live="polite">
        {isShelterPet ? `Passo ${step + 1} de 2: ${step === 0 ? 'confira seus dados' : 'leia e assine o termo'}.` : 'Confira seus dados e envie seu pedido.'}
      </p>

      {isShelterPet && step === 0 && <AdoptionReading clubId={pet.owner_id} />}
      {step === 0 ? (
        <AboutStep
          form={form}
          setField={setField}
          errors={errors}
          pet={pet}
          answers={answers}
          setAnswer={(id, value) => setAnswers((prev) => ({ ...prev, [id]: value }))}
        />
      ) : (
        <TermsStep terms={terms} setTerms={setTerms} errors={errors} />
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        {step === 1 ? (
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => setStep(0)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Voltar
          </Button>
        ) : <span />}
        <Button type="button" size="lg" disabled={isSubmitting} onClick={handleNext}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
          {isLastStep ? 'Enviar pedido' : 'Continuar'}
          {!isLastStep && <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />}
        </Button>
      </div>
    </PageShell>
  );
}
