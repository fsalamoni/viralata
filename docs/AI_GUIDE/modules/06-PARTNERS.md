# Módulo 06: Parceiros e banners

> Quem anuncia na plataforma e os banners de cada um. Refeito em 2026-12-31 (`15-RECENT-FIXES.md`).

## §1. O que existe

| Onde | O quê |
|---|---|
| `/admin/parceiros` | Tela única da administração: parceiros, banners de cada um, vistas e cliques do mês e no total. |
| `/feed`, `/pet/:petId`, `/comunidade/:id` | O banner, com o aviso "Publicidade" e um botão para fechar. |

O banner só aparece com a flag `PUBLIC_PARTNER_BANNERS_V1` ligada e quando há um banner ativo, dentro das datas, para aquela posição. Sem banner, nada ocupa o lugar.

## §2. Arquivos (`src/modules/partners/`)

| Arquivo | Responsabilidade |
|---|---|
| `domain/banner.js` | Posições, situação (no ar, agendado, encerrado, pausado), sorteio e validação. Testado em `banner.test.js`. |
| `services/partnersService.js` | Leitura, gravação, auditoria e contagem. |
| `hooks/usePartners.js` | Consultas e ações com aviso de sucesso ou erro. |
| `components/PartnerBanner.jsx` | O banner para o público: `<PartnerBanner position="feed_inline" />`. |
| `pages/AdminPartners.jsx` | A tela da administração. |

## §3. Regras do negócio

- `startDate` e `endDate` são dias (`AAAA-MM-DD`), sem hora. O último dia vale até o fim. Sem datas, fica no ar até ser pausado.
- Havendo mais de um banner na posição, um é sorteado a cada visita, sem repetir o anterior.
- A vista conta quando metade do banner aparece na tela, uma vez por página aberta. Robôs não contam.
- Fechar o banner vale até a pessoa sair do site.
- Cada vista ou clique vira um documento só com tipo, posição, mês e hora: nada identifica a pessoa.
- O contato do parceiro e as anotações só a administração lê. O público lê apenas banners ativos.

## §4. Posição nova

1. Acrescentar em `BANNER_POSITIONS`.
2. Colocar `<PartnerBanner position="..." />` na página.

Só entra na lista posição que tem lugar em alguma tela.

## §5. Não confundir

- Patrocinadores e parceiros **de um abrigo** são outra coisa e ficam no painel do abrigo.
- Anúncios de rede (Google AdSense e afins) usam `AdSlot` e a flag `AD_SLOTS`: ver `docs/AD_PROVIDERS.md`.

## §6. Dados

Ver `02-DATA-MODEL.md` §7. Imagens ficam em `uploads/{uid}/partners/` no Storage.
