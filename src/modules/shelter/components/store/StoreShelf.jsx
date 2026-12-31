/** Produtos à venda com busca, categoria e carrinho: serve à loja do abrigo e ao Mercado. */
import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { PackageOpen, Search, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import PlaceFilter, { usePlaceFilter } from '@/components/PlaceFilter';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { filterByText } from '@/modules/shelter/domain/search';
import {
  PRODUCT_CATEGORY_LABEL, PRODUCT_CATEGORY_ORDER, isInStock, priceLabel, priceOf, productVariants,
} from '@/modules/shelter/domain/store/products';
import { Choice } from '@/modules/shelter/components/operations/shared';
import CartButton from './CartButton';
import PublicProductDialog from './PublicProductDialog';

const SORTS = [['recent', 'Mais recentes'], ['cheap', 'Menor preço'], ['dear', 'Maior preço']];
const lowest = (p) => Math.min(...(productVariants(p).length ? productVariants(p) : [null]).map((v) => priceOf(p, v)));

function ProductCard({ product, market, onOpen }) {
  const cover = product.images?.[0]?.url;
  return (
    <button
      type="button" onClick={onOpen}
      className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="relative block aspect-square w-full bg-muted">
        {cover
          ? <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" />
          : <span className="flex h-full items-center justify-center text-muted-foreground"><PackageOpen className="h-8 w-8" aria-hidden="true" /></span>}
        {!isInStock(product) && <Badge variant="secondary" className="absolute left-2 top-2">Esgotado</Badge>}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="line-clamp-2 text-sm font-semibold text-foreground">{product.name}</span>
        {market && <span className="line-clamp-2 text-xs text-muted-foreground">{product.shelter_name}{product.city && `, ${product.city}`}</span>}
        <span className="mt-auto text-base font-extrabold text-foreground">{priceLabel(product)}</span>
      </span>
    </button>
  );
}

/** `products`: já com `club_id`, `shelter_name`, `city` e `settings`. `market`: vários abrigos, com filtro de cidade. */
export default function StoreShelf({ products, market = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const place = usePlaceFilter();
  const [text, setText] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('recent');

  // O produto aberto fica no endereço: dá para mandar o link, e o botão de voltar fecha.
  const openId = params.get('produto');
  const selected = products.find((p) => p.id === openId);
  const withProduct = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set('produto', id); else next.delete('produto');
    return next;
  };
  const open = (p) => setParams(withProduct(p.id), { state: { fromShelf: true } });
  const close = () => (location.state?.fromShelf ? navigate(-1) : setParams(withProduct(null), { replace: true }));

  const categories = PRODUCT_CATEGORY_ORDER.filter((c) => products.some((p) => p.category === c));
  const found = filterByText(place.apply(products), text, (p) => `${p.name} ${p.description} ${p.material} ${p.shelter_name}`)
    .filter((p) => !category || p.category === category);
  if (sort !== 'recent') found.sort((a, b) => (sort === 'cheap' ? lowest(a) - lowest(b) : lowest(b) - lowest(a)));
  const clear = () => { setText(''); setCategory(''); place.setCity(''); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {products.length > 0 && (
          <div className="relative min-w-40 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="Buscar produto" placeholder="Buscar produto" className="pl-9" />
          </div>
        )}
        {market && products.length > 1 && <div className="w-40 max-sm:order-last"><Choice label="Ordenar" value={sort} onChange={setSort} options={SORTS} /></div>}
        {user && <Button asChild variant="outline" className="max-sm:order-last"><Link to="/meus-pedidos">Minhas compras</Link></Button>}
        <CartButton />
      </div>
      {market && products.length > 1 && <PlaceFilter place={place} />}
      {categories.length > 1 && (
        <FilterChipsRow
          field="categoria" ariaLabel="Categoria" value={category} onChange={setCategory}
          options={[{ value: '', label: 'Tudo' }, ...categories.map((c) => ({ value: c, label: PRODUCT_CATEGORY_LABEL[c] }))]}
        />
      )}
      {openId && !selected && <p role="status" className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Este produto não está mais à venda. Veja os outros abaixo.</p>}

      {found.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {found.map((p) => <li key={p.id}><ProductCard product={p} market={market} onOpen={() => open(p)} /></li>)}
        </ul>
      ) : products.length > 0 ? (
        <EmptyState icon={Search} title="Nada encontrado" description="Tente outra palavra ou tire os filtros." action={<Button variant="outline" onClick={clear}>Limpar filtros</Button>} />
      ) : (
        <EmptyState
          icon={Store} title="Nenhum produto à venda agora"
          description={market ? 'Os produtos aparecem aqui quando os abrigos publicam a loja.' : 'Volte mais tarde ou veja outras formas de ajudar este abrigo.'}
          action={market && <Button asChild variant="outline"><Link to="/organizacoes">Conhecer os abrigos</Link></Button>}
        />
      )}
      {selected && <PublicProductDialog key={selected.id} product={selected} onClose={close} />}
    </div>
  );
}
