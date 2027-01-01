/**
 * Coração de favoritar: usado no cartão e na página do pet.
 * Sem login, leva à entrada e volta para a mesma página.
 */
import { Heart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAdoption } from '@/core/hooks/useAdoption';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import { useFavoriteIds, useToggleFavorite } from '../hooks/useFavorites';

export function PetFavoriteButton({ petId, className }) {
  const { user } = useAuth();
  const { adopts } = useAdoption();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: ids = [], isLoading } = useFavoriteIds();
  const { mutate } = useToggleFavorite();
  const favorited = ids.includes(petId);
  if (!adopts) return null;

  const toggle = () => {
    if (!user?.uid) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    mutate({ petId, favorite: !favorited }, {
      onSuccess: () => {
        if (!favorited) toast.success('Pet favoritado', { action: { label: 'Ver favoritos', onClick: () => navigate('/meu-painel#favoritos') } });
      },
      onError: () => toast.error('Não foi possível favoritar. Tente de novo.'),
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!petId || isLoading}
      aria-pressed={favorited}
      aria-label={favorited ? 'Remover dos favoritos' : 'Favoritar este pet'}
      className={cn(
        'inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card/90 text-foreground/80 backdrop-blur-sm transition-colors',
        'hover:border-primary/40 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        favorited && 'border-destructive/40 text-destructive',
        className,
      )}
      data-testid="pet-favorite-button"
    >
      <Heart className={cn('h-5 w-5', favorited && 'fill-current')} aria-hidden="true" />
    </button>
  );
}
