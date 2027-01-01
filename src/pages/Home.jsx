/**
 * @fileoverview Página inicial pública (rota /).
 *
 * Só mostra o que existe na plataforma: pets disponíveis, quantos são e as
 * próximas feiras de adoção. Sem dado, a seção some em vez de exibir número inventado.
 * Quem já entrou na conta vai direto para a tela do seu acesso.
 */
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight, Building2, Cat, ClipboardList, Dog, Heart, MessageCircle, PawPrint, Rabbit,
} from 'lucide-react';
import EventCard from '@/components/EventCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import BrandMark from '@/components/BrandMark';
import Seo from '@/components/Seo';
import PersonaEntryGrid from '@/components/PersonaEntryGrid';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useAppearance, usePreviewPage, useSiteText } from '@/core/lib/appearanceStore';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { cn } from '@/core/lib/utils';
import { useActivePersona } from '@/core/hooks/useActivePersona';
import { personaHome } from '@/core/domain/personas';
import { GoToMyPlace } from '@/components/nav/PlaceNav';
import { usePlacesEnabled } from '@/core/hooks/usePlaces';
import PetCard from '@/modules/pets/components/PetCard';
import { useAvailablePets, useAvailablePetsCount } from '@/modules/pets/hooks/usePets';
import { useUpcomingPublicExhibitions } from '@/modules/shelter/hooks/usePublicExhibitions';

const SPECIES = [
  { value: 'dog', label: 'Cães', icon: Dog },
  { value: 'cat', label: 'Gatos', icon: Cat },
  { value: 'rabbit', label: 'Coelhos', icon: Rabbit },
];

const STEP_ICONS = [PawPrint, ClipboardList, MessageCircle, Heart];

const FOOTER_LINKS = [
  { to: '/termos', label: 'Termos de uso' },
  { to: '/politica-privacidade', label: 'Privacidade' },
  { to: '/legislacao', label: 'Legislação animal' },
];

const JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Viralata',
  description: 'Plataforma gratuita de adoção responsável de pets',
  url: 'https://viralata.web.app',
});

function PageSkeleton() {
  return (
    <div className="arena-page mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-10 w-40" />
      <Skeleton className="h-64 w-full rounded-3xl" />
    </div>
  );
}

/** Quem já tem conta aberta não precisa passar pela página de apresentação. */
function GoToMyHome() {
  const { active, isLoading } = useActivePersona();
  if (isLoading) return <PageSkeleton />;
  return <Navigate to={personaHome(active)} replace />;
}

function SectionTitle({ title, to, action }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">{title}</h2>
      {to && (
        <Button asChild variant="ghost" size="sm">
          <Link to={to}>{action}<ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" /></Link>
        </Button>
      )}
    </div>
  );
}

function PetsWaiting() {
  const t = useSiteText();
  const { data: pets = [], isLoading } = useAvailablePets({ limitCount: 8 });
  if (!isLoading && pets.length === 0) return null;
  return (
    <section className="space-y-4" data-testid="home-pets">
      <SectionTitle title={t('home.pets')} to="/feed" action="Ver todos" />
      <div className="grid grid-cols-2 gap-3 max-lg:[&>*:nth-child(n+5)]:hidden sm:gap-4 lg:grid-cols-4">
        {isLoading
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64 w-full rounded-3xl" />)
          : pets.map((pet) => <PetCard key={pet.id} pet={pet} showFavorite={false} />)}
      </div>
    </section>
  );
}

function NextFairs() {
  const t = useSiteText();
  const { data: fairs = [] } = useUpcomingPublicExhibitions();
  if (fairs.length === 0) return null;
  return (
    <section className="space-y-4" data-testid="home-exhibitions">
      <SectionTitle title={t('home.feiras')} to="/eventos" action="Ver agenda" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fairs.slice(0, 3).map((f) => (
          <EventCard key={f.id} to={`/vitrines/${f.id}`} title={f.title} start={f.datetime_start} end={f.datetime_end} place={f.location} by={f.shelter_name} />
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const t = useSiteText();
  return (
    <section className="space-y-6">
      <SectionTitle title={t('home.passos')} />
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEP_ICONS.map((Icon, i) => (
          <li key={i} className="arena-panel flex gap-4 rounded-2xl p-5 sm:block">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-bold text-foreground sm:mt-3">{i + 1}. {t(`home.passo${i + 1}`)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`home.passo${i + 1}_frase`)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const SECTIONS = { pets: PetsWaiting, entries: PersonaEntryGrid, fairs: NextFairs, steps: HowItWorks };

function Landing() {
  const t = useSiteText();
  const { home, images } = useAppearance().appearance;
  const help = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const { data: petCount = 0 } = useAvailablePetsCount();

  return (
    <div className="arena-page mx-auto max-w-6xl px-4 sm:px-6" data-testid="home-page">
      <Seo
        title="Adoção responsável de pets"
        description="Encontre pets para adoção, converse com abrigos e cadastre pets com segurança. Plataforma gratuita."
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />

      <header className="flex h-16 items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <BrandMark className="h-9 w-9">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(var(--highlight))_100%)] text-white">
              <PawPrint className="h-5 w-5" aria-hidden="true" />
            </span>
          </BrandMark>
          <span className="text-lg font-bold text-primary">Viralata</span>
        </span>
        <nav className="flex items-center gap-1" aria-label="Principal">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link to="/organizacoes">Abrigos</Link></Button>
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link to="/eventos">Eventos</Link></Button>
          <Button asChild variant="outline" size="sm"><Link to="/login">Entrar</Link></Button>
        </nav>
      </header>

      <main className="space-y-12 pb-10 pt-2 sm:space-y-16">
        <section className={cn('arena-panel-strong rounded-3xl p-6 sm:p-10', images.home && 'grid items-center gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-10')}>
          <div>
            <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              {t('home.titulo')}
            </h1>
            <p className="mt-4 max-w-xl text-base text-white/90 sm:text-lg">
              {t('home.frase')}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/feed">
                  <PawPrint className="mr-1.5 h-5 w-5" aria-hidden="true" />
                  {t('home.botao_pets', petCount > 1 ? `Ver ${petCount.toLocaleString('pt-BR')} pets para adoção` : undefined)}
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15 hover:text-white">
                <Link to="/organizacoes">
                  <Building2 className="mr-1.5 h-5 w-5" aria-hidden="true" />
                  {t('home.botao_abrigos')}
                </Link>
              </Button>
            </div>
            <nav className="mt-6 flex flex-wrap gap-2" aria-label="Pets por espécie">
              {SPECIES.map(({ value, label, icon: Icon }) => (
                <Link
                  key={value}
                  to={`/feed?species=${value}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:bg-white/20"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          {images.home && <img src={images.home} alt="" className="h-48 w-full rounded-2xl object-cover sm:h-64 lg:h-full lg:max-h-96" />}
        </section>

        {home.order.filter((key) => !home.hidden.includes(key)).map((key) => { const Section = SECTIONS[key]; return <Section key={key} />; })}
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border py-6 text-sm text-muted-foreground">
        <p>© {new Date().getFullYear()} Viralata</p>
        <nav className="flex flex-wrap gap-x-5" aria-label="Documentos">
          {[...(help ? [{ to: '/ajuda', label: 'Ajuda' }] : []), ...FOOTER_LINKS].map((l) => (
            <Link key={l.to} to={l.to} className="inline-flex min-h-[44px] items-center hover:text-foreground">{l.label}</Link>
          ))}
        </nav>
      </footer>
    </div>
  );
}

export default function Home() {
  const { isAuthenticated, isLoadingAuth, userProfile } = useAuth();
  const places = usePlacesEnabled();
  const previewing = usePreviewPage();
  if (isLoadingAuth) return <PageSkeleton />;
  if (previewing || !isAuthenticated || !userProfile) return <Landing />;
  return places ? <GoToMyPlace fallback={<PageSkeleton />} /> : <GoToMyHome />;
}
