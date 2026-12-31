/**
 * Cadastro e edição de um produto. À vista, o que é preciso para vender; o
 * resto fica recolhido. Custo, fornecedores e anotações vão para o documento
 * privado, que só a equipe lê.
 */
import { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { PhotoPicker } from '@/components/ui/photo-picker';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { uploadMedia } from '@/core/services/storageService';
import {
  DELIVERY_METHOD_LABEL, DELIVERY_METHOD_ORDER, MEDIA_TYPE, PRODUCT_CATEGORY_LABEL, PRODUCT_CATEGORY_ORDER, PRODUCT_STATUS,
  centsToInput, formatBRL, genId, needsAddress, profitMarginPct, toCents, unitProfitCents,
} from '@/modules/shelter/domain/store/products';
import { useProductForEdit, useStoreMutations } from '@/modules/shelter/hooks/useShelterStore';
import { Choice, Field, QueryState, run } from '@/modules/shelter/components/operations/shared';

const DELIVERIES = DELIVERY_METHOD_ORDER.map((value) => ({ value, label: DELIVERY_METHOD_LABEL[value] }));
const CATEGORIES = PRODUCT_CATEGORY_ORDER.map((c) => [c, PRODUCT_CATEGORY_LABEL[c]]);

/** Campo vazio vira `undefined`, que o serviço apaga do documento. */
const cents = (text) => (String(text).trim() ? toCents(text) : undefined);
const whole = (text) => (String(text).trim() ? Number.parseInt(text, 10) || 0 : undefined);
const shown = (value) => (value ?? '').toString();

function toForm(p = {}) {
  return {
    name: p.name || '',
    price: centsToInput(p.price_cents),
    stock: p.track_stock ? shown(p.stock_quantity) : '',
    category: p.category || 'other',
    description: p.description || '',
    media: [...(p.images || []), ...(p.videos || [])],
    delivery_methods: p.delivery_methods || [],
    shipping: centsToInput(p.shipping_cost_cents),
    lead_time_days: shown(p.lead_time_days),
    forSale: !p.id || p.status === PRODUCT_STATUS.ACTIVE,
    compare_at_price: centsToInput(p.compare_at_price_cents),
    details: p.details || '',
    material: p.material || '',
    cost: centsToInput(p.cost_cents),
    internal_notes: p.internal_notes || '',
    variants: (p.variants || []).map((v) => ({ id: v.id || genId('var'), label: v.label, price: centsToInput(v.price_cents), stock: shown(v.stock_quantity) })),
    suppliers: (p.suppliers || []).map((s) => ({ id: s.id || genId('sup'), name: s.name, contact: s.contact || '', unit_cost: centsToInput(s.unit_cost_cents), lead_time_days: shown(s.lead_time_days) })),
  };
}

function toPayload(f) {
  const variants = f.variants.filter((v) => v.label.trim())
    .map((v) => ({ id: v.id, label: v.label, price_cents: cents(v.price), stock_quantity: whole(v.stock) }));
  const hasStock = f.stock.trim() !== '' || variants.some((v) => v.stock_quantity !== undefined);
  return {
    name: f.name,
    price_cents: toCents(f.price),
    track_stock: hasStock,
    stock_quantity: whole(f.stock) ?? 0,
    category: f.category,
    description: f.description,
    images: f.media.filter((m) => m.type !== MEDIA_TYPE.VIDEO),
    videos: f.media.filter((m) => m.type === MEDIA_TYPE.VIDEO),
    delivery_methods: f.delivery_methods,
    shipping_cost_cents: f.delivery_methods.some(needsAddress) ? cents(f.shipping) : undefined,
    lead_time_days: whole(f.lead_time_days),
    status: f.forSale ? PRODUCT_STATUS.ACTIVE : PRODUCT_STATUS.PAUSED,
    compare_at_price_cents: cents(f.compare_at_price),
    details: f.details,
    material: f.material,
    variants,
    cost_cents: cents(f.cost),
    internal_notes: f.internal_notes,
    suppliers: f.suppliers.filter((s) => s.name.trim())
      .map((s) => ({ id: s.id, name: s.name, contact: s.contact || undefined, unit_cost_cents: cents(s.unit_cost), lead_time_days: whole(s.lead_time_days) })),
  };
}

function More({ title, hint, children }) {
  return (
    <details className="group rounded-xl border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-sm font-semibold text-foreground">{title}</span>
          <span className="block text-xs text-muted-foreground">{hint}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-border p-4">{children}</div>
    </details>
  );
}

/** Lista de linhas com os mesmos campos: `fields` = [chave, rótulo, propriedades do campo]. */
function Rows({ rows, onChange, fields, blank, addLabel, itemLabel }) {
  const patch = (id, key, value) => onChange(rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={row.id} role="group" aria-label={`${itemLabel} ${i + 1}`} className="grid grid-cols-2 gap-3 rounded-xl bg-muted/40 p-3">
          {fields.map(([key, label, props]) => (
            <label key={key} className="space-y-1 text-xs text-muted-foreground">
              {label}
              <Input value={row[key]} onChange={(e) => patch(row.id, key, e.target.value)} {...props} />
            </label>
          ))}
          <Button type="button" variant="ghost" size="sm" className="col-span-2 justify-self-start text-destructive" onClick={() => onChange(rows.filter((r) => r.id !== row.id))}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Tirar
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...rows, { id: genId(), ...blank }])}>
        <Plus className="h-4 w-4" aria-hidden="true" /> {addLabel}
      </Button>
    </div>
  );
}

const money = { inputMode: 'decimal', placeholder: '0,00' };
const VARIANT_FIELDS = [
  ['label', 'Nome da opção', { placeholder: 'Ex.: M azul', maxLength: 80 }],
  ['price', 'Preço, se for outro', money],
  ['stock', 'Quantidade', { inputMode: 'numeric' }],
];
const SUPPLIER_FIELDS = [
  ['name', 'Nome', { maxLength: 160 }],
  ['contact', 'Contato', { maxLength: 200 }],
  ['unit_cost', 'Preço por unidade (R$)', money],
  ['lead_time_days', 'Entrega em quantos dias', { inputMode: 'numeric' }],
];

function Profit({ price, cost }) {
  const profit = unitProfitCents(price, cost);
  if (profit === null) return null;
  const margin = profitMarginPct(price, cost);
  return (
    <p className={profit < 0 ? 'text-sm font-semibold text-destructive' : 'text-sm text-foreground'}>
      {profit < 0 ? `Prejuízo de ${formatBRL(-profit)} por unidade.` : `Sobram ${formatBRL(profit)} por unidade (${margin}% do preço).`}
    </p>
  );
}

function ProductForm({ clubId, actor, product, onClose }) {
  const { saveProduct, deleteProduct } = useStoreMutations(clubId);
  const confirm = useConfirm();
  const [f, setF] = useState(() => toForm(product));
  const [upload, setUpload] = useState(false);
  const put = (key) => (value) => setF((prev) => ({ ...prev, [key]: value }));
  const set = (key) => (e) => put(key)(e.target.value);
  const pending = saveProduct.isPending || deleteProduct.isPending;

  async function addMedia(files) {
    setUpload(true);
    try {
      for (const file of files) {
        const { url, path, name, type } = await uploadMedia(file, { uid: actor.uid, folder: 'store' });
        setF((prev) => ({ ...prev, media: [...prev.media, { url, path, name, type }] }));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpload(false);
    }
  }
  const setCover = (i) => put('media')([f.media[i], ...f.media.filter((_, j) => j !== i)]);

  async function submit(e) {
    e.preventDefault();
    if (await run(saveProduct, { id: product?.id, actor, payload: toPayload(f) }, product ? 'Produto salvo.' : 'Produto cadastrado.')) onClose();
  }

  async function remove() {
    const ok = await confirm({
      title: `Excluir ${product.name}?`, description: 'As perguntas e avaliações dele também somem. Os pedidos já feitos continuam. Se for só por um tempo, desligue "À venda".', confirmLabel: 'Excluir', destructive: true,
    });
    if (ok && await run(deleteProduct, { id: product.id, actor }, 'Produto excluído.')) onClose();
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <PhotoPicker
        photos={f.media} max={12} videos busy={upload} label="Fotos e vídeos" onAdd={addMedia} onCover={setCover}
        onRemove={(i) => put('media')(f.media.filter((_, j) => j !== i))}
      />
      <Field id="p-name" label="Nome">
        <Input id="p-name" required minLength={2} maxLength={160} value={f.name} onChange={set('name')} placeholder="Ex.: Coleira artesanal" />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="p-price" label="Preço (R$)">
          <Input id="p-price" required value={f.price} onChange={set('price')} {...money} />
        </Field>
        <Field id="p-stock" label="Quantidade" hint="Em branco, o app não conta o estoque.">
          <Input id="p-stock" inputMode="numeric" value={f.stock} onChange={set('stock')} />
        </Field>
      </div>
      <Field id="p-category" label="Categoria">
        <Choice id="p-category" value={f.category} onChange={put('category')} options={CATEGORIES} />
      </Field>
      <Field id="p-description" label="Descrição">
        <Textarea id="p-description" rows={3} maxLength={4000} value={f.description} onChange={set('description')} placeholder="O que é, para quem serve, tamanho, estado" />
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Como a pessoa recebe</legend>
        <FilterChipsRow field="entrega" ariaLabel="Como a pessoa recebe" multiple value={f.delivery_methods} onChange={put('delivery_methods')} options={DELIVERIES} />
      </fieldset>
      {f.delivery_methods.some(needsAddress) && (
        <div className="grid grid-cols-2 gap-4">
          <Field id="p-shipping" label="Frete (R$)" hint="Uma vez por pedido. 0 é grátis; em branco, a combinar.">
            <Input id="p-shipping" inputMode="decimal" value={f.shipping} onChange={set('shipping')} />
          </Field>
          <Field id="p-lead" label="Prazo (dias)">
            <Input id="p-lead" inputMode="numeric" value={f.lead_time_days} onChange={set('lead_time_days')} />
          </Field>
        </div>
      )}

      <More title="Tamanhos, cores e outras opções" hint="Cada opção pode ter preço e quantidade próprios.">
        <Rows rows={f.variants} onChange={put('variants')} fields={VARIANT_FIELDS} blank={{ label: '', price: '', stock: '' }} addLabel="Pôr uma opção" itemLabel="Opção" />
      </More>
      <More title="Mais detalhes" hint="Material, cuidados e preço antes do desconto.">
        <Field id="p-material" label="Material"><Input id="p-material" maxLength={300} value={f.material} onChange={set('material')} /></Field>
        <Field id="p-details" label="Medidas e cuidados"><Textarea id="p-details" rows={2} maxLength={4000} value={f.details} onChange={set('details')} /></Field>
        <Field id="p-compare" label="Preço antes do desconto (R$)" hint="Aparece riscado ao lado do preço."><Input id="p-compare" value={f.compare_at_price} onChange={set('compare_at_price')} {...money} /></Field>
      </More>
      <More title="Só a equipe vê" hint="Custo, fornecedores e anotações.">
        <Field id="p-cost" label="Quanto custou cada um (R$)"><Input id="p-cost" value={f.cost} onChange={set('cost')} {...money} /></Field>
        <Profit price={toCents(f.price)} cost={cents(f.cost)} />
        <Rows rows={f.suppliers} onChange={put('suppliers')} fields={SUPPLIER_FIELDS} blank={{ name: '', contact: '', unit_cost: '', lead_time_days: '' }} addLabel="Pôr um fornecedor" itemLabel="Fornecedor" />
        <Field id="p-notes" label="Anotações"><Textarea id="p-notes" rows={2} maxLength={2000} value={f.internal_notes} onChange={set('internal_notes')} /></Field>
      </More>

      <label className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border px-4 py-2">
        <span>
          <span className="block text-sm font-semibold text-foreground">À venda</span>
          <span className="block text-xs text-muted-foreground">Desligado, só a equipe vê este produto.</span>
        </span>
        <Switch checked={f.forSale} onCheckedChange={put('forSale')} aria-label="À venda" />
      </label>

      <DialogFooter className="gap-2 sm:justify-between">
        {product ? <Button type="button" variant="ghost" className="text-destructive" disabled={pending} onClick={remove}>Excluir produto</Button> : <span />}
        <Button type="submit" disabled={pending || upload}>{pending ? 'Salvando…' : 'Salvar'}</Button>
      </DialogFooter>
    </form>
  );
}

export default function ProductFormDialog({ clubId, actor, productId, onClose }) {
  const product = useProductForEdit(clubId, productId);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{productId ? 'Editar produto' : 'Novo produto'}</DialogTitle>
          <DialogDescription>Nome e preço já bastam. O resto ajuda a vender.</DialogDescription>
        </DialogHeader>
        <QueryState queries={[product]} what="o produto">
          {() => <ProductForm clubId={clubId} actor={actor} product={product.data} onClose={onClose} />}
        </QueryState>
      </DialogContent>
    </Dialog>
  );
}
