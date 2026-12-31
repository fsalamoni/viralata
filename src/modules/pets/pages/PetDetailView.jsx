/**
 * Página pública do pet (/pet/:petId): o que a família precisa saber para se
 * decidir, sem nada de gestão. Quem cuida do pet usa /pets/:petId (PetDetail).
 */
import React from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Building2, Check, ChevronRight, CircleHelp, FileText, Heart, House, MapPin, MessageCircle, ShieldCheck, UserRound, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { usePublicProfile } from '@/core/hooks/usePublicProfile';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import { ReportButton } from '@/modules/reports/components/ReportButton';
import PartnerBanner from '@/modules/partners/components/PartnerBanner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Seo from '@/components/Seo';
import SocialShare from '@/components/SocialShare';
import { PetFavoriteButton } from '../components/PetFavoriteButton';
import { PetGallery } from '../components/PetGallery';
import { PetSimilar } from '../components/PetSimilar';
import { PetStickyCta } from '../components/PetStickyCta';
import { PetTemperament } from '../components/PetTemperament';
import PetDetailSkeleton from '../components/PetDetailSkeleton';
import PetNotFound from '../components/PetNotFound';
import PublicHealthRecord from '../components/PublicHealthRecord';
import RatingForm from '../components/RatingForm';
import {
  SPECIES_LABEL, isAdoptable, petCare, petDisplayName, petFacts, petHomeNeeds, petPublicPhotos,
} from '../domain/petSummary';
import { useCreateRating, useMyRatingForPet, usePet } from '../hooks/usePets';

const STATUS = {
  available: { label: 'Disponível para adoção', variant: 'success' },
  in_process: { label: 'Em processo de adoção', className: 'bg-highlight text-highlight-foreground' },
  adopted: { label: 'Já foi adotado', variant: 'secondary' },
};

function Section({ title, children }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="mb-3 text-lg font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

const KIND_ICON = { yes: Check, no: X, need: House, unknown: CircleHelp };

/** O ícone acompanha o texto: quem não vê a cor entende igual. */
function CheckList({ items }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map(({ kind, text }) => {
        const Icon = KIND_ICON[kind];
        return (
          <li key={text} className="flex items-start gap-2.5 text-sm text-foreground">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${kind === 'yes' ? 'text-accent' : 'text-muted-foreground'}`} aria-hidden="true" />
            {text}
          </li>
        );
      })}
    </ul>
  );
}

function OwnerCard({ to, photo, name, detail, icon: Icon }) {
  const Wrapper = to ? Link : 'div';
  return (
    <Wrapper
      {...(to ? { to } : {})}
      className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
    >
      <Avatar className="h-12 w-12">
        {photo && <AvatarImage src={photo} alt="" />}
        <AvatarFallback><Icon className="h-5 w-5" aria-hidden="true" /></AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">Quem cuida</p>
        <p className="truncate font-bold text-foreground">{name}</p>
        {detail && <p className="truncate text-xs text-muted-foreground">{detail}</p>}
      </div>
      {to && <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
    </Wrapper>
  );
}

export default function PetDetailView() {
  const { petId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: pet, isLoading } = usePet(petId);
  const isOrg = pet?.owner_type === 'organization';
  const { data: club } = useClub(isOrg ? pet.owner_id : null);
  // O perfil de um tutor só aparece para quem entrou na conta.
  const { data: tutor } = usePublicProfile(!isOrg && user ? pet?.owner_id : null);
  const adoptedByMe = Boolean(user?.uid) && user.uid === pet?.adopted_by && Boolean(pet?.owner_id) && pet.owner_id !== user.uid;
  const { data: myRating, isLoading: loadingRating } = useMyRatingForPet(adoptedByMe ? petId : null, user?.uid);
  const createRating = useCreateRating();
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-6xl space-y-6 px-4 py-4 pb-28 sm:px-6 lg:pb-12');

  if (isLoading) return <PetDetailSkeleton />;
  if (!pet) return <PetNotFound />;

  const name = petDisplayName(pet, 'Pet para adoção');
  const status = STATUS[pet.status || 'available'] || { label: 'Fora da adoção no momento', variant: 'secondary' };
  const adoptable = isAdoptable(pet);
  const needs = petHomeNeeds(pet);
  const place = [pet.city, pet.state].filter(Boolean).join(', ');
  const photos = petPublicPhotos(pet);

  // Sem conta, a própria rota leva para a entrada e traz a pessoa de volta.
  const adopt = () => navigate(`/quero-adotar/${petId}`);
  const chat = () => navigate(`/chat?pet=${petId}`);
  // Quem chegou por um link compartilhado não tem para onde voltar.
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/feed'));

  async function rate({ ratedUid, stars, comment }) {
    try {
      await createRating.mutateAsync({ petId, ratedUid, stars, comment });
      toast.success('Avaliação enviada. Obrigado!');
    } catch {
      toast.error('Não foi possível enviar a avaliação. Tente de novo.');
    }
  }

  return (
    <div className={wrapperClass} data-testid="pet-detail-view">
      <Seo
        title={`${name} para adoção${pet.city ? ` em ${pet.city}` : ''}`}
        description={pet.description?.slice(0, 160) || `${SPECIES_LABEL[pet.species] || 'Pet'} para adoção responsável${place ? ` em ${place}` : ''}.`}
        image={photos[0]}
      />

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={back}>
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Voltar
        </Button>
        <div className="flex items-center gap-2">
          <PetFavoriteButton petId={petId} />
          <SocialShare kind="pet" id={petId} title={name} description={pet.description?.slice(0, 140)} variant="icon" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[11fr_9fr] lg:items-start lg:gap-x-10">
        <PetGallery photos={photos} petName={name} focusMap={pet.photo_focus || {}} className="min-w-0" />

        <div className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1" data-testid="pet-detail-hero">
          <div>
            <Badge variant={status.variant} className={status.className}>{status.label}</Badge>
            <h1 className="mt-2 break-words text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{name}</h1>
            {place && (
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> {place}
              </p>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {petFacts(pet).map(({ label, value }) => (
              <div key={label} className="rounded-2xl bg-secondary/60 px-3.5 py-2.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-bold text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="space-y-2.5" data-testid="pet-cta">
            {adoptable ? (
              <>
                {pet.status === 'in_process' && (
                  <p className="text-sm text-muted-foreground">Já existe um pedido em análise. Você pode enviar o seu também.</p>
                )}
                {/* No celular, as mesmas ações ficam fixas embaixo. */}
                <div className="hidden gap-2.5 sm:flex">
                  <Button size="lg" className="flex-1" onClick={adopt}>
                    <Heart className="mr-2 h-5 w-5" aria-hidden="true" /> Quero adotar
                  </Button>
                  <Button size="lg" variant="outline" onClick={chat}>
                    <MessageCircle className="mr-2 h-5 w-5" aria-hidden="true" /> Conversar
                  </Button>
                </div>
              </>
            ) : (
              <Button asChild size="lg" className="w-full"><Link to="/feed">Ver pets para adoção</Link></Button>
            )}
          </div>

          {isOrg && club && (
            <OwnerCard
              to={`/organizacoes/${club.id}`}
              photo={club.logo_url}
              name={club.name}
              detail={[club.city, club.state].filter(Boolean).join(', ')}
              icon={Building2}
            />
          )}
          {!isOrg && tutor && <OwnerCard photo={tutor.photo_url} name={tutor.platform_name || 'Tutor'} icon={UserRound} />}
        </div>

        <div className="min-w-0 space-y-5 lg:col-start-1">
          {(pet.description || pet.temperament?.length > 0) && (
            <Section title={`Sobre ${name}`}>
              {pet.description && <p className="whitespace-pre-line break-words leading-relaxed text-foreground/90">{pet.description}</p>}
              <PetTemperament traits={pet.temperament} className="mt-3" />
            </Section>
          )}

          <Section title="Saúde">
            <CheckList items={petCare(pet)} />
            {pet.health_notes && <p className="mt-3 whitespace-pre-line text-sm text-foreground/90">{pet.health_notes}</p>}
            {pet.special_needs && (
              <p className="mt-3 whitespace-pre-line rounded-2xl bg-secondary/60 p-3.5 text-sm text-foreground">
                <strong>Precisa de cuidado especial:</strong> {pet.special_needs}
              </p>
            )}
            <PublicHealthRecord petId={petId} />
          </Section>

          {(needs.length > 0 || pet.adoption_requirements || pet.adoption_form_url) && (
            <Section title="A casa certa">
              <CheckList items={needs} />
              {pet.adoption_requirements && <p className="mt-3 whitespace-pre-line text-sm text-foreground/90">{pet.adoption_requirements}</p>}
              {pet.adoption_form_url && (
                <a
                  href={pet.adoption_form_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" /> Formulário que o responsável também pede
                </a>
              )}
            </Section>
          )}

          {adoptedByMe && !loadingRating && !myRating && (
            <RatingForm ratedUid={pet.owner_id} ratedLabel="quem cuidava do pet" onSubmit={rate} submitting={createRating.isPending} />
          )}

          <div className="flex flex-wrap items-center gap-3 rounded-3xl bg-secondary/40 p-5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
              Conheça o pet antes de decidir e desconfie de pedidos de dinheiro adiantado.
            </p>
            <ReportButton type="pet" targetId={petId} targetName={name} excerpt={pet.title} authorId={pet.owner_id} showLabel />
          </div>
        </div>
      </div>

      <PetSimilar ownerId={pet.owner_id} excludePetId={petId} shelter={isOrg} />
      <PartnerBanner position="pet_detail_inline" />

      {adoptable && (
        <PetStickyCta
          primaryAction={{ label: 'Quero adotar', icon: Heart, onClick: adopt }}
          secondaryAction={{ label: 'Conversar com quem cuida', icon: MessageCircle, onClick: chat }}
        />
      )}
    </div>
  );
}
