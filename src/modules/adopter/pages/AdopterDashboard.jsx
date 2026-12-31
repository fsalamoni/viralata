/**
 * "Meu painel" de quem adota: pedidos, acompanhamentos, favoritos e perfil.
 * Rota: `/meu-painel`. Flag: `SHELTER_ADOPTER_DASHBOARD_V1`.
 */
import { Link } from 'react-router-dom';
import {
  ArrowRight, Calendar, CheckCircle2, Clock, Heart, PawPrint, Star, UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useAdopterDashboard } from '@/modules/adopter/hooks/useAdopterDashboard';
import PetCard from '@/modules/pets/components/PetCard';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { plural } from '@/core/utils/plural';

const TILE = 'flex items-center gap-3 rounded-2xl border border-border bg-card p-4 sm:gap-4 sm:p-5';

function MetricCard({ icon: Icon, label, value, sublabel, href }) {
  return (
    <Link to={href} className={`${TILE} transition-colors hover:border-primary/50`}>
      <span className="hidden shrink-0 rounded-full bg-primary/10 p-3 text-primary sm:inline"><Icon className="h-6 w-6" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-2xl font-bold tracking-tight">{value}</span>
        <span className="block text-sm font-medium text-muted-foreground">{label}</span>
        {sublabel && <span className="block text-xs text-muted-foreground">{sublabel}</span>}
      </span>
      <ArrowRight className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
    </Link>
  );
}

/** O que a pessoa precisa responder agora ou nos próximos 30 dias. */
function FollowUps({ items }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-base font-bold">
        <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />Conte como seu pet está
      </h2>
      <ul className="mt-2 divide-y divide-border">
        {items.map((s) => (
          <li key={s.key}>
            <Link to={s.to} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-primary">
              <span className="min-w-0">
                <span className="block truncate font-medium">{s.petName}: {s.title.toLowerCase()}</span>
                <span className="block text-xs text-muted-foreground">
                  {s.state === 'due' ? 'Já pode responder' : `A partir de ${s.dueAt.toLocaleDateString('pt-BR')}`}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AdopterDashboard() {
  const flagEnabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_ADOPTER_DASHBOARD_V1);
  const {
    isLoading, adoptions, profileCompleteness, followUps, favorites, favoritesLoading,
  } = useAdopterDashboard();
  const pct = Math.round(profileCompleteness);

  if (!flagEnabled) {
    return (
      <div className="container mx-auto py-8 px-4 text-center">
        <p className="text-muted-foreground">Painel do adotante em breve.</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto space-y-6 px-4 py-6" data-testid="adopter-dashboard">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
          <Heart className="h-7 w-7 text-primary" aria-hidden="true" />Meu painel
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Seus pedidos de adoção, pets favoritos e perfil.</p>
      </div>

      {followUps.length > 0 && <FollowUps items={followUps} />}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <MetricCard
            icon={Clock}
            label="Pedidos em andamento"
            value={adoptions.approved + adoptions.waiting}
            sublabel={adoptions.approved > 0 ? `${plural(adoptions.approved, 'aprovado')}: combine a entrega` : undefined}
            href="/perfil#adocoes"
          />
          <MetricCard icon={CheckCircle2} label="Adoções concluídas" value={adoptions.concluded} href="/perfil#adocoes" />
          <MetricCard icon={Star} label="Pets favoritos" value={favoritesLoading ? '…' : favorites.length} href="#favoritos" />
          <Link to="/perfil" className={`${TILE} transition-colors hover:border-primary/50`}>
            <span className="hidden shrink-0 rounded-full bg-primary/10 p-3 text-primary sm:inline"><UserCheck className="h-6 w-6" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1 space-y-2">
              <span className="flex justify-between text-sm font-medium">
                <span className="text-muted-foreground">{pct < 100 ? 'Completar perfil' : 'Perfil completo'}</span><span>{pct}%</span>
              </span>
              <Progress value={pct} className="h-2" aria-label={`Perfil ${pct}% completo`} />
            </span>
          </Link>
        </div>
      )}

      <section id="favoritos" className="scroll-mt-24 space-y-3" aria-labelledby="favoritos-titulo">
        <h2 id="favoritos-titulo" className="text-lg font-bold">Pets favoritos</h2>
        {!favoritesLoading && favorites.length === 0 ? (
          <p className="text-sm text-muted-foreground">Toque no coração de um pet para guardá-lo aqui.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((pet) => <PetCard key={pet.id} pet={pet} />)}
          </div>
        )}
        <Button asChild variant="outline" size="sm">
          <Link to="/feed"><PawPrint className="mr-2 h-4 w-4" aria-hidden="true" />Ver pets para adoção</Link>
        </Button>
      </section>
    </div>
  );
}
