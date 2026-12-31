# Module 03: Communities (Comunidades)

> Grupos por cidade ou por causa: mural, conversas e eventos. `src/modules/communities/`.

## §1. Telas

| Rota | Página | O que faz |
|------|--------|-----------|
| `/comunidade` | `CommunitiesDirectory` | Lista com busca e filtro de lugar (`PlaceFilter`) |
| `/comunidade/criar` | `CreateCommunity` | Formulário único (`CommunityForm`) |
| `/comunidade/:communityId` | `CommunityDetail` | A mesma página para visitante, participante e quem administra |
| `/comunidade/:communityId/eventos/:eventId` | `CommunityEventDetail` | Evento e presença |
| `/entrar/comunidade` | `pages/onboarding/CommunityEntry` | Suas comunidades, código de convite, criar |
| `/mural` | `pages/PublicMuralFeed` | Publicações de abrigos e comunidades juntas |
| `/admin/comunidades` | `AdminCommunities` | Destaque, posição e exclusão, pela plataforma |

Abas (`?tab=`): `mural`, `forum` (na tela, "Conversas"; `&topico=<id>` abre uma), `eventos`, `pessoas` e `config`.
Não existe painel separado: `/comunidade/:id/admin` leva para a página, e as abas antigas são traduzidas em `CommunityDetail`.

## §2. Quem pode o quê

`communityAccess(community, membership, uid)` em `domain/permissions.js`, usado pela tela por `useCommunityAccess`. As regras repetem em `canManageCommunity` e `communityCan`.

| | Visitante | Participante | Com tarefa | Administra | Criou |
|---|---|---|---|---|---|
| Ler tudo, curtir e comentar no mural (com conta) | sim | sim | sim | sim | sim |
| Abrir e responder conversas | não | sim | sim | sim | sim |
| Publicar no mural (`feed`) / cuidar dos eventos (`events`) | não | não | a que recebeu | sim | sim |
| Moderar, mudar dados, cuidar das pessoas | não | não | não | sim | sim |
| Excluir a comunidade | não | não | não | não | sim |

A plataforma pode tudo. Destaque e posição na lista são só dela.

## §3. Código

- `services/communityService.js`: comunidade, participantes, eventos e presença.
- `services/communityContentService.js`: mural, comentários, conversas, respostas e enquete.
- `hooks/useCommunities.js` e `hooks/useCommunityContent.js`: uma ação por hook, que relê as listas certas.
- `components/`: uma aba por arquivo (`MuralTab`, `ForumTab`, `EventsTab`, `PeopleTab`, `SettingsTab`).
- Publicação e comentários são os mesmos do abrigo: `src/components/PostCard.jsx` e `PostComments.jsx`.

## §4. Dados

`communities`, `community_members` (`{comunidade}_{uid}`), `community_posts`, `community_post_likes`, `community_post_comments`, `community_forum_threads` (com `poll_votes`), `community_forum_messages`, `community_events`, `community_event_rsvps`.

- Excluir apaga o conteúdo antes e o documento da comunidade por último, porque as regras consultam o documento.
- O nome gravado com o texto vem de `personName` (`core/utils/person`): nunca o e-mail.
- "Só abre quem tem o link" tira da lista, da busca e do mural aberto. Não é sigilo: o conteúdo continua público para quem tem o endereço.

---

**Próximo módulo**: `modules/04-SHELTER.md`
