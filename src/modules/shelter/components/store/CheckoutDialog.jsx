/** Fechar a compra: como receber e pagar em cada abrigo, contato e envio dos pedidos. */
import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { personName } from '@/core/utils/person';
import { plural } from '@/core/utils/plural';
import { DELIVERY_METHOD_LABEL, formatBRL, needsAddress } from '@/modules/shelter/domain/store/products';
import { deliveryOptions, lineTotalCents, paymentOptions, shippingCents } from '@/modules/shelter/domain/store/storeCart';
import { useCart, useCheckout } from '@/modules/shelter/hooks/useCart';
import { storeSettingsQuery } from '@/modules/shelter/hooks/useShelterStore';
import { Choice, Field, QueryState, run } from '@/modules/shelter/components/operations/shared';

/** A escolha da pessoa, se ainda vale; senão, a primeira opção. */
const pick = (options, chosen) => (options.some(([id]) => id === chosen) ? chosen : options[0][0]);

function Line({ label, value, strong }) {
  return (
    <div className={strong ? 'flex justify-between gap-3 font-bold text-foreground' : 'flex justify-between gap-3 text-muted-foreground'}>
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}

function Sent({ orders, onClose }) {
  const sent = orders.filter((o) => o.id);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{sent.length ? plural(sent.length, 'pedido enviado', 'pedidos enviados') : 'O pedido não foi enviado'}</DialogTitle>
        <DialogDescription>
          {sent.length
            ? 'Agora o abrigo confere e confirma. Avisamos você, e a forma de pagar aparece em Minhas compras. Não pague antes disso.'
            : 'Nada foi cobrado. Os produtos continuam no seu carrinho.'}
        </DialogDescription>
      </DialogHeader>
      <ul className="space-y-2">
        {orders.map((o) => (
          <li key={o.club_id} className="flex items-start gap-2 rounded-xl border border-border p-3 text-sm">
            {o.id
              ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />}
            <span>
              <span className="block font-semibold text-foreground">{o.club_name}</span>
              <span className="text-muted-foreground">{o.id ? 'Pedido enviado.' : o.error}</span>
            </span>
          </li>
        ))}
      </ul>
      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={onClose}>Continuar na loja</Button>
        {sent.length > 0 && <Button asChild><Link to="/meus-pedidos">Ver minhas compras</Link></Button>}
      </DialogFooter>
    </>
  );
}

function CheckoutForm({ onSent }) {
  const { user, userProfile } = useAuth();
  const { cart, groups } = useCart();
  const checkout = useCheckout();
  const settings = useQueries({ queries: groups.map((g) => storeSettingsQuery(g.club_id)) });
  const [buyer, setBuyer] = useState({
    name: personName(user, userProfile, ''), contact: userProfile?.phone || user.email || '', address: '', message: '',
  });
  const [choices, setChoices] = useState({});
  const [changes, setChanges] = useState([]);

  const rows = groups.map((g, i) => {
    const deliveries = deliveryOptions(g.items).map((id) => [id, DELIVERY_METHOD_LABEL[id]]);
    const delivery = pick(deliveries, choices[g.club_id]?.delivery_method);
    const payments = paymentOptions(settings[i].data, delivery);
    return {
      ...g, deliveries, delivery, payments, payment: pick(payments, choices[g.club_id]?.payment_method), shipping: shippingCents(g.items, delivery),
    };
  });
  const total = rows.reduce((sum, r) => sum + r.subtotal_cents + (r.shipping || 0), 0);
  const set = (key) => (e) => setBuyer((b) => ({ ...b, [key]: e.target.value }));
  const choose = (clubId, key) => (value) => setChoices((c) => ({ ...c, [clubId]: { ...c[clubId], [key]: value } }));

  async function submit(e) {
    e.preventDefault();
    const result = await run(checkout, {
      actor: { uid: user.uid, name: buyer.name },
      cart,
      buyer,
      choices: Object.fromEntries(rows.map((r) => [r.club_id, { delivery_method: r.delivery, payment_method: r.payment }])),
    });
    if (!result) return;
    setChanges(result.changes);
    if (result.orders.length) onSent(result.orders);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Fechar a compra</DialogTitle>
        <DialogDescription>
          {rows.length > 1 ? 'Cada abrigo recebe um pedido e confirma o seu.' : 'O abrigo confirma o pedido antes de você pagar.'}
        </DialogDescription>
      </DialogHeader>

      {changes.length > 0 && (
        <div role="alert" className="rounded-xl border border-highlight/50 bg-highlight/15 p-3 text-sm text-foreground">
          <p className="font-semibold">Mudou desde que você escolheu. Confira e envie de novo:</p>
          <ul className="mt-1 list-disc pl-5">{changes.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      )}

      {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Seu carrinho está vazio.</p> : (
        <QueryState queries={settings} what="as formas de pagamento">
          {() => (
            <>
              {rows.map((r) => (
                <section key={r.club_id} aria-label={r.club_name} className="space-y-3 rounded-xl border border-border p-3">
                  <h3 className="text-sm font-bold text-foreground">{r.club_name}</h3>
                  <div className="space-y-1 text-sm">
                    {r.items.map((it) => (
                      <Line key={it.key} label={`${it.qty}x ${it.name}${it.variant_label ? ` (${it.variant_label})` : ''}`} value={formatBRL(lineTotalCents(it))} />
                    ))}
                    {needsAddress(r.delivery) && <Line label="Frete" value={r.shipping === null ? 'a combinar' : r.shipping ? formatBRL(r.shipping) : 'grátis'} />}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field id={`ck-delivery-${r.club_id}`} label="Como receber">
                      <Choice id={`ck-delivery-${r.club_id}`} value={r.delivery} onChange={choose(r.club_id, 'delivery_method')} options={r.deliveries} />
                    </Field>
                    <Field id={`ck-pay-${r.club_id}`} label="Como pagar">
                      <Choice id={`ck-pay-${r.club_id}`} value={r.payment} onChange={choose(r.club_id, 'payment_method')} options={r.payments} />
                    </Field>
                  </div>
                </section>
              ))}

              {rows.some((r) => needsAddress(r.delivery)) && (
                <Field id="ck-address" label="Endereço de entrega">
                  <Input id="ck-address" required maxLength={500} autoComplete="street-address" value={buyer.address} onChange={set('address')} placeholder="Rua, número, bairro, cidade e CEP" />
                </Field>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="ck-name" label="Seu nome">
                  <Input id="ck-name" required minLength={2} maxLength={160} autoComplete="name" value={buyer.name} onChange={set('name')} />
                </Field>
                <Field id="ck-contact" label="WhatsApp ou e-mail" hint="Só o abrigo vê.">
                  <Input id="ck-contact" required minLength={3} maxLength={200} value={buyer.contact} onChange={set('contact')} />
                </Field>
              </div>
              <Field id="ck-message" label="Recado para o abrigo (opcional)">
                <Textarea id="ck-message" rows={2} maxLength={1000} value={buyer.message} onChange={set('message')} />
              </Field>

              <div className="rounded-xl bg-muted/50 p-3 text-base">
                <Line strong label="Total" value={`${formatBRL(total)}${rows.some((r) => r.shipping === null) ? ' + frete' : ''}`} />
              </div>
            </>
          )}
        </QueryState>
      )}

      <DialogFooter>
        <Button type="submit" className="w-full" disabled={checkout.isPending || rows.length === 0 || settings.some((q) => !q.isSuccess)}>
          {checkout.isPending ? 'Enviando…' : rows.length > 1 ? 'Enviar pedidos' : 'Enviar pedido'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function CheckoutDialog({ onClose }) {
  const [orders, setOrders] = useState(null);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        {orders ? <Sent orders={orders} onClose={onClose} /> : <CheckoutForm onSent={setOrders} />}
      </DialogContent>
    </Dialog>
  );
}
