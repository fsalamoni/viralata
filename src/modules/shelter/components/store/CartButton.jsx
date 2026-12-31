/** Botão do carrinho, com a quantidade, e a janela com os produtos escolhidos. */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { plural } from '@/core/utils/plural';
import { formatBRL } from '@/modules/shelter/domain/store/products';
import { lineTotalCents, maxQtyFor } from '@/modules/shelter/domain/store/storeCart';
import { useCart } from '@/modules/shelter/hooks/useCart';
import CheckoutDialog from './CheckoutDialog';

function CartLine({ item, setQty, remove }) {
  const name = item.variant_label ? `${item.name} (${item.variant_label})` : item.name;
  return (
    <li className="flex gap-3 py-3">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">
        {item.image_url && <img src={item.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-2 text-sm">
          <span className="font-medium text-foreground">{name}</span>
          <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatBRL(lineTotalCents(item))}</span>
        </div>
        <div className="-ml-2 mt-1 flex items-center">
          <Button type="button" variant="ghost" size="icon" disabled={item.qty <= 1} onClick={() => setQty(item.key, item.qty - 1)} aria-label={`Menos um: ${name}`}>
            <Minus className="h-4 w-4" aria-hidden="true" />
          </Button>
          <span className="min-w-6 text-center text-sm font-semibold tabular-nums text-foreground" aria-live="polite">{item.qty}</span>
          <Button type="button" variant="ghost" size="icon" disabled={item.qty >= maxQtyFor(item)} onClick={() => setQty(item.key, item.qty + 1)} aria-label={`Mais um: ${name}`}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="ml-auto text-muted-foreground hover:text-destructive" onClick={() => remove(item.key)} aria-label={`Tirar do carrinho: ${name}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </li>
  );
}

export default function CartButton() {
  const { user } = useAuth();
  const { groups, count, subtotalCents, isEmpty, setQty, remove } = useCart();
  const [open, setOpen] = useState(null); // 'cart' | 'checkout'
  const navigate = useNavigate();
  const location = useLocation();
  // O carrinho fica no aparelho: depois de entrar, a pessoa volta para cá com ele.
  const checkout = () => (user ? setOpen('checkout') : navigate('/login', { state: { from: location } }));

  return (
    <>
      <Button
        type="button" variant="outline" size="icon" className="relative shrink-0" onClick={() => setOpen('cart')}
        aria-label={count ? `Carrinho com ${plural(count, 'produto')}` : 'Carrinho vazio'}
      >
        <ShoppingCart className="h-5 w-5" aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">{count}</span>
        )}
      </Button>

      <Dialog open={open === 'cart'} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Seu carrinho</DialogTitle>
            <DialogDescription>
              {isEmpty ? 'Está vazio. Escolha um produto e toque em "Pôr no carrinho".' : `${plural(count, 'produto')} de ${plural(groups.length, 'abrigo')}.`}
            </DialogDescription>
          </DialogHeader>
          {groups.map((g) => (
            <section key={g.club_id} aria-label={g.club_name}>
              <h3 className="text-sm font-bold text-foreground">{g.club_name}</h3>
              <ul className="divide-y divide-border">
                {g.items.map((it) => <CartLine key={it.key} item={it} setQty={setQty} remove={remove} />)}
              </ul>
            </section>
          ))}
          {!isEmpty && (
            <DialogFooter className="flex-col items-center gap-3 sm:justify-between">
              <p className="text-sm text-muted-foreground">Produtos: <strong className="text-lg text-foreground">{formatBRL(subtotalCents)}</strong></p>
              <Button className="w-full sm:w-auto" onClick={checkout}>{user ? 'Fechar a compra' : 'Entrar e fechar a compra'}</Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
      {open === 'checkout' && <CheckoutDialog onClose={() => setOpen(null)} />}
    </>
  );
}
