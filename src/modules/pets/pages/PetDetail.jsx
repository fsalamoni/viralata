/**
 * Gestão do pet (/pets/:petId): situação, interessados, saúde e histórico.
 * Só chega aqui quem pode gerenciar (PetAdminRoute); o público vê /pet/:petId.
 * A aba vai no endereço (`?tab=health`), para os atalhos de outras telas.
 */
import { useRef } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, PawPrint, Pencil, Share2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Seo } from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { cn } from '@/core/lib/utils';
import { parseTimestamp } from '@/core/utils/timestamp';
import { ApplicationsList } from '@/modules/shelter/components/ApplicationsList';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { useApplications } from '@/modules/shelter/hooks/useAdoptionApplications';
import InterestPanel from '../components/InterestPanel';
import PetDetailSkeleton from '../components/PetDetailSkeleton';
import { ErrorState, isOffline } from '@/components/ErrorState';
import PetNotFound from '../components/PetNotFound';
import PetOverview from '../components/PetOverview';
import PetRecords from '../components/PetRecords';
import PetShareCard from '../components/PetShareCard';
import PetTimelineView from '../components/PetTimelineView';
import { PetTransferButton } from '../components/PetTransferDialog';
import { Section } from '../components/PetPublicInfo';
import RatingForm from '../components/RatingForm';
import { STATUS_LABEL, petDisplayName, petNumber, petPhotoUrl, petSummaryLine, waitingInterests } from '../domain/petSummary';
import { photoFocusPosition } from '../domain/photoFocus';
import { usePetShareImage } from '../hooks/usePetShareImage';
import { useCreateRating, useDeletePet, useInterestsByPet, useMyRatingForPet, usePet, useUpdatePet } from '../hooks/usePets';

const STATUS_HINT = {
  available: 'Aparece na busca e recebe pedidos.',
  in_process: 'Saiu da busca. Quem tem o link ainda pode pedir.',
  adopted: 'Saiu da busca. A página mostra que já tem família.',
  unavailable: 'Fora da busca, sem receber pedidos.',
};
const HEALTH = ['health_records', 'medications', 'vet_visits', 'treatments', 'care_log'];
const TABS = [['about', 'Resumo'], ['interests', 'Interessados'], ['health', 'Saúde'], ['history', 'Histórico']];
/** Endereços de quando eram sete abas: avisos antigos ainda apontam para eles. */
const OLD_TABS = { notes: 'about', care: 'health', log: 'history', timeline: 'history' };

export default function PetDetail() {
  const { petId } = useParams();
  const { data: pet, isLoading, error, refetch } = usePet(petId);
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-4xl space-y-5 px-4 py-4 pb-12 sm:px-6');
  if (isLoading) return <PetDetailSkeleton />;
  if (isOffline(error)) return <div className={wrapperClass}><ErrorState title="Não foi possível abrir o pet" description="Confira a internet e tente de novo." onRetry={refetch} /></div>;
  if (!pet) return <PetNotFound />;
  return <div className={wrapperClass} data-testid="pet-admin"><PetAdmin pet={pet} /></div>;
}

function PetAdmin({ pet }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const updatePet = useUpdatePet();
  const deletePet = useDeletePet();
  const { shareFromNode, generating } = usePetShareImage();
  const shareCard = useRef(null);
  const isOrg = pet.owner_type === 'organization';
  const usesApplications = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_ADOPTION_WORKFLOW) && isOrg;
  const { data: allInterests = [] } = useInterestsByPet(pet.id);
  // Cadastros antigos podem ter o próprio responsável na lista.
  const interests = allInterests.filter((i) => ![pet.owner_id, user?.uid].includes(i.user_id));
  const { data: applications = [] } = useApplications(usesApplications ? pet.owner_id : null, { petId: pet.id });

  const name = petDisplayName(pet, 'Pet sem nome');
  const photo = petPhotoUrl(pet);
  const publicPath = `/pet/${pet.id}`;
  const status = STATUS_LABEL[pet.status] ? pet.status : 'available';
  const since = parseTimestamp(pet.status_changed_at)?.toLocaleDateString('pt-BR');
  const waiting = waitingInterests(pet, interests)
    + applications.filter((a) => ['applied', 'under_review'].includes(a.status)).length;

  const asked = searchParams.get('tab') || hash.slice(1);
  const wanted = OLD_TABS[asked] || asked;
  const tab = TABS.some(([key]) => key === wanted) ? wanted : 'about';
  const goTo = (key) => setSearchParams({ tab: key }, { replace: true });

  async function changeStatus(next) {
    if (next === pet.status) return;
    try {
      await updatePet.mutateAsync({ petId: pet.id, updates: { status: next } });
      // Sem isto a adoção fica sem dono: o histórico não sabe quem levou o pet.
      const action = next === 'adopted' && {
        label: 'Dizer quem adotou',
        onClick: () => goTo(!isOrg && interests.length > 0 ? 'interests' : 'history'),
      };
      toast.success(`${name}: ${STATUS_LABEL[next].toLowerCase()}.`, action ? { action } : undefined);
    } catch {
      toast.error('Não foi possível mudar a situação. Tente de novo.');
    }
  }

  async function handleDelete() {
    if (!(await confirmDialog({
      title: `Excluir ${name}?`,
      description: 'O cadastro sai do ar e não dá para desfazer. Se ele foi adotado, prefira marcar como Adotado: o histórico fica guardado.',
      confirmLabel: 'Excluir',
    }))) return;
    try {
      await deletePet.mutateAsync(pet.id);
      toast.success('Pet excluído.');
      navigate(back.to, { replace: true });
    } catch {
      toast.error('Não foi possível excluir. Tente de novo.');
    }
  }

  const back = isOrg
    ? { to: `/organizacoes/${pet.owner_id}/admin?tab=animals`, label: 'Pets do abrigo' }
    : { to: '/meus-pets', label: 'Meus pets' };
  const shareUrl = `${window.location.origin}${publicPath}`;

  return (
    <>
      <Seo title={`${name}: gestão`} description={`Cadastro de ${name}.`} />
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to={back.to}><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> {back.label}</Link>
      </Button>

      <header className="rounded-3xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-secondary text-muted-foreground sm:h-24 sm:w-24">
            {photo
              ? <img src={photo} alt={`Foto de ${name}`} className="h-full w-full object-cover" style={{ objectPosition: photoFocusPosition(pet.photo_focus, photo) }} />
              : <PawPrint className="h-8 w-8" aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">{petSummaryLine(pet)}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {[petNumber(pet), pet.rescue_number && `Resgate ${pet.rescue_number}`].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <div className="mt-4" role="group" aria-label="Situação do pet">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(STATUS_LABEL).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={status === key}
                disabled={updatePet.isPending}
                onClick={() => changeStatus(key)}
                className={cn(
                  'min-h-11 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  status === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:border-primary/50',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
            {STATUS_HINT[status]}{since && ` Desde ${since}.`}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          <Button asChild size="sm">
            <Link to={`/pets/${pet.id}/edit`}><Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" /> Editar</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to={publicPath}><ExternalLink className="mr-1.5 h-4 w-4" aria-hidden="true" /> Ver página</Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={generating || !photo}
            title={photo ? undefined : 'Ponha uma foto para gerar a imagem'}
            onClick={() => shareFromNode(shareCard.current, {
              fileName: `${name.toLowerCase().replace(/\s+/g, '-')}.png`,
              title: name,
              text: `Conheça ${name} no Viralata! ${shareUrl}`,
            })}
          >
            <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> {generating ? 'Gerando...' : 'Divulgar'}
          </Button>
          <PetTransferButton pet={pet} />
        </div>
      </header>

      <Tabs value={tab} onValueChange={goTo}>
        <TabsList className="sticky top-16 z-20 flex h-auto w-full gap-1 rounded-2xl border border-border bg-background/95 p-1 backdrop-blur">
          {TABS.map(([key, label]) => (
            <TabsTrigger
              key={key}
              value={key}
              className="min-h-11 min-w-0 flex-auto rounded-xl px-1.5 text-[13px] font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground sm:text-sm"
            >
              {label}
              {key === 'interests' && waiting > 0 && (
                <span className="ml-1 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground">
                  {waiting}<span className="sr-only"> esperando resposta</span>
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="about" className="mt-5 space-y-5">
          <PetOverview pet={pet} />
          <Button variant="ghost" className="text-destructive" disabled={deletePet.isPending} onClick={handleDelete}>
            <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Excluir pet
          </Button>
        </TabsContent>

        <TabsContent value="interests" className="mt-5 space-y-5">
          {pet.adopted_by && <RateAdopter pet={pet} />}
          {usesApplications && (
            <ApplicationsList
              shelterClubId={pet.owner_id}
              petId={pet.id}
              canAdmin
              actor={{ uid: user?.uid, displayName: user?.displayName, email: user?.email }}
            />
          )}
          {usesApplications && interests.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-foreground">Gostaram, mas ainda não pediram</h2>
              <p className="text-sm text-muted-foreground">Chame para conversar e convide para fazer o pedido.</p>
            </div>
          )}
          {(!usesApplications || interests.length > 0) && <InterestPanel pet={pet} interests={interests} canChoose={!usesApplications} />}
        </TabsContent>

        <TabsContent value="health" className="mt-5 space-y-4">
          <p className="text-sm text-muted-foreground">Só vacinas e vermífugos aparecem na página pública.</p>
          {HEALTH.map((kind) => <PetRecords key={kind} pet={pet} kind={kind} />)}
        </TabsContent>

        <TabsContent value="history" className="mt-5 space-y-4">
          <PetRecords
            pet={pet}
            kind="adopters_history"
            onSaved={async (data) => {
              if (pet.status === 'adopted' || data.status !== 'active') return;
              if (await confirmDialog({ title: `Marcar ${name} como adotado?`, description: STATUS_HINT.adopted, confirmLabel: 'Marcar como adotado' })) changeStatus('adopted');
            }}
          />
          <PetRecords
            pet={pet}
            kind="devolutions"
            onSaved={async () => {
              if (pet.status !== 'adopted') return;
              if (await confirmDialog({ title: `${name} volta para adoção?`, description: STATUS_HINT.available, confirmLabel: 'Voltar para a busca' })) changeStatus('available');
            }}
          />
          <Section title="O que aconteceu">
            <PetTimelineView pet={pet} />
          </Section>
        </TabsContent>
      </Tabs>

      {/* Imagem de divulgação: precisa estar na página para virar foto. */}
      <div style={{ position: 'fixed', top: 0, left: '-99999px', pointerEvents: 'none' }} aria-hidden="true">
        <PetShareCard ref={shareCard} pet={pet} shareUrl={shareUrl} />
      </div>
    </>
  );
}

/** Depois da adoção, quem cuidava avalia quem adotou. Uma vez só. */
function RateAdopter({ pet }) {
  const { user } = useAuth();
  const { data: mine, isLoading } = useMyRatingForPet(pet.id, user?.uid);
  const createRating = useCreateRating();
  if (isLoading || mine || pet.adopted_by === user?.uid) return null;
  return (
    <RatingForm
      ratedUid={pet.adopted_by}
      ratedLabel="quem adotou"
      submitting={createRating.isPending}
      onSubmit={async (rating) => {
        try {
          await createRating.mutateAsync({ petId: pet.id, ...rating });
          toast.success('Avaliação enviada. Obrigado!');
        } catch {
          toast.error('Não foi possível enviar a avaliação. Tente de novo.');
        }
      }}
    />
  );
}
