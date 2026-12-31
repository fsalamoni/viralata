import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useCreatePet, useUpdatePet, usePet } from '../hooks/usePets';
import { useMyClubs } from '@/modules/organizations/hooks/useClubs';
import { usePetPermissions } from '../hooks/usePetPermissions';
import { uploadImage } from '@/core/services/storageService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormField } from '@/components/ui/form-field';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Upload, ArrowLeft, PawPrint } from 'lucide-react';
import { cn } from '@/core/lib/utils';
import PageHero from '@/components/PageHero';
import { RescueStep } from '../components/RescueStep';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import AdoptionFormBuilder from '../components/AdoptionFormBuilder';
import { normalizeForm } from '../domain/adoptionForm';
import { assignRescueNumber } from '@/modules/shelter/services/shelterAnimalService';
import { logger } from '@/core/lib/logger';

// Número opcional que aceita string vazia do input (type=number) → undefined,
// evitando salvar 0/'' quando o campo (ex.: lat/lng do GPS) fica em branco.
const _optionalNumber = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().finite().optional(),
);

const schema = z.object({
  title: z.string().min(5, 'Título muito curto').max(100),
  name: z.string().optional(),
  species: z.enum(['dog', 'cat', 'rabbit', 'bird', 'other']),
  size: z.enum(['mini', 'small', 'medium', 'large', 'giant']),
  age_group: z.enum(['puppy', 'adult', 'senior']),
  gender: z.enum(['male', 'female']),
  breed: z.string().optional(),
  description: z.string().max(3000).optional(),
  vaccinated: z.enum(['yes', 'no', 'partial']),
  neutered: z.boolean().default(false),
  dewormed: z.boolean().default(false),
  needs_yard: z.boolean().default(false),
  needs_screened_apt: z.boolean().default(false),
  // null = quem cadastra não sabe. Nunca afirmar por conta própria.
  good_with_kids: z.boolean().nullable().default(null),
  good_with_dogs: z.boolean().nullable().default(null),
  good_with_cats: z.boolean().nullable().default(null),
  health_notes: z.string().optional(),
  adoption_requirements: z.string().optional(),
  adoption_form_url: z.string().trim().url('Informe um link válido (começando com http).').optional().or(z.literal('')),
  city: z.string().min(2, 'Informe a cidade'),
  state: z.string().min(2, 'Informe o estado'),

  // ── Cadastro de resgate / operacional INTERNO do abrigo ──────────────────
  // Estes campos são persistidos no doc do pet (banco, planilhas, métricas) e
  // NÃO aparecem na página pública. Precisam constar no schema porque o
  // zodResolver descarta (`.strip()`) qualquer campo fora dele — sem isto os
  // dados do RescueStep nunca eram salvos.
  rescue_name: z.string().max(200).optional(),
  rescue_date: z.string().optional(),
  rescue_by_uid: z.string().optional(),
  rescue_responsible_name: z.string().max(120).optional(),
  rescue_address: z.string().optional(),
  rescue_city: z.string().optional(),
  rescue_state: z.string().max(2).optional(),
  rescue_zip: z.string().optional(),
  rescue_lat: _optionalNumber,
  rescue_lng: _optionalNumber,
  intake_type: z.string().optional(),
  asilomar_status: z.string().optional(),
  microchip: z.string().max(20).optional(),
  rescue_notes: z.string().max(2000).optional(),
  birth_date: z.string().optional(),
  current_location: z.string().optional(),
  current_location_notes: z.string().max(280).optional(),
  legal_process_number: z.string().max(60).optional(),
  observations: z.string().max(2000).optional(),
});

/** Etapas na ordem em que aparecem. O resgate só existe para pet de abrigo. */
const STEPS = [
  { id: 'photos', label: 'Fotos', fields: [] },
  { id: 'about', label: 'Sobre', fields: ['title', 'species', 'size', 'age_group', 'gender', 'city', 'state'] },
  { id: 'health', label: 'Saúde e adoção', fields: ['vaccinated', 'adoption_form_url'] },
  { id: 'rescue', label: 'Resgate', fields: [], shelterOnly: true },
  { id: 'review', label: 'Revisão', fields: [] },
];

const SPECIES_OPTIONS = [
  { value: 'dog', label: 'Cachorro' }, { value: 'cat', label: 'Gato' }, { value: 'rabbit', label: 'Coelho' },
  { value: 'bird', label: 'Pássaro' }, { value: 'other', label: 'Outro' },
];
const SIZE_OPTIONS = [
  { value: 'mini', label: 'Mini' }, { value: 'small', label: 'Pequeno' }, { value: 'medium', label: 'Médio' },
  { value: 'large', label: 'Grande' }, { value: 'giant', label: 'Gigante' },
];
const AGE_OPTIONS = [{ value: 'puppy', label: 'Filhote' }, { value: 'adult', label: 'Adulto' }, { value: 'senior', label: 'Idoso' }];
const GENDER_OPTIONS = [{ value: 'male', label: 'Macho' }, { value: 'female', label: 'Fêmea' }];
const VACCINATED_OPTIONS = [{ value: 'yes', label: 'Vacinado' }, { value: 'partial', label: 'Parcialmente' }, { value: 'no', label: 'Não vacinado' }];
const CHECKS = [
  { field: 'neutered', label: 'Castrado' }, { field: 'dewormed', label: 'Vermifugado' },
  { field: 'needs_yard', label: 'Precisa de pátio' }, { field: 'needs_screened_apt', label: 'Precisa de tela de proteção' },
];
const COMPANY = [
  { field: 'good_with_kids', label: 'crianças' }, { field: 'good_with_dogs', label: 'outros cães' }, { field: 'good_with_cats', label: 'gatos' },
];
const COMPANY_ANSWERS = [{ value: true, label: 'Sim' }, { value: false, label: 'Não' }, { value: null, label: 'Não sei' }];

const SPECIES_LABEL = Object.fromEntries(SPECIES_OPTIONS.map((o) => [o.value, o.label]));
const SIZE_LABEL = Object.fromEntries(SIZE_OPTIONS.map((o) => [o.value, o.label]));
const AGE_LABEL = Object.fromEntries(AGE_OPTIONS.map((o) => [o.value, o.label]));
const GENDER_LABEL = Object.fromEntries(GENDER_OPTIONS.map((o) => [o.value, o.label]));
const VACCINATED_LABEL = Object.fromEntries(VACCINATED_OPTIONS.map((o) => [o.value, o.label]));

// Sugestões de raça mais comuns por espécie — atalhos rápidos no mesmo formato
// (chips) de espécie/porte/idade/sexo. O campo de texto continua livre para
// qualquer outra raça. "SRD" = sem raça definida (vira-lata).
const BREED_SUGGESTIONS = {
  dog: ['SRD', 'Labrador', 'Poodle', 'Pinscher', 'Shih Tzu', 'Golden Retriever', 'Bulldog', 'Pastor Alemão'],
  cat: ['SRD', 'Siamês', 'Persa', 'Angorá', 'Maine Coon'],
  rabbit: ['SRD', 'Mini Lop', 'Angorá', 'Rex'],
  bird: ['Calopsita', 'Periquito', 'Canário'],
  other: [],
};

function OptionChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={(e) => { e.preventDefault(); onClick(e); }}
      className={cn(
        'rounded-full px-4 py-2 text-[13px] font-bold transition-colors',
        active ? 'border-2 border-primary bg-primary/[0.08] text-[hsl(14,55%,26%)]' : 'border-2 border-border bg-card text-foreground/75 hover:border-primary/40',
      )}
    >
      {children}
    </button>
  );
}

export default function CreatePet() {
  const navigate = useNavigate();
  const { petId } = useParams();
  const isEditing = Boolean(petId);
  const { user, userProfile } = useAuth();
  const { data: existingPet, isLoading: loadingPet } = usePet(petId);
  const permissions = usePetPermissions(existingPet);
  const createPet = useCreatePet();
  const updatePet = useUpdatePet();
  const { data: myClubs = [] } = useMyClubs();
  const adminClubs = myClubs.filter((c) => c.my_role === 'admin');
  const [ownerId, setOwnerId] = useState('me');
  const [photos, setPhotos] = useState([]);
  const [adoptionForm, setAdoptionForm] = useState({ fields: [] });
  const [uploading, setUploading] = useState(false);
  const [step, setStep] = useState(0);

  // Hooks de classe dos wrappers. Devem ficar ANTES dos early-returns.
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-2xl space-y-6 px-5 pb-24 pt-6');

  const { register, handleSubmit, setValue, watch, reset, trigger, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      neutered: false, dewormed: false, needs_yard: false,
      needs_screened_apt: false, good_with_kids: null,
      good_with_dogs: null, good_with_cats: null,
      city: userProfile?.city || '', state: userProfile?.state || '',
    },
  });

  const form = watch();
  const steps = STEPS.filter((s) => !s.shelterOnly || ownerId !== 'me');
  const current = steps[step].id;

  useEffect(() => {
    if (!existingPet) return;
    reset({
      title: existingPet.title || '',
      name: existingPet.name || '',
      species: existingPet.species,
      size: existingPet.size,
      age_group: existingPet.age_group,
      gender: existingPet.gender,
      breed: existingPet.breed || '',
      description: existingPet.description || '',
      vaccinated: existingPet.vaccinated,
      neutered: Boolean(existingPet.neutered),
      dewormed: Boolean(existingPet.dewormed),
      needs_yard: Boolean(existingPet.needs_yard),
      needs_screened_apt: Boolean(existingPet.needs_screened_apt),
      good_with_kids: existingPet.good_with_kids ?? null,
      good_with_dogs: existingPet.good_with_dogs ?? null,
      good_with_cats: existingPet.good_with_cats ?? null,
      health_notes: existingPet.health_notes || '',
      adoption_requirements: existingPet.adoption_requirements || '',
      adoption_form_url: existingPet.adoption_form_url || '',
      city: existingPet.city || '',
      state: existingPet.state || '',
      // Cadastro de resgate / operacional interno (carrega para edição).
      // rescue_number é read-only (atribuído automaticamente); carregado só
      // para exibição — não está no schema, então não é reenviado no update.
      rescue_number: existingPet.rescue_number || '',
      rescue_name: existingPet.rescue_name || '',
      rescue_date: existingPet.rescue_date || '',
      rescue_by_uid: existingPet.rescue_by_uid || '',
      rescue_responsible_name: existingPet.rescue_responsible_name || '',
      rescue_address: existingPet.rescue_address || '',
      rescue_city: existingPet.rescue_city || '',
      rescue_state: existingPet.rescue_state || '',
      rescue_zip: existingPet.rescue_zip || '',
      rescue_lat: existingPet.rescue_lat ?? '',
      rescue_lng: existingPet.rescue_lng ?? '',
      intake_type: existingPet.intake_type || '',
      asilomar_status: existingPet.asilomar_status || '',
      microchip: existingPet.microchip || existingPet.microchip_id || '',
      rescue_notes: existingPet.rescue_notes || '',
      birth_date: existingPet.birth_date || '',
      current_location: existingPet.current_location || '',
      current_location_notes: existingPet.current_location_notes || '',
      legal_process_number: existingPet.legal_process_number || '',
      observations: existingPet.observations || '',
    });
    setPhotos(existingPet.photos || []);
    setAdoptionForm(normalizeForm(existingPet.adoption_form));
    setOwnerId(existingPet.owner_type === 'organization' ? existingPet.owner_id : 'me');
  }, [existingPet, reset]);

  async function handlePhotoUpload(e) {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(
        files.map((f) => uploadImage(f, { uid: user.uid, folder: 'pets' }))
      );
      const urls = uploaded
        .map((file) => (typeof file === 'string' ? file : file?.url))
        .filter(Boolean);
      if (urls.length === 0) throw new Error('Nenhuma URL de imagem retornada.');
      setPhotos((prev) => [...prev, ...urls].slice(0, 6));
    } catch {
      toast.error('Erro ao fazer upload das fotos.');
    } finally {
      setUploading(false);
    }
  }

  async function goNext() {
    if (current === 'photos' && photos.length === 0) { toast.error('Adicione pelo menos uma foto.'); return; }
    const { fields } = steps[step];
    if (fields.length > 0 && !(await trigger(fields))) {
      toast.error('Falta preencher algo nesta etapa. Veja os avisos em vermelho.');
      return;
    }
    setStep(step + 1);
    window.scrollTo({ top: 0 });
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 0));
  }

  async function onSubmit(rawData) {
    if (photos.length === 0) { toast.error('Adicione pelo menos uma foto.'); return; }
    // O Firestore desta app não ignora `undefined` (getFirestore sem
    // ignoreUndefinedProperties) — remover chaves undefined evita erro no
    // create e evita apagar campos no update.
    const data = Object.fromEntries(
      Object.entries(rawData).filter(([, v]) => v !== undefined),
    );
    const cleanForm = normalizeForm(adoptionForm);
    try {
      if (isEditing) {
        await updatePet.mutateAsync({ petId, updates: { ...data, photos, adoption_form: cleanForm } });
        toast.success('Pet atualizado com sucesso!');
        navigate(`/pets/${petId}`);
        return;
      }
      const isOrg = ownerId !== 'me';
      const newPetId = await createPet.mutateAsync({
        ...data,
        photos,
        adoption_form: cleanForm,
        owner_id: isOrg ? ownerId : user.uid,
        owner_type: isOrg ? 'organization' : 'user',
      });
      // Pet de abrigo: atribui o número de resgate sequencial (C-00001/26),
      // atômico por abrigo/espécie/ano. Não bloqueia o sucesso do cadastro.
      if (isOrg) {
        try {
          await assignRescueNumber(newPetId, {
            clubId: ownerId,
            species: data.species,
            actor: { uid: user.uid, email: user.email, isPlatformAdmin: userProfile?.role === 'platform_admin' },
            date: data.rescue_date || undefined,
          });
        } catch (err) {
          logger.warn('[CreatePet] assignRescueNumber falhou (não bloqueante):', err);
        }
      }
      toast.success('Pet cadastrado com sucesso!');
      navigate(`/pets/${newPetId}`);
    } catch {
      toast.error(isEditing ? 'Erro ao atualizar pet. Tente novamente.' : 'Erro ao cadastrar pet. Tente novamente.');
    }
  }

  // Guard de edição: se o usuário não tem permissão, redireciona de volta
  // para a página do pet com mensagem explicativa. Defesa na rota — as regras
  // do Firestore e a camada de service também bloqueiam, mas aqui evitamos
  // o usuário preencher um formulário que vai falhar no salvamento.
  const editingPermissions = useMemo(
    () => (isEditing && existingPet ? permissions : { canEdit: true, canDelete: true, reason: null }),
    [isEditing, existingPet, permissions],
  );
  useEffect(() => {
    if (!isEditing) return;
    if (!existingPet) return;
    if (!editingPermissions.canEdit) {
      toast.error(editingPermissions.reason || 'Você não tem permissão para editar este pet.');
      navigate(`/pets/${petId}`, { replace: true });
    }
  }, [isEditing, existingPet, editingPermissions, navigate, petId]);

  if (isEditing && loadingPet) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>;
  }

  const isLastStep = current === 'review';
  const submitting = createPet.isPending || updatePet.isPending || uploading;
  const activeChecks = [
    ...CHECKS.filter((c) => form[c.field]).map((c) => c.label),
    ...COMPANY.filter((c) => typeof form[c.field] === 'boolean').map((c) => `${form[c.field] ? 'Convive' : 'Não convive'} bem com ${c.label}`),
  ];

  // Item 5: se o pet está vinculado a uma organização (ou o responsável é admin
  // de alguma), o formulário de doação/adoção pode ser herdado do link padrão
  // dessa organização.
  const selectedClub = ownerId !== 'me' ? myClubs.find((c) => c.id === ownerId) : null;
  const inheritableFormUrl = selectedClub?.donation_link
    || (adminClubs.find((c) => c.donation_link)?.donation_link ?? '');

  return (
    <div className={wrapperClass}>
      <PageHero
        eyebrow="Pets"
        title={isEditing ? 'Editar Pet' : 'Cadastrar Pet para Adoção'}
        description="Leva menos de 2 minutos. Capriche nas fotos e na descrição: elas ajudam a encontrar o lar certo."
        actions={
          <Button type="button" variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Voltar
          </Button>
        }
      />

      {!isEditing && adminClubs.length > 0 && (
        <FormField label="Cadastrar em nome de" helper="Selecione o abrigo responsável por este pet." className="mb-5">
          <Select value={ownerId} onValueChange={(id) => { setOwnerId(id); setStep(0); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="me">Eu mesmo</SelectItem>
              {adminClubs.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )}

      {/* Barra de progresso segmentada */}
      <div className="mb-2 flex gap-1.5" aria-hidden="true">
        {steps.map((s, i) => (
          <div key={s.id} className={cn('h-1.5 flex-1 rounded-full', i <= step ? 'bg-primary' : 'bg-secondary')} />
        ))}
      </div>
      <p className="mb-3 text-xs font-semibold text-muted-foreground" aria-live="polite">
        Etapa {step + 1} de {steps.length}: {steps[step].label}
      </p>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="rounded-[1.5rem] border border-white bg-card p-6 shadow-[0_24px_60px_-32px_hsl(20_40%_20%/0.4)]">

          {current === 'photos' && (
            <>
              <h2 className="mb-1 font-['Sora'] text-base font-bold text-foreground">Fotos do pet</h2>
              <p className="mb-4 text-xs text-muted-foreground">Adicione até 6 fotos. A primeira será a capa do anúncio.</p>
              <div className="flex flex-wrap gap-2.5">
                {photos.map((url, i) => (
                  <div key={i} className="relative h-[84px] w-[84px] overflow-hidden rounded-2xl border border-border">
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/50 text-xs text-white">×</button>
                  </div>
                ))}
                {photos.length < 6 && (
                  <label className="flex h-[84px] w-[84px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border bg-secondary/40 text-muted-foreground transition-colors hover:border-primary/60">
                    <Upload className="h-[22px] w-[22px]" />
                    <span className="text-[10.5px] font-semibold">Foto</span>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoUpload} disabled={uploading} />
                  </label>
                )}
              </div>
              {uploading && <p className="mt-2 text-sm text-muted-foreground">Enviando fotos...</p>}
            </>
          )}

          {current === 'about' && (
            <>
              <h2 className="mb-4 font-['Sora'] text-base font-bold text-foreground">Sobre o pet</h2>
              <div className="space-y-3.5">
                <FormField
                  label="Título do anúncio"
                  htmlFor="title"
                  error={errors.title?.message}
                  required
                >
                  <Input id="title" {...register('title')} placeholder="Ex: Labrador dócil para adoção" />
                </FormField>
                <FormField
                  label="Nome do animal (opcional)"
                  htmlFor="name"
                  helper="Caso ainda não tenha um nome definido, deixe em branco."
                >
                  <Input id="name" {...register('name')} placeholder="Nome" />
                </FormField>
                <div className="space-y-2">
                  <Label>Espécie</Label>
                  <div className="flex flex-wrap gap-2">
                    {SPECIES_OPTIONS.map((o) => (
                      <OptionChip key={o.value} active={form.species === o.value} onClick={() => setValue('species', o.value, { shouldValidate: true })}>{o.label}</OptionChip>
                    ))}
                  </div>
                  {errors.species && <p className="text-xs text-destructive">Selecione a espécie</p>}
                </div>
                <div className="space-y-2">
                  <Label>Porte</Label>
                  <div className="flex flex-wrap gap-2">
                    {SIZE_OPTIONS.map((o) => (
                      <OptionChip key={o.value} active={form.size === o.value} onClick={() => setValue('size', o.value, { shouldValidate: true })}>{o.label}</OptionChip>
                    ))}
                  </div>
                  {errors.size && <p className="text-xs text-destructive">Selecione o porte</p>}
                </div>
                <div className="space-y-2">
                  <Label>Faixa etária</Label>
                  <div className="flex flex-wrap gap-2">
                    {AGE_OPTIONS.map((o) => (
                      <OptionChip key={o.value} active={form.age_group === o.value} onClick={() => setValue('age_group', o.value, { shouldValidate: true })}>{o.label}</OptionChip>
                    ))}
                  </div>
                  {errors.age_group && <p className="text-xs text-destructive">Selecione a faixa etária</p>}
                </div>
                <div className="space-y-2">
                  <Label>Sexo</Label>
                  <div className="flex flex-wrap gap-2">
                    {GENDER_OPTIONS.map((o) => (
                      <OptionChip key={o.value} active={form.gender === o.value} onClick={() => setValue('gender', o.value, { shouldValidate: true })}>{o.label}</OptionChip>
                    ))}
                  </div>
                  {errors.gender && <p className="text-xs text-destructive">Selecione o sexo</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="breed">Raça (opcional)</Label>
                  {(BREED_SUGGESTIONS[form.species] || []).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {BREED_SUGGESTIONS[form.species].map((b) => (
                        <OptionChip
                          key={b}
                          active={form.breed === b}
                          onClick={() => setValue('breed', form.breed === b ? '' : b, { shouldValidate: true })}
                        >
                          {b}
                        </OptionChip>
                      ))}
                    </div>
                  )}
                  <Input id="breed" {...register('breed')} placeholder="Ex: SRD, Labrador ou outra raça..." />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="description">Conte sobre o pet (opcional)</Label>
                  <Textarea
                    id="description"
                    {...register('description')}
                    placeholder="Como ele é no dia a dia, do que gosta, a história dele..."
                    rows={4}
                    maxLength={3000}
                  />
                  <p className="text-xs text-muted-foreground">É o que mais ajuda a família a se decidir.</p>
                </div>
                <div className="grid grid-cols-[2fr,1fr] gap-2.5">
                  <FormField
                    label="Cidade"
                    htmlFor="city"
                    error={errors.city?.message}
                    required
                  >
                    <Input id="city" {...register('city')} />
                  </FormField>
                  <FormField
                    label="Estado"
                    htmlFor="state"
                    error={errors.state?.message}
                    required
                  >
                    <Input id="state" {...register('state')} maxLength={2} placeholder="SP" />
                  </FormField>
                </div>
              </div>
            </>
          )}

          {current === 'health' && (
            <>
              <h2 className="mb-4 font-['Sora'] text-base font-bold text-foreground">Saúde e requisitos</h2>
              <div className="space-y-3.5">
                <div className="space-y-2">
                  <Label>Vacinação</Label>
                  <div className="flex flex-wrap gap-2">
                    {VACCINATED_OPTIONS.map((o) => (
                      <OptionChip key={o.value} active={form.vaccinated === o.value} onClick={() => setValue('vaccinated', o.value, { shouldValidate: true })}>{o.label}</OptionChip>
                    ))}
                  </div>
                  {errors.vaccinated && <p className="text-xs text-destructive">Selecione o status de vacinação</p>}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CHECKS.map(({ field, label }) => (
                    <label
                      key={field}
                      className="flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 border-border bg-card px-3 py-2.5 text-left text-[12.5px] font-semibold text-foreground/85"
                    >
                      <Checkbox
                        checked={Boolean(form[field])}
                        onCheckedChange={(checked) => setValue(field, checked)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <fieldset className="space-y-2.5">
                  <legend className="text-sm font-medium">Convive bem com...</legend>
                  {COMPANY.map(({ field, label }) => (
                    <div key={field} className="flex flex-wrap items-center justify-between gap-2" role="group" aria-label={`Convive bem com ${label}?`}>
                      <span className="text-[13px] text-foreground/85">{label}</span>
                      <div className="flex gap-1.5">
                        {COMPANY_ANSWERS.map((a) => (
                          <OptionChip key={a.label} active={form[field] === a.value} onClick={() => setValue(field, a.value)}>{a.label}</OptionChip>
                        ))}
                      </div>
                    </div>
                  ))}
                </fieldset>
                <div className="space-y-1.5">
                  <Label htmlFor="health_notes">Observações de saúde</Label>
                  <Textarea id="health_notes" {...register('health_notes')} placeholder="Condições especiais, medicamentos, histórico..." rows={3} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adoption_requirements">Requisitos para adoção</Label>
                  <Textarea id="adoption_requirements" {...register('adoption_requirements')} placeholder="O que você espera do adotante..." rows={3} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adoption_form_url">Formulário de doação/adoção (opcional)</Label>
                  <Input
                    id="adoption_form_url"
                    type="url"
                    inputMode="url"
                    {...register('adoption_form_url')}
                    placeholder="https://... (Google Forms, PDF, etc.)"
                  />
                  {errors.adoption_form_url && <p className="text-xs text-destructive">{errors.adoption_form_url.message}</p>}
                  {inheritableFormUrl && form.adoption_form_url !== inheritableFormUrl && (
                    <button
                      type="button"
                      onClick={() => setValue('adoption_form_url', inheritableFormUrl, { shouldValidate: true })}
                      className="text-xs font-semibold text-primary underline"
                    >
                      Usar o formulário padrão do abrigo
                    </button>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Cole o link de um formulário externo. Interessados poderão abri-lo a partir do perfil do pet.
                  </p>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-border bg-secondary/20 p-3.5">
                  <div>
                    <Label>Formulário de adoção na plataforma (opcional)</Label>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Monte um formulário aqui mesmo. Quando alguém demonstrar interesse,
                      responderá estas perguntas — as respostas aparecem no painel de interessados.
                    </p>
                  </div>
                  <AdoptionFormBuilder value={adoptionForm} onChange={setAdoptionForm} />
                </div>
              </div>
            </>
          )}

          {current === 'rescue' && (
          <RescueStep form={form} setValue={setValue} />
        )}

        {current === 'review' && (
            <>
              <h2 className="mb-4 font-['Sora'] text-base font-bold text-foreground">Revisão</h2>
              <div className="mb-4 flex gap-3.5">
                <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(var(--highlight))_100%)]">
                  {photos[0] ? <img src={photos[0]} alt="" className="h-full w-full object-cover" /> : <PawPrint className="h-6 w-6 text-white/50" />}
                </div>
                <div className="min-w-0">
                  <div className="font-['Sora'] text-[15px] font-bold text-foreground">{form.title}</div>
                  <div className="mt-0.5 text-[12.5px] text-muted-foreground">{form.city}, {form.state}</div>
                </div>
              </div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {[SPECIES_LABEL[form.species], SIZE_LABEL[form.size], AGE_LABEL[form.age_group], GENDER_LABEL[form.gender], VACCINATED_LABEL[form.vaccinated]]
                  .filter(Boolean).map((label) => (
                    <span key={label} className="rounded-full bg-secondary px-3 py-1 text-[11.5px] font-bold text-secondary-foreground">{label}</span>
                  ))}
              </div>
              {activeChecks.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {activeChecks.map((label) => (
                    <span key={label} className="rounded-full bg-accent/[0.12] px-3 py-1 text-[11.5px] font-bold text-accent">{label}</span>
                  ))}
                </div>
              )}
              {form.description && (
                <p className="mb-4 whitespace-pre-line text-[13.5px] leading-relaxed text-foreground/85">{form.description}</p>
              )}
              {form.health_notes && (
                <div className="mb-2.5 rounded-2xl border border-highlight/35 bg-highlight/[0.12] p-3.5 text-[12.5px] leading-relaxed text-[hsl(30,60%,26%)]">
                  <strong>Saúde:</strong> {form.health_notes}
                </div>
              )}
              {form.adoption_requirements && (
                <div className="rounded-2xl border border-accent/30 bg-accent/10 p-3.5 text-[12.5px] leading-relaxed text-[hsl(86,40%,20%)]">
                  <strong>Requisitos:</strong> {form.adoption_requirements}
                </div>
              )}
            </>
          )}

          <div className="mt-6 flex gap-2.5">
            {step > 0 && (
              <Button type="button" variant="outline" onClick={goBack} className="flex-1">Voltar</Button>
            )}
            {/* Sem as chaves, o clique em Continuar virava envio e pulava a revisão. */}
            {isLastStep ? (
              <Button key="submit" type="submit" disabled={submitting} className="flex-1">
                {isEditing
                  ? (updatePet.isPending ? 'Salvando...' : 'Salvar alterações')
                  : (createPet.isPending ? 'Cadastrando...' : 'Cadastrar Pet')}
              </Button>
            ) : (
              <Button key="next" type="button" onClick={goNext} className="flex-1">Continuar</Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
