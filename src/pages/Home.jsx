/**
 * @fileoverview Página inicial pública (rota /).
 *
 * Só mostra o que existe na plataforma: pets disponíveis, quantos são e as
 * próximas vitrines. Sem dado, a seção some em vez de exibir número inventado.
 * Quem já entrou na conta vai direto para a tela do seu acesso.
 */
import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight, Building2, Calendar, Cat, ClipboardList, Dog, Heart, MapPin, MessageCircle, PawPrint, Rabbit,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import Seo from '@/components/Seo';
import PersonaEntryGrid from '@/components/PersonaEntryGrid';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useActivePersona } from '@/core/hooks/useActivePersona';
import { personaHome } from '@/core/domain/personas';
import PetCard from '@/modules/pets/components/PetCard';
import { useAvailablePets, useAvailablePetsCount } from '@/modules/pets/hooks/usePets';
import { listPublicExhibitions } from '@/modules/shelter/services/exhibitionPublicService';

const SPECIES = [
  { value: 'dog', label: 'Cães', icon: Dog },
  { value: 'cat', label: 'Gatos', icon: Cat },
  { value: 'rabbit', label: 'Coelhos', icon: Rabbit },
];

const STEPS = [
  { icon: PawPrint, title: 'Encontre', desc: 'Veja os pets disponíveis e filtre por espécie, porte, idade e cidade.' },
  { icon: ClipboardList, title: 'Peça para adotar', desc: 'Preencha o pedido e assine o termo pelo próprio site.' },
  { icon: MessageCircle, title: 'Converse', desc: 'O abrigo ou responsável analisa, conversa com você e combina a entrega.' },
  { icon: Heart, title: 'Leve para casa', desc: 'Depois da entrega, você conta ao abrigo como está a adaptação.' },
];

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

function formatDate(value) {
  const d = value?.toDate ? value.toDate() : new Date(value);
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
}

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
  const { data: pets = [], isLoading } = useAvailablePets({ limitCount: 8 });
  if (!isLoading && pets.length === 0) return null;
  return (
    <section className="space-y-4" data-testid="home-pets">
      <SectionTitle title="Esperando por um lar" to="/feed" action="Ver todos" />
      <div className="grid grid-cols-2 gap-3 max-lg:[&>*:nth-child(n+5)]:hidden sm:gap-4 lg:grid-cols-4">
        {isLoading
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64 w-full rounded-3xl" />)
          : pets.map((pet) => <PetCard key={pet.id} pet={pet} showFavorite={false} />)}
      </div>
    </section>
  );
}

function NextExhibitions() {
  const { data: exhibitions = [] } = useQuery({
    queryKey: ['public_exhibitions', 'upcoming'],
    queryFn: () => listPublicExhibitions({ upcomingOnly: true, max: 12 }),
    staleTime: 5 * 60 * 1000,
  });
  if (exhibitions.length === 0) return null;
  // A consulta vem da mais distante para a mais próxima.
  const next = [...exhibitions].reverse().slice(0, 3);
  return (
    <section className="space-y-4" data-testid="home-exhibitions">
      <SectionTitle title="Próximas vitrines de adoção" to="/eventos" action="Ver agenda" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {next.map((ex) => (
          <Link key={ex.id} to={`/vitrines/${ex.id}`} className="arena-panel block space-y-2 rounded-2xl p-5 transition hover:border-primary/50">
            <h3 className="line-clamp-2 font-bold text-foreground">{ex.title || 'Vitrine de adoção'}</h3>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {formatDate(ex.datetime_start)}
            </p>
            {ex.location && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{ex.location}</span>
              </p>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}

function Landing() {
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
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(var(--highlight))_100%)] text-white">
            <PawPrint className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="arena-heading text-lg font-bold">Viralata</span>
        </span>
        <nav className="flex items-center gap-1" aria-label="Principal">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link to="/organizacoes">Abrigos</Link></Button>
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link to="/eventos">Eventos</Link></Button>
          <Button asChild variant="outline" size="sm"><Link to="/login">Entrar</Link></Button>
        </nav>
      </header>

      <main className="space-y-12 pb-10 pt-2 sm:space-y-16">
        <section className="arena-panel-strong rounded-3xl p-6 sm:p-10">
          <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Adoção responsável começa aqui.
          </h1>
          <p className="mt-4 max-w-xl text-base text-white/90 sm:text-lg">
            Conheça pets que precisam de uma família, peça para adotar e converse com quem cuida deles. É gratuito.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link to="/feed">
                <PawPrint className="mr-1.5 h-5 w-5" aria-hidden="true" />
                {petCount > 1 ? `Ver ${petCount.toLocaleString('pt-BR')} pets para adoção` : 'Ver pets para adoção'}
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15 hover:text-white">
              <Link to="/organizacoes">
                <Building2 className="mr-1.5 h-5 w-5" aria-hidden="true" />
                Conhecer abrigos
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
        </section>

        <PetsWaiting />

        <PersonaEntryGrid />

        <NextExhibitions />

        <section className="space-y-6">
          <SectionTitle title="Como funciona a adoção" />
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, desc }, i) => (
              <li key={title} className="arena-panel flex gap-4 rounded-2xl p-5 sm:block">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-bold text-foreground sm:mt-3">{i + 1}. {title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border py-6 text-sm text-muted-foreground">
        <p>© {new Date().getFullYear()} Viralata</p>
        <nav className="flex flex-wrap gap-x-5" aria-label="Documentos">
          {FOOTER_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="inline-flex min-h-[44px] items-center hover:text-foreground">{l.label}</Link>
          ))}
        </nav>
      </footer>
    </div>
  );
}

export default function Home() {
  const { isAuthenticated, isLoadingAuth, userProfile } = useAuth();
  if (isLoadingAuth) return <PageSkeleton />;
  return isAuthenticated && userProfile ? <GoToMyHome /> : <Landing />;
}
