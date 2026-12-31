/** Página do produto para quem compra: fotos, preço, comprar, entrega, perguntas e avaliações. */
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingCart, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SocialShare } from '@/components/SocialShare';
import { Stars } from '@/components/ui/stars';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { personName } from '@/core/utils/person';
import { plural } from '@/core/utils/plural';
import {
  DELIVERY_METHOD, DELIVERY_METHOD_LABEL, formatBRL, isInStock, needsAddress, priceOf, productVariants, ratingSummary, stockOf,
} from '@/modules/shelter/domain/store/products';
import { toCartItem } from '@/modules/shelter/domain/store/storeCart';
import { useCart } from '@/modules/shelter/hooks/useCart';
import { useAskQuestion, useProductQuestions, useProductReviews } from '@/modules/shelter/hooks/useShelterStore';
import { Choice, Field, run } from '@/modules/shelter/components/operations/shared';
import { WhatsAppLink, normalizePhoneToWhatsApp } from '@/modules/users/components/WhatsAppLink';
import CheckoutDialog from './CheckoutDialog';

/** Fotos e vídeos lado a lado: desliza com o dedo, a roda ou o teclado. */
function Media({ product }) {
  const items = [...(product.images || []), ...(product.videos || [])];
  if (!items.length) return null;
  const size = items.length > 1 ? 'w-[85%]' : 'w-full';
  return (
    <div role="group" aria-label="Fotos do produto" tabIndex={items.length > 1 ? 0 : undefined} className="flex min-h-fit snap-x snap-mandatory gap-2 overflow-x-auto rounded-2xl">
      {items.map((m, i) => (m.type === 'video'
        ? <video key={m.url} src={m.url} controls className={`${size} aspect-square shrink-0 snap-center rounded-2xl bg-foreground object-contain`} />
        : <img key={m.url} src={m.url} alt={`${product.name}, foto ${i + 1}`} className={`${size} aspect-square shrink-0 snap-center rounded-2xl bg-muted object-contain`} loading={i ? 'lazy' : 'eager'} />
      ))}
    </div>
  );
}

function deliveryText(product) {
  const methods = product.delivery_methods?.length ? product.delivery_methods : [DELIVERY_METHOD.TO_ARRANGE];
  const parts = [methods.map((m) => DELIVERY_METHOD_LABEL[m]).join(' · ')];
  if (methods.some(needsAddress)) {
    const cents = product.shipping_cost_cents;
    parts.push(Number.isFinite(cents) ? `Frete ${cents ? formatBRL(cents) : 'grátis'}` : 'Frete a combinar');
  }
  if (product.lead_time_days) parts.push(`Prazo de ${plural(product.lead_time_days, 'dia')}`);
  return parts.join('. ');
}

function BuyBox({ product, onBuy }) {
  const { add, cart } = useCart();
  const variants = productVariants(product);
  const [variantId, setVariantId] = useState(() => (variants.find((v) => isInStock(product, v)) || variants[0])?.id);
  const variant = variants.find((v) => v.id === variantId);
  const price = priceOf(product, variant);
  const left = stockOf(product, variant);
  const item = toCartItem(product, variant, { id: product.club_id, name: product.shelter_name });

  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="text-2xl font-extrabold text-foreground">{formatBRL(price)}</span>
        {!variant && product.compare_at_price_cents > price && <s className="text-sm text-muted-foreground">{formatBRL(product.compare_at_price_cents)}</s>}
        {left > 0 && left <= 5 && <span className="text-sm text-muted-foreground">{left === 1 ? 'Última unidade' : `Restam ${left}`}</span>}
      </p>
      {variants.length > 0 && (
        <Field id="product-variant" label="Escolha a opção">
          <Choice
            id="product-variant" value={variantId} onChange={setVariantId}
            options={variants.map((v) => [v.id, `${v.label} · ${formatBRL(priceOf(product, v))}${isInStock(product, v) ? '' : ' · esgotado'}`])}
          />
        </Field>
      )}
      {left > 0 ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button onClick={() => { if (!cart.items.some((line) => line.key === item.key)) add(item); onBuy(); }}>Comprar</Button>
          <Button variant="outline" onClick={() => { add(item); toast.success('Está no carrinho.'); }}>
            <ShoppingCart className="h-4 w-4" aria-hidden="true" /> Pôr no carrinho
          </Button>
        </div>
      ) : <p className="rounded-xl bg-muted p-3 text-center text-sm font-semibold text-muted-foreground">Esgotado por enquanto</p>}
    </div>
  );
}

function Questions({ product, onLogin }) {
  const { user, userProfile } = useAuth();
  const { data: questions = [] } = useProductQuestions(product.club_id, product.id);
  const ask = useAskQuestion(product.club_id, product.id);
  const [text, setText] = useState('');
  async function submit(e) {
    e.preventDefault();
    const actor = { uid: user.uid, name: personName(user, userProfile) };
    if (await run(ask, { actor, question: text }, 'Pergunta enviada. Avisamos quando o abrigo responder.')) setText('');
  }
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="text-sm font-bold text-foreground">Perguntas</h3>
      {user ? (
        <form onSubmit={submit} className="flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} required minLength={3} maxLength={1000} aria-label="Sua pergunta" placeholder="Pergunte ao abrigo" />
          <Button type="submit" variant="outline" disabled={ask.isPending}>Perguntar</Button>
        </form>
      ) : <Button variant="link" className="h-auto p-0" onClick={onLogin}>Entre para perguntar</Button>}
      <ul className="space-y-2">
        {questions.map((q) => (
          <li key={q.id} className="rounded-xl bg-muted/40 p-3 text-sm">
            <p className="text-foreground">{q.question}</p>
            {q.answer
              ? <p className="mt-1 text-muted-foreground"><strong className="text-foreground">Abrigo:</strong> {q.answer}</p>
              : <p className="mt-1 text-xs text-muted-foreground">Esperando a resposta do abrigo.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Reviews({ reviews }) {
  if (!reviews.length) return null;
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="text-sm font-bold text-foreground">Quem comprou, avaliou</h3>
      <ul className="space-y-2">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-xl bg-muted/40 p-3 text-sm">
            <div className="flex items-center justify-between gap-2"><span className="font-semibold text-foreground">{r.author_name}</span><Stars value={r.rating} /></div>
            {r.comment && <p className="mt-1 text-muted-foreground">{r.comment}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `product` traz `club_id`, `shelter_name` e `settings` da loja. */
export default function PublicProductDialog({ product, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: reviews = [] } = useProductReviews(product.club_id, product.id);
  const [buying, setBuying] = useState(false);
  const login = () => navigate('/login', { state: { from: location } });
  const { settings } = product;
  const rating = ratingSummary(reviews);

  if (buying) return <CheckoutDialog onClose={onClose} />;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>
            Vendido por <Link to={`/organizacoes/${product.club_id}`} className="font-medium text-foreground underline underline-offset-4 hover:text-primary">{product.shelter_name}</Link>
          </DialogDescription>
          {rating.count > 0 && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Stars value={rating.average} /> {plural(rating.count, 'avaliação', 'avaliações')}</p>
          )}
        </DialogHeader>

        <Media product={product} />
        <BuyBox product={product} onBuy={() => (user ? setBuying(true) : login())} />
        <p className="flex items-start gap-2 text-sm text-muted-foreground"><Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {deliveryText(product)}</p>

        <div className="space-y-2 whitespace-pre-line text-sm text-muted-foreground">
          {product.description && <p>{product.description}</p>}
          {product.details && <p>{product.details}</p>}
          {product.material && <p>Material: {product.material}</p>}
        </div>

        <Questions product={product} onLogin={login} />
        <Reviews reviews={reviews} />

        <section className="space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
          {settings?.shipping_policy && <p><strong className="text-foreground">Envio:</strong> {settings.shipping_policy}</p>}
          {settings?.return_policy && <p><strong className="text-foreground">Trocas:</strong> {settings.return_policy}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {normalizePhoneToWhatsApp(settings?.contact_whatsapp) && (
              <WhatsAppLink phone={settings.contact_whatsapp} displayName="o abrigo" message={`Olá! Tenho uma dúvida sobre "${product.name}".`} />
            )}
            {settings?.contact_email && <a href={`mailto:${settings.contact_email}`} className="font-medium text-primary hover:underline">{settings.contact_email}</a>}
            <SocialShare path={`/organizacoes/${product.club_id}?tab=store&produto=${product.id}`} title={product.name} text={`${product.name}, na loja de ${product.shelter_name}`} />
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
