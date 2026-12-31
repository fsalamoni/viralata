# Módulo 11: Quem adota

> `src/modules/adopter/`: a página "Minhas adoções" (`/meu-painel`).

## O que a página mostra
1. **Conte como seu pet está**: etapas do pós-adoção que já podem ser respondidas ou chegam em 30 dias.
2. **Pedidos**: numa lista só, os feitos a abrigos (`clubs/{id}/adoption_workflow`) e os feitos a tutores (`adoption_interests`). Cada um diz em que pé está e qual o próximo passo. Os encerrados ficam recolhidos.
3. **Favoritos** (`users/{uid}.favorites`).

`/meus-interesses`, `/perfil#adocoes` e `/adoptions` redirecionam para ela.

## Onde está cada coisa
| Arquivo | O que faz |
|---|---|
| `domain/requests.js` | Junta as duas origens (`mergeRequests`) e traduz a situação (`requestState`) |
| `hooks/useMyRequests.js` | Pedidos com o pet de cada um, e acompanhamentos que chegam |
| `components/MyRequests.jsx` | Lista de pedidos |
| `pages/MyAdoptions.jsx` | A página |

O pedido em si é feito em `src/pages/AdoptionWizard.jsx` (`/quero-adotar/:petId`) e acompanhado em `src/pages/AdoptionDetail.jsx`. Perfil (`/perfil`) é a lista de atalhos da pessoa; avisos, aparência e exclusão de conta ficam em `/preferencias`.
