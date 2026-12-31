/** Pedidos da loja: um botão leva cada pedido ao próximo passo e avisa quem comprou. */
import { useState } from 'react';
import { MoreHorizontal, ShoppingBag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { formatRelativeTime } from '@/core/utils/time';
import {
  DELIVERY_METHOD, DELIVERY_METHOD_LABEL, ORDER_STATUS, ORDER_STATUS_ORDER, ORDER_STATUS_TONE, PAYMENT_METHOD_LABEL,
  formatBRL, isOpenOrder, needsAddress, orderNextStep, orderStatusLabel, priceOf, productVariants, shippingPending, stockOf, toCents,
} from '@/modules/shelter/domain/store/products';
import { useStoreMutations, useStoreOrders, useStoreProducts } from '@/modules/shelter/hooks/useShelterStore';
import { Field, FormDialog, QueryState, run } from '@/modules/shelter/components/operations/shared';
import { WhatsAppLink, normalizePhoneToWhatsApp } from '@/modules/users/components/WhatsAppLink';

/** Antes de confirmar: o que o pedido traz de diferente da loja de agora. */
function orderWarnings(order, products) {
  if (order.status !== ORDER_STATUS.PENDING) return [];
  return order.items.flatMap((it) => {
    const product = products.find((p) => p.id === it.product_id);
    if (!product) return [`${it.name} não está mais cadastrado.`];
    const variant = productVariants(product).find((v) => v.id === it.variant_id);
    const price = priceOf(product, variant);
    const left = stockOf(product, variant);
    return [
      price !== it.price_cents && `${it.name}: no pedido, ${formatBRL(it.price_cents)}; na loja, ${formatBRL(price)}.`,
      left < it.qty && `${it.name}: pediu ${it.qty} e há ${left} em estoque.`,
    ].filter(Boolean);
  });
}

function Contact({ order }) {
  if (normalizePhoneToWhatsApp(order.contact)) {
    return <WhatsAppLink phone={order.contact} displayName={order.buyer_name.split(' ')[0]} message={`Olá, ${order.buyer_name}! Sobre o seu pedido na loja: `} />;
  }
  return /^\S+@\S+$/.test(order.contact)
    ? <a href={`mailto:${order.contact}`} className="text-sm font-semibold text-primary hover:underline">{order.contact}</a>
    : <span className="text-sm text-foreground">{order.contact}</span>;
}

/** Frete que faltava combinar, antes de confirmar. */
function ShippingDialog({ onSubmit, onClose, pending }) {
  const [value, setValue] = useState('');
  return (
    <FormDialog title="Quanto fica o frete?" description="Entra no total do pedido, e a pessoa vê antes de pagar." submitLabel="Confirmar pedido" pending={pending} onClose={onClose} onSubmit={() => onSubmit(toCents(value))}>
      <Field id="o-shipping" label="Frete (R$)" hint="Escreva 0 se for por conta do abrigo.">
        <Input id="o-shipping" required inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0,00" />
      </Field>
    </FormDialog>
  );
}

function TrackingDialog({ order, onSubmit, onClose, pending }) {
  const sent = order.status === ORDER_STATUS.SHIPPED || order.status === ORDER_STATUS.DELIVERED;
  const [f, setF] = useState({ carrier: '', tracking_code: '', tracking_url: '', estimated_delivery: '', ...order.fulfillment });
  const field = (key, label, props) => (
    <Field id={`o-${key}`} label={label}><Input id={`o-${key}`} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></Field>
  );
  return (
    <FormDialog title={sent ? 'Dados do envio' : 'Enviou o pedido?'} description="Tudo opcional. Quem comprou vê em Minhas compras." submitLabel={sent ? 'Salvar' : 'Enviei o pedido'} pending={pending} onClose={onClose} onSubmit={() => onSubmit(f, !sent)}>
      {field('carrier', 'Quem entrega', { placeholder: 'Correios, motoboy, voluntário', maxLength: 120 })}
      {field('tracking_code', 'Código de rastreio', { maxLength: 120 })}
      {field('tracking_url', 'Link de rastreio', { type: 'url', placeholder: 'https://', maxLength: 500 })}
      {field('estimated_delivery', 'Quando deve chegar', { placeholder: 'Ex.: até sexta', maxLength: 40 })}
    </FormDialog>
  );
}

function OrderCard({ order, products, clubId, actor }) {
  const { setOrderStatus, setFulfillment } = useStoreMutations(clubId);
  const confirm = useConfirm();
  const [dialog, setDialog] = useState(null); // 'shipping' | 'tracking'
  const pending = setOrderStatus.isPending || setFulfillment.isPending;
  const next = orderNextStep(order);
  const warnings = orderWarnings(order, products);
  const label = (status) => orderStatusLabel(status, order.delivery_method);
  const delivers = order.delivery_method !== DELIVERY_METHOD.PICKUP;

  async function move(status, shippingCents) {
    if (await run(setOrderStatus, { id: order.id, actor, status, shippingCents }, `Pedido: ${label(status).toLowerCase()}.`)) setDialog(null);
  }
  async function cancel() {
    if (await confirm({
      title: 'Cancelar este pedido?', description: 'Quem comprou recebe um aviso, e o que saiu do estoque volta.', confirmLabel: 'Cancelar pedido', cancelLabel: 'Voltar', destructive: true,
    })) move(ORDER_STATUS.CANCELLED);
  }
  function advance() {
    if (next.status === ORDER_STATUS.CONFIRMED && shippingPending(order)) setDialog('shipping');
    else if (next.status === ORDER_STATUS.SHIPPED && delivers) setDialog('tracking');
    else move(next.status);
  }
  async function saveTracking(fulfillment, markShipped) {
    if (await run(setFulfillment, { id: order.id, actor, fulfillment, markShipped }, 'Envio salvo.')) setDialog(null);
  }

  return (
    <li className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-foreground">{order.buyer_name}</p>
          <p className="text-xs text-muted-foreground">{formatRelativeTime(order.created_at)}</p>
        </div>
        <Badge variant={ORDER_STATUS_TONE[order.status]} className="shrink-0">{label(order.status)}</Badge>
      </div>

      <ul className="space-y-1 text-sm">
        {order.items.map((it, i) => (
          <li key={`${it.product_id}-${i}`} className="flex justify-between gap-3">
            <span className="text-foreground">{it.qty}x {it.name}{it.variant_label && ` (${it.variant_label})`}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{formatBRL(it.price_cents * it.qty)}</span>
          </li>
        ))}
        {needsAddress(order.delivery_method) && (
          <li className="flex justify-between gap-3 text-muted-foreground"><span>Frete</span><span className="tabular-nums">{shippingPending(order) ? 'a combinar' : formatBRL(order.shipping_cents)}</span></li>
        )}
        <li className="flex justify-between gap-3 border-t border-border pt-1 font-bold text-foreground"><span>Total</span><span className="tabular-nums">{formatBRL(order.total_cents)}</span></li>
      </ul>

      <dl className="grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        {order.delivery_method && <><dt className="text-muted-foreground">Recebe</dt><dd className="text-foreground">{DELIVERY_METHOD_LABEL[order.delivery_method]}{order.shipping_address && `: ${order.shipping_address}`}</dd></>}
        {order.payment_method && <><dt className="text-muted-foreground">Paga</dt><dd className="text-foreground">{PAYMENT_METHOD_LABEL[order.payment_method]}</dd></>}
        {order.message && <><dt className="text-muted-foreground">Recado</dt><dd className="whitespace-pre-line text-foreground">{order.message}</dd></>}
        {order.fulfillment?.tracking_code && <><dt className="text-muted-foreground">Rastreio</dt><dd className="text-foreground">{order.fulfillment.tracking_code}</dd></>}
      </dl>

      {warnings.length > 0 && (
        <div className="rounded-xl border border-highlight/50 bg-highlight/15 p-3 text-sm text-foreground">
          <p className="font-semibold">Confira antes de confirmar</p>
          {warnings.map((w) => <p key={w}>{w}</p>)}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {next && <Button disabled={pending} onClick={advance}>{next.label}</Button>}
        <Contact order={order} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="ml-auto" disabled={pending} aria-label={`Mais ações do pedido de ${order.buyer_name}`}><MoreHorizontal className="h-5 w-5" aria-hidden="true" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            {delivers && isOpenOrder(order) && order.status !== ORDER_STATUS.PENDING && <DropdownMenuItem onSelect={() => setDialog('tracking')}>Dados do envio</DropdownMenuItem>}
            <DropdownMenuLabel className="text-xs text-muted-foreground">Mudar a situação para</DropdownMenuLabel>
            {ORDER_STATUS_ORDER.filter((s) => s !== order.status && s !== ORDER_STATUS.CANCELLED).map((s) => (
              <DropdownMenuItem key={s} onSelect={() => move(s)}>{label(s)}</DropdownMenuItem>
            ))}
            {order.status !== ORDER_STATUS.CANCELLED && <><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive" onSelect={cancel}>Cancelar pedido</DropdownMenuItem></>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {order.activity?.length > 1 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer py-1 font-medium">Histórico</summary>
          <ul className="mt-1 space-y-0.5">{order.activity.map((a) => <li key={a.id}>{new Date(a.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}: {a.message} ({a.by_name})</li>)}</ul>
        </details>
      )}
      {dialog === 'shipping' && <ShippingDialog pending={pending} onClose={() => setDialog(null)} onSubmit={(cents) => move(ORDER_STATUS.CONFIRMED, cents)} />}
      {dialog === 'tracking' && <TrackingDialog order={order} pending={pending} onClose={() => setDialog(null)} onSubmit={saveTracking} />}
    </li>
  );
}

export default function StoreOrdersPanel({ clubId, actor }) {
  const orders = useStoreOrders(clubId);
  const products = useStoreProducts(clubId);
  const [view, setView] = useState('open');
  return (
    <QueryState queries={[orders, products]} what="os pedidos">
      {() => {
        if (!orders.data.length) {
          return <EmptyState icon={ShoppingBag} title="Nenhum pedido ainda" description="Quando alguém comprar, o pedido aparece aqui e a equipe recebe um aviso." />;
        }
        const open = orders.data.filter(isOpenOrder);
        const list = view === 'open' ? open : orders.data.filter((o) => !isOpenOrder(o));
        return (
          <div className="space-y-4">
            <FilterChipsRow
              field="pedidos" ariaLabel="Quais pedidos" value={view} onChange={setView}
              options={[{ value: 'open', label: `Em andamento (${open.length})` }, { value: 'closed', label: `Terminados (${orders.data.length - open.length})` }]}
            />
            {list.length
              ? <ul className="grid gap-3 lg:grid-cols-2">{list.map((o) => <OrderCard key={o.id} order={o} products={products.data} clubId={clubId} actor={actor} />)}</ul>
              : <p className="py-8 text-center text-sm text-muted-foreground">{view === 'open' ? 'Tudo atendido. Nenhum pedido em andamento.' : 'Nenhum pedido terminado ainda.'}</p>}
          </div>
        );
      }}
    </QueryState>
  );
}
