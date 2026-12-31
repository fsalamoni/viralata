/** Loja no painel do abrigo: situação, pedidos, produtos, perguntas, vendas e ajustes. */
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3, ExternalLink, MessageCircleQuestion, Package, Settings2, ShoppingBag, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ORDER_STATUS, PRODUCT_STATUS } from '@/modules/shelter/domain/store/products';
import {
  useStoreMutations, useStoreOrders, useStoreProducts, useStoreQuestions, useStoreSettings,
} from '@/modules/shelter/hooks/useShelterStore';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';
import ProductsPanel from './ProductsPanel';
import StoreOrdersPanel from './StoreOrdersPanel';
import StoreQuestionsPanel from './StoreQuestionsPanel';
import StoreSalesPanel from './StoreSalesPanel';
import StoreSettingsPanel from './StoreSettingsPanel';

const TABS = [
  { key: 'orders', label: 'Pedidos', icon: ShoppingBag, Panel: StoreOrdersPanel },
  { key: 'products', label: 'Produtos', icon: Package, Panel: ProductsPanel },
  { key: 'questions', label: 'Perguntas', icon: MessageCircleQuestion, Panel: StoreQuestionsPanel },
  { key: 'sales', label: 'Vendas', icon: BarChart3, Panel: StoreSalesPanel },
  { key: 'settings', label: 'Ajustes', icon: Settings2, Panel: StoreSettingsPanel },
];

/** Publicada ou não, o que falta e o botão que resolve. */
function StoreStatus({ club, settings, products, onPublish, pending, goTo }) {
  const published = settings.public_visible;
  const hasPayment = settings.pix_key || settings.external_checkout_url;
  const empty = products && !products.some((p) => p.status === PRODUCT_STATUS.ACTIVE);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="min-w-0 flex-[1_1_16rem]">
        <Badge variant={published ? 'success' : 'warning'}>{published ? 'Loja publicada' : 'Só a equipe vê'}</Badge>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {empty
            ? 'Cadastre um produto e coloque à venda para começar.'
            : published ? 'Aparece na página do abrigo e recebe pedidos.' : 'Confira os produtos e publique quando estiver pronto.'}
          {!hasPayment && (
            <> Sem chave Pix, o pagamento fica a combinar. <button type="button" onClick={() => goTo('settings')} className="font-semibold text-primary hover:underline">Pôr a chave Pix</button></>
          )}
        </p>
      </div>
      {published
        ? (
          <>
            <Button asChild variant="outline"><Link to={`/organizacoes/${club.id}?tab=store`}><ExternalLink className="h-4 w-4" aria-hidden="true" /> Ver a loja</Link></Button>
            <Button variant="ghost" disabled={pending} onClick={() => onPublish(false)}>Tirar do ar</Button>
          </>
        )
        : <Button disabled={pending || empty} onClick={() => onPublish(true)}>Publicar a loja</Button>}
    </div>
  );
}

function OpenStore({ club, actor, clubId, goTo }) {
  const { data: settings } = useStoreSettings(clubId);
  const { saveSettings } = useStoreMutations(clubId);
  const open = async () => {
    const payload = {
      ...settings, enabled: true, public_visible: false,
      contact_whatsapp: settings?.contact_whatsapp || club.whatsapp_number || club.contact_phone || '',
    };
    if (await run(saveSettings, { actor, payload }, 'Loja aberta. Cadastre o primeiro produto.')) goTo('products');
  };
  return (
    <EmptyState
      icon={Store}
      title="Venda para ajudar os animais"
      description="Camisetas, artesanato, brechó, ração: você cadastra os produtos, recebe os pedidos aqui e o dinheiro cai direto na conta do abrigo. O público só vê quando você publicar."
      action={<Button disabled={saveSettings.isPending} onClick={open}>Abrir a loja</Button>}
    />
  );
}

export default function StoreAdmin({ club, actor }) {
  const clubId = club.id;
  const [params, setParams] = useSearchParams();
  const confirm = useConfirm();
  const settings = useStoreSettings(clubId);
  const enabled = Boolean(settings.data?.enabled);
  const { data: products } = useStoreProducts(enabled ? clubId : null);
  const { data: orders = [] } = useStoreOrders(enabled ? clubId : null);
  const { data: questions = [] } = useStoreQuestions(enabled ? clubId : null);
  const { saveSettings } = useStoreMutations(clubId);

  const active = TABS.some((t) => t.key === params.get('loja')) ? params.get('loja') : 'orders';
  const goTo = (loja) => setParams({ tab: 'store', loja }, { replace: true });
  const waiting = {
    orders: orders.filter((o) => o.status === ORDER_STATUS.PENDING).length,
    questions: questions.filter((q) => !q.answer).length,
  };

  const publish = async (visible) => {
    if (!visible && !await confirm({
      title: 'Tirar a loja do ar?', description: 'O público deixa de ver os produtos e ninguém faz pedidos novos. Os pedidos em andamento continuam aqui.', confirmLabel: 'Tirar do ar',
    })) return;
    run(saveSettings, { actor, payload: { ...settings.data, public_visible: visible } }, visible ? 'Loja publicada.' : 'Loja fora do ar.');
  };

  return (
    <QueryState queries={[settings]} what="a loja">
      {() => (enabled ? (
        <div className="space-y-5">
          <StoreStatus club={club} settings={settings.data} products={products} onPublish={publish} pending={saveSettings.isPending} goTo={goTo} />
          <Tabs value={active} onValueChange={goTo}>
            <TabsList className="mb-5 h-auto w-full overflow-x-auto rounded-xl">
              {TABS.map(({ key, label, icon: Icon }) => (
                <TabsTrigger key={key} value={key} className="min-h-10 flex-auto gap-1.5 rounded-lg px-2 sm:px-3">
                  <Icon className="hidden h-4 w-4 sm:block" aria-hidden="true" /> {label}
                  {waiting[key] > 0 && <Badge className="px-1.5">{waiting[key]}</Badge>}
                </TabsTrigger>
              ))}
            </TabsList>
            {TABS.map(({ key, Panel }) => (
              <TabsContent key={key} value={key} className="mt-0"><Panel clubId={clubId} actor={actor} /></TabsContent>
            ))}
          </Tabs>
        </div>
      ) : <OpenStore club={club} clubId={clubId} actor={actor} goTo={goTo} />)}
    </QueryState>
  );
}
