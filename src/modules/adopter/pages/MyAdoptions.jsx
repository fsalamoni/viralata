/**
 * "Minhas adoções" (`/meu-painel`): o que a pessoa precisa responder, os pedidos
 * a abrigos e a tutores e os pets favoritos, tudo na mesma página.
 */
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import { Seo } from '@/components/Seo';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { PushToggle } from '@/modules/notifications/components/PushToggle';
import PetCard from '@/modules/pets/components/PetCard';
import { useFavoritePets } from '@/modules/pets/hooks/useFavorites';
import { MyRequests } from '../components/MyRequests';
import { useFollowUps, useMyRequests } from '../hooks/useMyRequests';

/** O que a pessoa precisa responder agora ou nos próximos 30 dias. */
function FollowUps({ items }) {
  return (
    <section className="rounded-2xl border border-primary/40 bg-primary/5 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-base font-bold">
        <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />Conte como seu pet está
      </h2>
      <ul className="mt-2 divide-y divide-border">
        {items.map((s) => (
          <li key={s.key}>
            <Link to={s.to} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm hover:text-primary">
              <span className="min-w-0">
                <span className="block font-medium">{s.petName}: {s.title.toLowerCase()}</span>
                <span className="block text-muted-foreground">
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

export default function MyAdoptions() {
  const { user } = useAuth();
  const { hash } = useLocation();
  const { requests, queries } = useMyRequests(user?.uid);
  const { data: followUps = [] } = useFollowUps(user?.uid);
  const { pets: favorites, isLoading: favoritesLoading } = useFavoritePets();
  const ready = !favoritesLoading && !queries.some((q) => q.isLoading);

  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [ready, hash]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 pb-12 sm:px-6" data-testid="my-adoptions">
      <Seo title="Minhas adoções — Viralata" description="Seus pedidos de adoção e os pets que você guardou." />
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Minhas adoções</h1>
        <p className="mt-1 text-muted-foreground">Seus pedidos e os pets que você guardou.</p>
      </header>

      {followUps.length > 0 && <FollowUps items={followUps} />}
      {requests.length > 0 && <PushToggle uid={user?.uid} invite />}

      <section aria-labelledby="pedidos-titulo" className="space-y-3">
        <h2 id="pedidos-titulo" className="text-lg font-bold">Pedidos</h2>
        <MyRequests requests={requests} queries={queries} />
      </section>

      <section id="favoritos" aria-labelledby="favoritos-titulo" className="scroll-mt-24 space-y-3">
        <h2 id="favoritos-titulo" className="text-lg font-bold">Favoritos</h2>
        {favoritesLoading && <Skeleton className="h-40 rounded-2xl" />}
        {!favoritesLoading && favorites.length === 0 && (
          <p className="text-muted-foreground">Toque no coração de um pet para guardá-lo aqui.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((pet) => <PetCard key={pet.id} pet={pet} />)}
        </div>
      </section>
    </div>
  );
}
