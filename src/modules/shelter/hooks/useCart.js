/** Carrinho do aparelho e envio dos pedidos. */
import { useSyncExternalStore } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cartCount, cartSubtotalCents, groupCartByShelter } from '@/modules/shelter/domain/store/storeCart';
import { createOrdersFromCart } from '../services/shelterStoreService';
import {
  cartAddItem, cartClearShelter, cartRemove, cartReplace, cartSetQty, getCartSnapshot, subscribeCart,
} from './cartStore';

export function useCart() {
  const cart = useSyncExternalStore(subscribeCart, getCartSnapshot, getCartSnapshot);
  return {
    cart,
    count: cartCount(cart),
    subtotalCents: cartSubtotalCents(cart),
    groups: groupCartByShelter(cart),
    isEmpty: cart.items.length === 0,
    add: cartAddItem,
    setQty: cartSetQty,
    remove: cartRemove,
  };
}

/** Envia um pedido por abrigo e tira do carrinho o que foi enviado. */
export function useCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ actor, cart, buyer, choices }) => createOrdersFromCart(actor, cart, { buyer, choices }),
    onSuccess: ({ cart, orders }) => {
      cartReplace(cart);
      orders.filter((o) => o.id).forEach((o) => cartClearShelter(o.club_id));
      qc.invalidateQueries({ queryKey: ['my-orders'] });
    },
  });
}
