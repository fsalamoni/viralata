/** Produtos da loja: toque para editar, chave para pôr à venda ou tirar. */
import { useState } from 'react';
import { PackageOpen, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/core/lib/utils';
import { filterByText } from '@/modules/shelter/domain/search';
import {
  PRODUCT_CATEGORY_LABEL, PRODUCT_STATUS, isInStock, priceLabel, stockOf,
} from '@/modules/shelter/domain/store/products';
import { useStoreMutations, useStoreProducts } from '@/modules/shelter/hooks/useShelterStore';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';
import ProductFormDialog from './ProductFormDialog';

function stockText(product) {
  if (!product.track_stock) return 'Estoque não contado';
  return isInStock(product) ? `${stockOf(product)} em estoque` : 'Sem estoque: aparece como esgotado';
}

function ProductRow({ product, onEdit, onStatus, pending }) {
  const cover = product.images?.[0]?.url;
  const forSale = product.status === PRODUCT_STATUS.ACTIVE;
  return (
    <li className="flex items-center gap-3 pr-4">
      <button type="button" onClick={onEdit} aria-label={`Editar ${product.name}`} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
          {cover ? <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" /> : <PackageOpen className="h-5 w-5" aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-foreground">{product.name}</span>
          <span className="block text-sm text-foreground">{priceLabel(product)} <span className="text-xs text-muted-foreground">{PRODUCT_CATEGORY_LABEL[product.category]}</span></span>
          <span className={cn('block text-xs', isInStock(product) ? 'text-muted-foreground' : 'font-semibold text-destructive')}>{stockText(product)}</span>
        </span>
      </button>
      <label className="flex shrink-0 flex-col items-center gap-1 text-xs text-muted-foreground">
        <Switch checked={forSale} disabled={pending} onCheckedChange={onStatus} aria-label={`${product.name} à venda`} />
        {forSale ? 'À venda' : 'Fora da loja'}
      </label>
    </li>
  );
}

export default function ProductsPanel({ clubId, actor }) {
  const query = useStoreProducts(clubId);
  const { setProductStatus } = useStoreMutations(clubId);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(null); // id do produto, ou 'new'
  const setForSale = (product) => (on) => run(
    setProductStatus,
    { id: product.id, actor, status: on ? PRODUCT_STATUS.ACTIVE : PRODUCT_STATUS.PAUSED },
    on ? `${product.name} está à venda.` : `${product.name} saiu da loja.`,
  );

  return (
    <QueryState queries={[query]} what="os produtos">
      {() => {
        const products = query.data;
        const found = filterByText(products, text, (p) => `${p.name} ${PRODUCT_CATEGORY_LABEL[p.category]}`);
        const add = <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" aria-hidden="true" /> Novo produto</Button>;
        return (
          <div className="space-y-4">
            {products.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-40 flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="Buscar produto" placeholder="Buscar produto" className="pl-9" />
                </div>
                {add}
              </div>
            )}
            {products.length === 0 && <EmptyState icon={PackageOpen} title="Nenhum produto ainda" description="Uma foto, o nome e o preço já bastam para começar." action={add} />}
            {products.length > 0 && found.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum produto com esse nome.</p>}
            {found.length > 0 && (
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {found.map((p) => (
                  <ProductRow key={p.id} product={p} onEdit={() => setEditing(p.id)} onStatus={setForSale(p)} pending={setProductStatus.isPending} />
                ))}
              </ul>
            )}
            {editing && <ProductFormDialog clubId={clubId} actor={actor} productId={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
          </div>
        );
      }}
    </QueryState>
  );
}
