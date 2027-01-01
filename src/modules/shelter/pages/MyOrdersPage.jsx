/** Minhas compras (`/meus-pedidos`): o que acontece agora em cada compra, como pagar, desistir e avaliar. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { StarsField } from '@/components/ui/stars';
import { Textarea } from '@/components/ui/textarea';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { personName } from '@/core/utils/person';
import { formatRelativeTime } from '@/core/utils/time';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import {
  DELIVERY_METHOD, DELIVERY_METHOD_LABEL, ORDER_STATUS, ORDER_STATUS_TONE,
  formatBRL, isOpenOrder, needsAddress, orderStatusLabel, shippingPending,
} from '@/modules/shelter/domain/store/products';
import { useCancelMyOrder, useMyOrders, useMyReview, useSaveReview, useStoreSettings } from '@/modules/shelter/hooks/useShelterStore';
import { Field, FormDialog, QueryState, run } from '@/modules/shelter/components/operations/shared';
import PaymentInstructions from '@/modules/shelter/components/store/PaymentInstructions';
import { WhatsAppLink, normalizePhoneToWhatsApp } from '@/modules/users/components/WhatsAppLink';

/** O que acontece agora, em uma frase. */
function whatNow({ status, delivery_method: delivery }) {
  const pickup = delivery === DELIVERY_METHOD.PICKUP;
  return {
    [ORDER_STATUS.PENDING]: 'O abrigo vai conferir e confirmar. Pague só depois disso.',
    [ORDER_STATUS.CONFIRMED]: 'O abrigo confirmou. Falta pagar:',
    [ORDER_STATUS.PAID]: pickup ? 'Pagamento recebido. O abrigo avisa quando der para buscar.' : 'Pagamento recebido. O abrigo está preparando o envio.',
    [ORDER_STATUS.SHIPPED]: pickup ? 'Está separado para você. Combine o horário e busque no abrigo.' : 'Já saiu para entrega.',
  }[status];
}

function Shipping({ fulfillment: f }) {
  const parts = f && [f.carrier, f.tracking_code && `código ${f.tracking_code}`, f.estimated_delivery && `chega ${f.estimated_delivery}`].filter(Boolean);
  if (!parts?.length && !f?.tracking_url) return null;
  return (
    <p className="text-sm text-muted-foreground">
      {parts.join(', ')}{' '}
      {f.tracking_url && <a href={f.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">Rastrear <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>}
    </p>
  );
}

function ReviewDialog({ order, item, mine, onClose }) {
  const { user, userProfile } = useAuth();
  const save = useSaveReview(order.club_id, item.product_id);
  const [rating, setRating] = useState(mine?.rating || 0);
  const [comment, setComment] = useState(mine?.comment || '');
  const submit = async () => {
    const actor = { uid: user.uid, name: personName(user, userProfile) };
    if (await run(save, { orderId: order.id, actor, payload: { rating, comment } }, 'Obrigado pela avaliação.')) onClose();
  };
  return (
    <FormDialog title={`O que achou de ${item.name}?`} description="A nota e o comentário aparecem na página do produto, com o seu nome." submitLabel="Enviar" pending={save.isPending} onSubmit={submit} onClose={onClose}>
      <StarsField value={rating} onChange={setRating} />
      <Field id="r-comment" label="Comentário (opcional)">
        <Textarea id="r-comment" rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </Field>
    </FormDialog>
  );
}

function ReviewButton({ order, item }) {
  const { user } = useAuth();
  const { data: mine, isSuccess } = useMyReview(order.club_id, item.product_id, user.uid);
  const [open, setOpen] = useState(false);
  if (!isSuccess) return null;
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>{mine ? 'Mudar avaliação' : 'Avaliar'}</Button>
      {open && <ReviewDialog order={order} item={item} mine={mine} onClose={() => setOpen(false)} />}
    </>
  );
}

function OrderCard({ order }) {
  const { user, userProfile } = useAuth();
  const cancelOrder = useCancelMyOrder();
  const confirm = useConfirm();
  const open = isOpenOrder(order);
  const { data: settings } = useStoreSettings(open ? order.club_id : null);
  const phone = open && normalizePhoneToWhatsApp(settings?.contact_whatsapp);
  const firstOfProduct = (it, i) => order.items.findIndex((other) => other.product_id === it.product_id) === i;

  async function cancel() {
    if (!await confirm({ title: 'Desistir deste pedido?', description: 'O abrigo ainda não confirmou, então nada foi cobrado.', confirmLabel: 'Desistir do pedido', cancelLabel: 'Voltar', destructive: true })) return;
    run(cancelOrder, { order, actor: { uid: user.uid, name: personName(user, userProfile) } }, 'Pedido cancelado.');
  }

  return (
    <li className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/organizacoes/${order.club_id}?tab=store`} className="font-bold text-foreground hover:underline">{order.shelter_name || 'Loja do abrigo'}</Link>
          <p className="text-xs text-muted-foreground">{formatRelativeTime(order.created_at)}{order.delivery_method && ` · ${DELIVERY_METHOD_LABEL[order.delivery_method]}`}</p>
        </div>
        <Badge variant={ORDER_STATUS_TONE[order.status]} className="shrink-0">{orderStatusLabel(order.status, order.delivery_method)}</Badge>
      </div>

      {open && <p className="text-sm font-medium text-foreground">{whatNow(order)}</p>}
      {order.status === ORDER_STATUS.CONFIRMED && settings && (
        <PaymentInstructions settings={settings} methodId={order.payment_method} amountCents={order.total_cents} clubName={order.shelter_name} />
      )}
      <Shipping fulfillment={order.fulfillment} />

      <ul className="space-y-2 text-sm">
        {order.items.map((it, i) => (
          <li key={`${it.product_id}-${i}`} className="flex items-center justify-between gap-3">
            <span className="text-foreground">{it.qty}x {it.name}{it.variant_label && ` (${it.variant_label})`}</span>
            {order.status === ORDER_STATUS.DELIVERED && firstOfProduct(it, i)
              ? <ReviewButton order={order} item={it} />
              : <span className="shrink-0 tabular-nums text-muted-foreground">{formatBRL(it.price_cents * it.qty)}</span>}
          </li>
        ))}
        {needsAddress(order.delivery_method) && (
          <li className="flex justify-between gap-3 text-muted-foreground"><span>Frete</span><span className="tabular-nums">{shippingPending(order) ? 'o abrigo vai informar' : formatBRL(order.shipping_cents)}</span></li>
        )}
        <li className="flex justify-between gap-3 border-t border-border pt-2 font-bold text-foreground"><span>Total</span><span className="tabular-nums">{formatBRL(order.total_cents)}</span></li>
      </ul>

      {(phone || order.status === ORDER_STATUS.PENDING) && (
        <div className="flex flex-wrap items-center gap-2">
          {phone && <WhatsAppLink phone={phone} displayName="o abrigo" message={`Olá! Sobre o meu pedido de ${order.items[0].name}: `} />}
          {order.status === ORDER_STATUS.PENDING && <Button size="sm" variant="ghost" className="text-destructive" disabled={cancelOrder.isPending} onClick={cancel}>Desistir do pedido</Button>}
        </div>
      )}
    </li>
  );
}

export default function MyOrdersPage() {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_STORE_V1);
  const market = useFeatureFlag(FEATURE_FLAG.PLATFORM_MARKETPLACE_V1);
  const { user } = useAuth();
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-4xl px-5 py-6 pb-12 space-y-6');
  const orders = useMyOrders(enabled ? user?.uid : null);

  if (!enabled) return <FlagOff to="/" />;
  return (
    <div className={wrapperClass}>
      <header>
        <h1 className="text-2xl font-extrabold text-foreground">Minhas compras</h1>
        <p className="text-sm text-muted-foreground">Suas compras nas lojas dos abrigos.</p>
      </header>
      <QueryState queries={[orders]} what="suas compras">
        {() => {
          if (!orders.data.length) {
            return (
              <EmptyState
                icon={ShoppingBag} title="Você ainda não comprou nada"
                description="Alguns abrigos vendem camisetas, artesanato e produtos para pets. Cada compra ajuda os animais."
                action={<Button asChild><Link to={market ? '/mercado' : '/organizacoes'}>{market ? 'Ver produtos' : 'Conhecer os abrigos'}</Link></Button>}
              />
            );
          }
          const groups = [['Em andamento', orders.data.filter(isOpenOrder)], ['Terminados', orders.data.filter((o) => !isOpenOrder(o))]];
          return groups.filter(([, list]) => list.length).map(([title, list]) => (
            <section key={title} className="space-y-3">
              <h2 className="text-lg font-bold text-foreground">{title}</h2>
              <ul className="grid items-start gap-3 md:grid-cols-2">{list.map((o) => <OrderCard key={`${o.club_id}-${o.id}`} order={o} />)}</ul>
            </section>
          ));
        }}
      </QueryState>
    </div>
  );
}
