# Module 02: Abrigos e ONGs

> A página pública do abrigo, a equipe, as doações e o painel de quem administra. `src/modules/organizations/`.
> No banco o abrigo é `clubs/{id}` (nome herdado). Não renomear as coleções.

## §1. Telas

| Onde | Componente | O que faz |
|---|---|---|
| `/organizacoes` | `ClubsDirectory` | Todos os abrigos, os da cidade da pessoa primeiro (`domain/directory.js`) |
| `/organizacoes/criar` | `CreateClub` | Cadastro do abrigo |
| `/organizacoes/:orgId` (`?tab=...`) | `ClubDetail` | Página pública. Link com `?tab=` rola até a aba |
| `/organizacoes/:orgId/admin` (`?tab=...`) | `OrganizationAdminPanel` | Painel da equipe |
| `/organizacoes/:orgId/eventos` e `/eventos/:eventId` | `ClubEvents`, `EventDetail` | Eventos |
| `/organizacoes/:orgId/documentos/:docId` | `ShelterDocument` | Documento publicado (módulo `shelter`) |

## §2. Painel

`domain/adminTabs.js` é a única lista do menu: grupos, abas, a permissão que cada aba pede (`needs`) e as flags que a ligam. **Quem não pode usar a aba não a vê.** No endereço vai só a chave (`?tab=applications`). Aba nova: acrescentar ali e em `OrganizationAdminPanel`. Nome antigo que ainda aparece em avisos entra em `RENAMED`.

A maior parte das abas mora em `src/modules/shelter` (ver `04-SHELTER.md`).

## §3. Equipe

- `club_members/{club}_{uid}`, com papel (`admin` ou `member`) e permissões (`domain/memberPermissions.js`). A cópia que o público lê é `club_members_public`.
- Quem criou o abrigo (`clubs.created_by`) sempre conta como administração, qualquer que seja o papel gravado.
- O id de um abrigo novo começa com o uid de quem cria (`newOwnedId`); as regras recusam outro. O mesmo vale para `pets`.
- Abrigo com animal para adoção não pode ser excluído (`deleteClub`).
- Entrar: código, pedido ou convite (`TeamInvite`). Sair: `LeaveTeamButton`. O abrigo nunca fica sem quem administre (`adminsWithout` em `clubService.js`).
- Cada pessoa edita e esconde os próprios dados em **Meus dados**, na aba Equipe da página pública.

## §4. Doações

O dinheiro vai direto de quem doa para o abrigo. O app divulga a campanha, recebe o comprovante e faz as contas.

| Dado | Onde |
|---|---|
| Campanha | `club_donations/{id}` (`raised` é o arrecadado, `status` `active` ou `concluded`) |
| Comprovante | `club_donation_receipts/{id}` (`pending`, `confirmed`, `rejected`) |
| Arquivo do comprovante | `shelter_receipts/{uid}/{clubId}/`, pasta fechada. **Nunca** `uploads/`, que é pública |

- **Confirmar** (`recordDonation`) é uma transação só: soma na campanha, marca o comprovante com `confirmed_amount` e `entry_id`, e lança na prestação de contas quando quem confirma pode lançar. **Desfazer** (`undoDonation`) estorna tudo.
- Quem doou é avisado quando o abrigo confirma ou diz que não chegou. A equipe com a permissão `donations` é avisada de comprovante novo.
- Campanha com comprovante não precisa ser apagada: **Encerrar** a tira do ar e guarda o histórico.
- O aceite da Política de Doações grava `terms_version` no comprovante.

## §5. Testes

`src/modules/organizations/**/*.test.*`, `tests/security/{club-members,donations}.emulator.mjs`, `tests/mobile/{donations,shelter-panel,team-events,team-volunteers}.spec.js`.

---

**Próximo módulo**: `modules/03-COMMUNITIES.md`
