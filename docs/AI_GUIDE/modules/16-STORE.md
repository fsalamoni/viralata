# Module 16: Store (Loja do abrigo e Mercado)

> Produtos, carrinho, pedidos, perguntas e avaliações. `src/modules/shelter/{domain,components,hooks,services}` (arquivos `store`).
> Flags: `SHELTER_STORE_V1` (loja) e `PLATFORM_MARKETPLACE_V1` (Mercado). O dinheiro vai direto de quem compra para o abrigo.

## §1. Telas

| Onde | Componente | O que faz |
|------|------------|-----------|
| `/organizacoes/:orgId?tab=store` | `ShelterStorePublicTab` | Loja de um abrigo. `&produto=<id>` abre o produto (é o link de compartilhar) |
| `/mercado` | `MarketplacePage` | Produtos de todas as lojas publicadas |
| `/meus-pedidos` | `MyOrdersPage` | O que acontece agora em cada compra, como pagar, desistir, avaliar |
| Painel, aba Loja (`&loja=`) | `StoreAdmin` | `orders`, `products`, `questions`, `sales`, `settings` |

`StoreShelf` é a vitrine das duas telas públicas; `CartButton` e `CheckoutDialog`, a compra.

## §2. Pedido

`pending` → `confirmed` → `paid` → `shipped` → `delivered`, ou `cancelled`. `orderNextStep` dá o botão de cada passo; `orderStatusLabel` troca as palavras para quem retira no abrigo.

- Um pedido por abrigo. Antes de enviar, `refreshCart` relê os produtos: se preço, estoque ou entrega mudou, nada é enviado e a pessoa vê o que mudou.
- **A pessoa só vê como pagar depois que o abrigo confirma.**
- Confirmar tira do estoque; cancelar devolve (`stock_applied`).
- Frete: um valor por pedido, o maior entre os itens. Produto sem frete preenchido fica "a combinar", e a equipe informa o valor ao confirmar, que entra no total.
- Quem comprou desiste enquanto o pedido está `pending`.
- Avalia só quem recebeu, uma vez por produto (o id da avaliação é o `uid`). Avaliar de novo troca a anterior.

## §3. Quem pode o quê

Cuida da loja quem tem a permissão `animals` no abrigo (`shelterCanManage` nas regras). As regras de `store_orders` recusam: pedido que nasce pago, pedido em loja fechada, equipe mudando itens ou cobrando além de produtos e frete, comprador mudando qualquer coisa além de desistir.

## §4. Dados

`clubs/{id}/store_settings/main`, `store_products/{id}` (público; custo e fornecedores em `private/main`), `store_products/{id}/reviews/{uid}`, `store_products/{id}/questions/{id}`, `store_orders/{id}`. Valores em centavos.

Testes: `tests/mobile/store.spec.js` (compra inteira) e `tests/security/store.emulator.mjs` (regras).
