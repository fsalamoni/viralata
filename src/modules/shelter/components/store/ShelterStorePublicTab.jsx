/** Loja de um abrigo, na página pública dele. Quem monta já conferiu que a loja está publicada. */
import { usePublicStoreProducts } from '@/modules/shelter/hooks/useShelterStore';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import StoreShelf from './StoreShelf';

export default function ShelterStorePublicTab({ club, settings }) {
  const products = usePublicStoreProducts(club.id);
  return (
    <div className="space-y-4">
      {(settings.headline || settings.about) && (
        <div>
          {settings.headline && <h2 className="text-lg font-bold text-foreground">{settings.headline}</h2>}
          {settings.about && <p className="whitespace-pre-line text-sm text-muted-foreground">{settings.about}</p>}
        </div>
      )}
      <QueryState queries={[products]} what="os produtos">
        {() => <StoreShelf products={products.data.map((p) => ({ ...p, club_id: club.id, shelter_name: club.name, settings }))} />}
      </QueryState>
    </div>
  );
}
