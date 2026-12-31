# Module 04: Gestão do abrigo

> O dia a dia do abrigo: animais, adoções, lares temporários, voluntários, feiras, rotina, loja e contas. `src/modules/shelter/`.
> Quase tudo aparece como aba do painel do abrigo. O menu fica em `organizations/domain/adminTabs.js` (ver `02-ORGANIZATIONS.md`).

## §1. Abas do painel

| Aba (`?tab=`) | Componente | Dados em `clubs/{id}/` |
|---|---|---|
| `overview` | `ShelterHomeTab` | O que espera a equipe hoje (`domain/operational/today.js`) |
| `applications` | `ApplicationsList`, `AdoptionDialogs` | `adoption_applications` |
| `health`, `adoptions` | `PetOpsTab` | Registros do pet. Os formulários vêm de `petOpsConfigs.jsx` |
| `numbers` | `ShelterReportTab` | Nada próprio: soma o que as outras abas já guardam (`shelterReport.js`) |
| `tasks` | `components/tasks` | `tasks` |
| `volunteers` | `VolunteersAdminTab` | `volunteers`, `volunteer_participations` |
| `foster` | `FostersAdminTab` | `fosters` |
| `operations` | `ShelterOperationsTab` | Rotina, estoque, patrimônio e manutenção |
| `exhibitions` | `ExhibitionsManager` | `exhibitions`. Na tela é **feira de adoção** |
| `announcements`, `ombud` | `ShelterAnnouncementsTab`, `ShelterOmbudTab` | Comunicados e ouvidoria |
| `store` | `components/store` | Ver `16-STORE.md` |
| `finance` | `ShelterFinanceTab` | `shelter_ledger` (coleção na raiz), **a única** prestação de contas |
| `godparents`, `sponsors`, `certificates` | `ShelterGodparentsTab`, `ShelterSponsorsTab`, `ShelterCertificatesTab` | Padrinhos, parceiros e certidões |
| `documents` | `ShelterDocumentsTab` | `documents`. Rascunho só a administração lê |

## §2. Voluntariado

| Onde | O que faz |
|---|---|
| `/voluntarios`, `/voluntarios/seja`, `/voluntarios/termo` | Apresentação, inscrição e termo |
| `/perfil/voluntario` | Perfil, agenda e horas de quem ajuda |
| `/voluntarios/presenca/:clubId` | Chegada e saída pelo QR do abrigo |

## §3. Regras que não podem mudar sem pensar

- **Dinheiro passa por `shelterLedgerService.js`.** Doação, apadrinhamento e venda usam `addDonationEntry` e `reverseEntry` dentro da própria transação. Lançamento não se apaga: estorna.
- Flag do módulo: `SHELTER_FOUNDATION` ligada mais a flag da aba.
- Quem não é da equipe não lê pedidos, comprovantes, rascunhos nem dados de outras pessoas. Isso vale no Firestore, não só na tela.
- Transação do Firestore: todas as leituras antes das gravações.

## §4. Testes

`src/modules/shelter/**/*.test.*`, `tests/security/{store,shelter-documents,donations}.emulator.mjs`, `tests/mobile/{shelter-panel,tasks,exhibitions,store,team-volunteers}.spec.js`.

---

**Próximo módulo**: `modules/05-ADMIN.md`
