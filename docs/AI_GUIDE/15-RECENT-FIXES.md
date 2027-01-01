# 15-RECENT-FIXES.md — Últimos 30 Dias

> **Atualizado em 2026-08-03** (sw-v75..v97)
>
> Documento vivo. **SEMPRE** verificar antes de fixar um bug — pode já
> ter sido corrigido.

---

## §1. Hotfixes PWA em Cadeia (2026-07-22)

### §1.1. sw-v72.5 — MessageSquare undefined

**Data**: 2026-07-22
**Severidade**: ALTA (quebrava PetDetailV3 em produção)
**Sintoma**: `MessageSquare is not defined` ao abrir detalhe de pet.
**Causa raiz**: `MessageSquare` adicionado ao JSX mas não ao import
de `lucide-react`. Build (Vite + tree-shaking) não pegou.
**Fix**: adicionar ao import + script de validação.
**D-**: `D-PET-OPS-LUCIDE-IMPORT`.
**Arquivos**:
- `src/modules/pets/pages/PetDetailV3.jsx`
- `scripts/validate-lucide-imports.mjs` (NEW)

**Commits**:
- sw-v72.5 fix

### §1.2. sw-v73.1 — Auto-unregister stale SWs

**Data**: 2026-07-22
**Severidade**: MÉDIA (UX ruim, não quebrava)
**Sintoma**: bundle deployed correto mas user via bundle stale.
**Causa raiz**: SW v72 cacheado, check contra URL inexistente → HTML
fallback → update falhava silenciosamente.
**Fix**: `unregisterStaleAndMaybeReload()` no `window 'load'`.
**D-**: `D-PWA-STALE-UNREGISTER`.

### §1.3. sw-v73.2 — Unregister ALWAYS

**Data**: 2026-07-22
**Severidade**: MÉDIA
**Sintoma**: sw-v73.1 não funcionava.
**Causa raiz**: `if (!PWA_ENABLED) return` early-return impedia a
lógica de unregister.
**Fix**: refatorar para rodar SEMPRE.
**D-**: `D-PWA-UNREGISTER-ALWAYS`.

### §1.4. sw-v73.3 — canEdit ReferenceError

**Data**: 2026-07-22
**Severidade**: ALTA (quebrava `/pets/<id>`)
**Sintoma**: `ReferenceError: canEdit is not defined`.
**Causa raiz**: `canEdit` renomeado para `canEditHistory` em escopo do
componente, mas usado na linha 770 com nome antigo.
**Fix**: `canEdit` → `canEditHistory` em `PetDetailV3.jsx:770`.
**D-**: `D-PET-DETAIL-RUNTIME-TEST` (runtime test teria pego).
**Arquivos**:
- `src/modules/pets/pages/PetDetailV3.jsx`
- `src/modules/pets/pages/PetDetailV3.runtime.test.jsx` (NEW)

### §1.5. sw-v73.3 — Defer Reload

**Data**: 2026-07-22
**Severidade**: ALTA (UX destrutivo)
**Sintoma**: "trava" na página /voluntarios/seja ao clicar em "Aceitar
e continuar" após digitar.
**Causa raiz**: reload de 50ms disparava no meio de interação.
**Fix**: track user activity via `pwa-stale-last-activity` (sessionStorage).
Se interagiu < 5s, defer 5s.
**D-**: `D-PWA-STALE-UNREGISTER-DEFER`.

---

## §2. Auditoria Completa 2026-07-23

### §2.1. Test fixes (4 testes quebrados)

| # | Test | Problema | Fix |
|---|------|----------|-----|
| 1 | `ShelterAdminDashboard.test.jsx` | Importava named export mas só tem `export default` | `.default` no dynamic import |
| 2 | `searchService.test.js` (foster) | Esperava `fosters` mas TASK-312 introduziu `search_fosters` | Atualizar para `search_fosters` |
| 3 | `volunteerAssignmentService.test.js` | Misturava `import` ESM e `require` CJS | Converter para ESM puro |
| 4 | `ErrorState.test.jsx` | Esperava prop `message` mas usa `title`/`description` | Atualizar para `title`/`description` |

**Commits**:
- `3bfad320` — fix(tests): corrige 3 testes
- `604bc6d2` — fix(tests): ErrorState prop mismatch + docs

### §2.2. Documentação (3 docs atualizados + 1 novo)

| Doc | Mudança |
|-----|---------|
| `docs/AI_CONTEXT.md` | Adicionado sw-v72.5..sw-v73.3 hotfixes |
| `docs/ROADMAP.md` | Seção "Hotfixes PWA em cadeia" + sw-v73 |
| `docs/AUDITS/AUDIT_FULL_2026-07-23.md` (NEW) | Relatório completo |

---

## §3. Pet Ops V3 — TASK-V3-PET-OPS-LOG (2026-07-22)

### §3.1. sw-v72.4 — Pet Ops V3

**Data**: 2026-07-22
**Severidade**: N/A (feature)
**Descrição**: TASK-V3-PET-OPS-LOG — implementar sistema completo de
gestão de pets para admins.

**Componentes novos**:
- `src/modules/pets/services/petLogService.js` (NEW)
- `src/modules/pets/services/petNotesService.js` (NEW)
- `src/modules/pets/services/petTimelineService.js` (NEW)
- `src/modules/pets/components/PetLog.jsx` (NEW)
- `src/modules/pets/components/PetNotes.jsx` (NEW)
- `src/modules/pets/components/PetTimelineView.jsx` (NEW)
- `src/modules/organizations/components/PetsOpsTable.jsx` (NEW)

**Modificações**:
- `src/modules/pets/pages/PetDetailV3.jsx` — 3 novas tabs + hash router
- `src/modules/pets/services/petService.js` — `getNextPetSeq()` + log em CRUD
- `firestore.rules` — regras para pet_log, pet_notes, pet_seq_counter

**Tests novos**:
- `petLogService.test.js`
- `petNotesService.test.js`
- `petTimelineService.test.js`
- `PetNotes.runtime.test.jsx`
- `PetLog.runtime.test.jsx`
- `PetTimelineView.runtime.test.jsx`
- `PetsOpsTable.runtime.test.jsx`

**PR**: #198
**Documentação**: `docs/REGENCY_PET_OPS_V3.md`

---

## §4. Outros Fixes Recentes (resumo)

### §4.1. sw-v72 — PetDetailView V3 Redesign

**Data**: 2026-07-22
**PR**: #194
**Descrição**: redesign completo do PetDetailView (público).
**D-**: `D-PET-PUBLIC-V2-HERO`, `D-PET-PUBLIC-V2-SEM-ADMIN`.

### §4.2. sw-v72.1 — PetDetailView Polish

**Data**: 2026-07-22
**PR**: #195
**Descrição**: ajustes finos no PetDetailView.

### §4.3. sw-v72.2 — GENDER_LABEL Restore

**Data**: 2026-07-22
**PR**: #196
**Descrição**: `GENDER_LABEL[pet.gender] || pet.gender` para fallback.
**D-**: `D-LABEL-FALLBACK`.

### §4.4. sw-v72.3 — ClubDetail Painel Fix

**Data**: 2026-07-22
**PR**: #197
**Descrição**: 1 botão Painel no topo, link `/organizacoes/` (plural).
**D-**: `D-CLUB-DETAIL-PANEL-UNICO`, `D-LINK-PLURAL-ORGS`.

---

## §5. Histórico Compacto (TASK anteriores)

### §5.1. TASK-022 (V3 Redesign Loop v2)

- 16/16 páginas redesignadas
- Documentação V3 (21 V3s)
- Feature flags implementadas

### §5.2. TASK-V3-PARTNER-1

- 11 sprints (paralelo PickleRush)
- Espaço publicitário
- LGPD compliant

### §5.3. TASK-V3-PET-DETAIL-VIEW

- PetDetailView V3
- 4 sub-tasks (TASK-001 a TASK-004)

### §5.4. BUGS-15..31

- 17 bugs corrigidos
- sw-v63/v64/v65/v66

---

## §6. Métricas (2026-07-24)

| Métrica | Valor |
|---------|-------|
| Total tests passing | ~1700+ |
| Total test files | 189 |
| Total source files | 839 |
| Total docs | 80+ (com AI_GUIDE: ~95) |
| Total tasks SCRUM done | 711/742 (95.8%) |
| Bundle deployed | sw-v73 (12825 bytes) |
| Bundle principal | index-DKT4N-aG.js (250541 bytes) |
| Routes | 79 |
| Match blocks (Firestore rules) | 104 |
| Hotfixes PWA cadeia | 5 (sw-v72.5..sw-v73.3) |

---

## §7. Workflow de Adicionar a este Doc

Quando um bug for corrigido:

1. Identificar seção apropriada (PWA, Test, UI, etc)
2. Adicionar entrada com:
   - Data
   - Severidade
   - Sintoma
   - Causa raiz
   - Fix
   - D-* relacionada (se aplicável)
   - Commits
3. Se a D-* não existir, criar em `13-DECISIONS.md`
4. Commitar + push + deploy

---

**Próxima leitura**: `16-AGENT-ONBOARDING.md` (onboarding).

### §Y. VolunteerSignup Erro (2026-07-27)

**Data**: 2026-07-27
**Severidade**: ALTA (quebrava fluxo de inscrição de voluntários)
**Sintoma**: User clica "Aceitar e continuar" → erro
"Missing or insufficient permissions" + React error #31.

**Causa raiz (2 bugs)**:
1. **Toast API errada**: `toast({title, description, variant})` (shadcn) ao
   invés de `toast.error(msg, { description })` (sonner). Causou
   React error #31.
2. **signature_text missing**: `setDoc({merge: true})` no primeiro write
   é `create`. Rule `volunteer_profile` exigia `signature_text` no
   create mas service não enviava. Causou Permission denied.

**D-***:
- D-TOAST-SONNER-API: sempre usar sonner API
- D-VOLUNTEER-SIGNATURE: sempre incluir signature_text no update

**Fix**:
- `src/pages/VolunteerSignup.jsx`: 9 calls de toast() convertidos
- `src/modules/shelter/services/volunteerProfileService.js`:
  signature_text + signature_hash_input adicionados
- SW bump v74 → v75

**Tests**:
- `src/pages/VolunteerSignup.runtime.test.jsx`: 5 tests (era 1)
- Console error spy detecta React #31

**Documentação**:
- `docs/AI_GUIDE/28-VOLUNTEER-SIGNUP-BUGFIX.md` (NEW, 8KB)

sw-v75

---

## §8. VolunteerSignup Debug Cycle (sw-v75..v91, 2026-07-27..31)

**Severidade**: ALTA (quebrava fluxo crítico de inscrição de voluntários)
**Duração total**: 5 dias, 17 deploys
**RCA completo**: `28-VOLUNTEER-SIGNUP-BUGFIX.md`

### §8.1. Linha do tempo

| Deploy | Data | Issue | Fix | D-* |
|--------|------|-------|-----|-----|
| **sw-v75** | 2026-07-27 | React #31 + Permission denied no `volunteer_profile` | toast API (sonner) + signature_text no setDoc | D-TOAST-SONNER-API, D-VOLUNTEER-SIGNATURE-FIELD, D-FIRESTORE-CREATE-VALIDATION |
| sw-v76 | 2026-07-27 | Permission denied persistia | debug logging | (debug) |
| sw-v77 | 2026-07-27 | Idem | try/catch detalhado | (debug) |
| sw-v78 | 2026-07-27 | Idem | FULL CONTEXT log | (debug) |
| TEMP-DIAG | 2026-07-27 | Rule create estrita | TEMP-DIAG relaxado (isAppCheckVerified) | (diag) |
| sw-v79 | 2026-07-28 | Permission denied no perfil | 6 toasts + radius_km/notes null | (subset de D-TOAST-SONNER-API) |
| **sw-v80** | 2026-07-28 | zod null + undefined | conditional spread + remove logs + restore rules | D-FIRESTORE-NO-UNDEFINED, D-ZOD-NO-NULL-OPTIONAL, D-VOLUNTEER-SIGN-MIN-3 |
| sw-v81 | 2026-07-28 | signature vazio no join | sessionStorage persistence | D-VOLUNTEER-SIGN-PERSIST |
| **sw-v82** | 2026-07-28 | signature vazio ainda | profile.signature_text fonte canônica | D-VOLUNTEER-SIGNATURE-SOURCE |
| sw-v82.5 | 2026-07-29 | Permission denied em `clubs/.../volunteers` create | TEMP-DIAG-VOL (remove isAppCheckVerified) | (diag) |
| **sw-v83** | 2026-07-29 | Idem | rule ULTRA relaxada + logs TEMP-DIAG-VOL | (debug profundo) |
| **sw-v84** | 2026-07-29 | "Voluntário já está na rostagem" (genérico) | READ rule relaxada + getDoc try/catch | D-DEBUG-FIRESTORE-RULES-LEVEL-2 |
| **sw-v85** | 2026-07-29 | Idem (race condition) | join idempotente (doc já existe = success) | D-IDEMPOTENT-JOIN |
| **sw-v86** | 2026-07-29 | Idem | RESTAURAR rules completas (defense in depth) | D-VOLUNTEER-JOIN-RULE |
| sw-v87 | 2026-07-30 | React #306 aba volunteers painel | queryKey com primitivos | D-REACT-QUERY-KEY-PRIMITIVES |
| sw-v88 | 2026-07-30 | React #306 persiste | render counter threshold 50 | D-DEBUG-RENDER-COUNTER |
| sw-v89 | 2026-07-30 | React #306 persiste | render counter threshold 3 | (D-DEBUG-RENDER-COUNTER) |
| sw-v90 | 2026-07-30 | React #306 persiste | aba volunteers desabilitada (`false &&`) | (debug) |
| **sw-v91** | 2026-07-30 | `false &&` removido por tree-shaking | `SHOW_VOLUNTEERS_TAB` constante de módulo | D-MODULE-LEVEL-CONSTANTS-NO-TREE-SHAKE |

### §8.2. Lições aprendidas

#### 1. **Múltiplas camadas de bugs podem mascarar a causa raiz**
O sw-v75 começou com 2 bugs visíveis (toast + permission). sw-v80..v86
revelaram mais 4 bugs (undefined, zod null, signature vazio, race
condition). **Sempre auditar TODAS as camadas** (UI + Hook + Service +
Rules + Zod) em bugs críticos.

#### 2. **Defense-in-depth não é opcional**
sw-v85 (idempotência) + sw-v86 (rules estritas) + sw-v84 (try/catch
no getDoc) juntos formam **defesa em 3 camadas**:
- Service: idempotente (chamar 2x = mesmo resultado)
- Rules: estritas (defense final)
- getDoc: try/catch defensivo (não bloqueia fluxo em race condition)

#### 3. **Stack trace é rei**
React #306 só foi identificado como queryKey object em **sw-v87**,
depois de análise exaustiva da stack trace (`onSubscribe → subscribe
→ setData → batch → setTimeout → render`). **Sempre ler a stack
completa, não só o erro genérico.**

#### 4. **Esbuild tree-shaking é agressivo**
sw-v90 (`false &&` removido) → sw-v91 (constante de módulo). Esbuild
remove código dead-code incluindo `false &&`. **Constantes de debug
DEVEM ser módulo-level.**

#### 5. **Render counters podem não capturar loops síncronos**
sw-v88 (threshold 50) não disparou antes do React #306. sw-v89
(threshold 3) também não. Loops síncronos disparam #306 antes do
threshold. **Para loops muito rápidos, usar DESABILITAÇÃO de componente
(feature flag local) como teste de isolamento.**

### §8.3. Workflow recomendado para bugs críticos persistentes

Quando um bug persiste por 3+ deploys sem solução:

1. **Adicionar logs estruturados** no service (`[TEMP-DIAG-...]` com
   payload completo + stack do erro)
2. **Simplificar a rule gradualmente** (nível 1: remove isAppCheckVerified;
   nível 2: remove isPlatformAdmin; nível 3: ULTRA relaxada)
3. **Adicionar try/catch defensivo** em todos os getDoc/setDoc
4. **Adicionar idempotência** se for mutation de create
5. **Analisar stack trace completa** (não só mensagem genérico)
6. **DESABILITAR o componente** (constante de módulo `SHOW_X = false`)
   para isolar se é específico do componente
7. **Se mesmo assim persiste**: bug é em **outro lugar** (provider, query
   global, etc). Investigar fora do componente.

### §8.4. Commits principais

- `c1468a6b` — sw-v75 (toast + signature_text)
- `ea415856` — sw-v80 (zod null + restore rules)
- `6bfb1688` — sw-v81 (sessionStorage)
- `312cc6ea` — sw-v82 (profile.signature_text)
- `e9a412bb` — sw-v82.5 (TEMP-DIAG-VOL firestore.rules)
- `2213e9dc` — sw-v85 (idempotente)
- `cb41a53a` — sw-v86 (rules restauradas)
- `f28aed4d` — sw-v87 (queryKey primitivos)
- `09ddef7d` — sw-v91 (constante módulo)

### §8.5. Métricas

- **17 deploys** em 5 dias
- **9 decisões D-*** criadas
- **10 hooks** corrigidos (D-REACT-QUERY-KEY-PRIMITIVES — **DIAGNÓSTICO INCORRETO, ver §9**)
- **3 regras Firestore** ajustadas (read/create/volunteers)
- **80+ tests** passando (volunteerProfileService + hooks)
- **Bundle final**: `index-Bv_OCvQE.js` + `OrganizationAdminPanel-*.js`

### §8.6. ⚠️ CORREÇÃO POSTERIOR (sw-v92, 2026-07-31)

O diagnóstico de sw-v87 (D-REACT-QUERY-KEY-PRIMITIVES) estava
**INCORRETO**. A causa raiz REAL do React #306 foi descoberta em
sw-v92 (commit 0ced567e): **13 componentes carregados via `React.lazy()`
tinham apenas named export, sem `export default`**. Ver **§9** abaixo.

---

## §9. Correções Definitivas (sw-v92..v97, 2026-07-31)

### §9.1. Contexto

Após o ciclo de fixes sw-v75..v91 (VolunteerSignup), 5 problemas
persistiam:

1. **React #306 na aba volunteers do painel admin** (ciclos
   sw-v87..v91 não resolveram)
2. **"Não foi possível carregar esta aba"** em outras abas do painel
3. **Permission-denied** em prontuário/vacinas/cuidados/histórico de pets
4. **Permission-denied** em contratos, forum, donations
5. **Cloud Function `generateVolunteerCertificate` quebrando** em runtime

O Claude (sw-v92..v97) fez uma varredura completa e corrigiu 5
problemas sistêmicos de uma vez.

### §9.2. sw-v92 — React #306 + 9 abas do painel

**Commit**: `0ced567e` (2026-07-31 00:20)

**Causa raiz REAL**: 13 componentes carregados via `React.lazy()` no
painel admin tinham apenas **named export**, sem `export default`.
Ao resolver, o `module.default` era `undefined` → React #306 "Element
type is invalid... Lazy element type must resolve to a class or
function" — capturado pelo ErrorBoundary como "Não foi possível
carregar esta aba".

**O diagnóstico anterior (sw-v87, D-REACT-QUERY-KEY-PRIMITIVES) estava
ERRADO**: React Query 5 faz hash determinístico do queryKey via
`hashKey`. Objetos com mesmo conteúdo (mesmo recriados) têm o mesmo
hash. Portanto, `queryKey: [..., options]` NÃO causa loop.

**Componentes corrigidos (13)**: ver **D-LAZY-DEFAULT-EXPORT** em
`13-DECISIONS.md` §11.

**Resultado**:
- ✅ Painel volunteers REABILITADO (removeu `SHOW_VOLUNTEERS_TAB = false`)
- ✅ 9 abas do abrigo funcionando (kanban, exhibitions, volunteers,
  medical, medications, timeline, fosters, donations, finance)
- ✅ 4 rotas funcionando (MyContracts, ShelterContractsList,
  ShelterInterviewsList, PostAdoptionDashboard)
- ✅ Render counters removidos (TEMP-DIAG-ROSTER/TEMP-DIAG-PANEL)
- ✅ Logs TEMP-DIAG-VOL do `joinShelterAsVolunteer` removidos

**Outros crashes corrigidos**:
- `VolunteerSignup.jsx`: `joinSignature` indefinido em `handleAcceptTerms`
  → usa `signatureText.trim()`
- `ShelterDonationsTab.jsx`: `useCreateShelterReceipt` não importado
  → adicionado
- `AdoptionDetail.jsx`: `useQuery` (postAdoption) chamado após early
  return → movido para antes
- `SmartSearchFilters.jsx`: className como string literal `"{cn(...)}}"`
  → corrigido para `{cn(...)}`

**Build OK; 1378 testes passando.**

### §9.3. sw-v93 — Varredura de Reparos (runtime + hooks + sintaxe)

**Commit**: `030691b7` (2026-07-31 04:10)

**Crashes de runtime corrigidos**:
- `Layout`: ícones `Sun`/`Moon` do theme-toggle não importados
- `OnboardingQuestionnaire`: `isEditMode` referenciado mas nunca
  definido (em `/onboarding?edit=1` vindo do perfil) → derivado do
  query param
- `bannersService`: `collectionGroup` não importado

**Violações de rules-of-hooks**:
- `PetDetailV3`: `useArenaPageClasses` chamado depois dos early returns
  → movido para antes
- `LegalFooter`: `useEffect` depois de `return null` (mode hidden) →
  early-return movido para depois do hook
- `CrossRosterSection`: dois `useMemo` depois de `return null` →
  early-return movido para depois dos hooks

**Erros de sintaxe**:
- `ClubForumsTab`: `<Card>` (nem importado) fechado com `</section>` →
  troca a abertura para `<section>`
- `generateEventIcsCore.test`: parêntese extra em `toContain(...))`

**Config / correção de testes desatualizados**:
- `tailwind.config`: chave `fontSize` duplicada removida
- `eslint.config`: globals de test-runner (Vitest/Jest) +
  `allowEmptyCatch` → elimina ~190 falsos-positivos
- `registerPwa.test`: referências atualizadas de sw-v82 → sw-v91
- `canManage.audit.test`: import com path absoluto → relativo

**Cosméticos**: aspas em texto JSX → `&quot;` em 4 arquivos.

### §9.4. sw-v94 — Cloud Functions (pdfkit + infra de testes)

**Commit**: `5e64a7ee` (2026-07-31 04:36)

**Bug de produção corrigido**:
- `generateVolunteerCertificateCore.cjs` faz `require('pdfkit')`, mas
  `pdfkit` não estava em `functions/package.json` (só `pdf-lib`).
  Cloud Function quebrava em runtime com "Cannot find module 'pdfkit'".
  Adicionado `pdfkit` às dependências.

**Infra de testes (functions/)**:
- `vitest.config`: `globals: true` + setupFiles
- `vitest.setup.js` (novo): expõe `globalThis.jest = vi` para os testes
  escritos no estilo Jest
- `healthCheckCore.test`: `checkFirestore` retorna `error: null` em
  sucesso; assert corrigido

**Resultado**: arquivos de teste com falha 7 → 4; testes com falha 22 → 12.

### §9.5. sw-v95 — Regras Firestore Quebradas (5 correções)

**Commit**: `3cb12127` (2026-07-31 05:36)

**Causa raiz**: Regras que referenciam nomes indefinidos SEMPRE
negam. O log de compilação do deploy emitia warnings "Invalid
function/variable name", que eram IGNORADOS.

**Correções**:

1. **`shelterCanAccess` / `shelterCanManage` NUNCA foram definidas**,
   mas eram usadas nas regras de kanban (boards/columns/cards) →
   kanban sempre negava. Definidas espelhando o padrão de acesso
   do abrigo (medications/fosters).

2. **Subcoleções de PET órfãs**: `health_records`, `vet_visits`,
   `treatments`, `care_log`, `devolutions`, `adopters_history`
   estavam no top-level (o bloco `match /pets/{petId}` fechava antes)
   → `petId` fora de escopo. Envolvidas em `match /pets/{petId}`.

3. **Contratos**: `auth.uid` (variável inexistente) em vez de
   `request.auth.uid` no create/cancelamento → adotante não
   conseguia criar/cancelar.

4. **Comunidades**: `community_members` e `community_posts` (coleções
   top-level) referenciavam `communityId` não vinculado → forum
   posting negava. Trocado por `resource.data.community_id`.

5. **CollectionGroup queries sem regra `{path=**}`**: 8 collectionGroups
   (contracts, volunteers, volunteer_participations, post_adoption,
   fosters, kanban_cards, banners, volunteer_profile). Regras
   aninhadas por path NÃO cobrem `collectionGroup` — adicionadas
   regras recursivas.

**Validação**: firestore.rules compila sem erro no emulador;
braces balanceados.

### §9.6. sw-v96 — shelter_donations/ledger órfãs

**Commit**: `2472640b` (2026-07-31 05:43)

**Continuação da auditoria de regras** (log de compilação ainda
emitia "Invalid variable name: clubId" nas linhas 2149-2242).

4 coleções do abrigo tinham o match no TOP-LEVEL em vez de aninhado
sob `clubs/{clubId}/`:
- `shelter_donations` (Campanhas de doação)
- `shelter_donation_receipts` (Comprovantes)
- `shelter_ledger` (Prestação de contas / finance)
- `shelter_ledger_categories` (Categorias do ledger)

Logo, `clubId` estava fora de escopo → create/update/delete
**SEMPRE negados**.

**Fix**: path corrigido de `/<coleção>/{id}` para
`/clubs/{clubId}/<coleção>/{id}`. Confirmado que o app grava nesses
caminhos aninhados (`shelterDonationService: collection(db, 'clubs',
clubId, 'shelter_donations')`).

**Validação**: compila sem erro no emulador; braces balanceados (319/319).
Após este fix, o log de compilação do deploy não emite mais nenhum
warning "Invalid function/variable name".

### §9.7. sw-v97 — Índices COLLECTION_GROUP

**Commit**: `4dd8ed43` (2026-07-31 06:07)

Agora que as collectionGroup queries estão autorizadas (sw-v95), as
compostas precisam de índice com `queryScope: COLLECTION_GROUP` (as
single-field são auto-criadas). Sem eles, a query falha com
`FAILED_PRECONDITION` (distinto de `permission-denied`).

**Índices adicionados (4)**:
- `volunteers` (volunteer_uid ASC, volunteer_name ASC)
  → /perfil "Minhas voluntariadas" (listUserVolunteerRosters)
- `fosters` (foster_uid ASC, status ASC, ended_at DESC)
  → histórico público de lar temporário (fosterHistoryPublicService)
- `post_adoption` (shelter_club_id ASC, status ASC, returned_at DESC)
  → lista de devolvidos no painel (PostAdoptionReturnedList)
- `banners` (status ASC, position ASC)
  → vitrine de banners de parceiros (bannersService)

As demais collectionGroup queries habilitadas (contracts, volunteer_
participations, kanban_cards) usam filtro single-field → índice
auto-criado, sem entrada explícita necessária.

**JSON validado (68 índices).**

### §9.8. Workflow Recomendado (revisado)

O workflow de §8.3 (para bugs persistentes) foi REVISADO e expandido:

1. **Adicionar logs estruturados** no service
2. **Simplificar a rule gradualmente** (se for permission-denied)
3. **try/catch defensivo** em getDoc/setDoc
4. **Idempotência** se for mutation de create
5. **Analisar stack trace completa** (NÃO só mensagem genérica)
6. **Verificar imports** (tree-shaking remove unused, mas não avisa)
7. **Verificar hooks order** (rules-of-hooks: ANTES dos early returns)
8. **Verificar se `React.lazy()` tem `export default`** (CAUSA RAIZ
   do React #306 em 13 componentes)
9. **Verificar se funções referenciadas estão definidas** (CAUSA
   RAIZ de permission-denied em kanban e pets)
10. **Verificar se subcoleções estão aninhadas corretamente**
    (CAUSA RAIZ de permission-denied em pets/shelter)
11. **Verificar se collectionGroup tem regra `{path=**}`** +
    **índice COLLECTION_GROUP**

### §9.9. Métricas sw-v92..v97

- **6 deploys** em 1 dia (2026-07-31)
- **8 decisões D-*** novas
- **13 componentes** corrigidos (default export)
- **6 crashes de runtime** corrigidos
- **3 violações de rules-of-hooks** corrigidas
- **2 erros de sintaxe** corrigidos
- **7+ regras Firestore** corrigidas (5 em sw-v95 + 4 em sw-v96 + 1
  em sw-v97 = 10 paths)
- **4 índices COLLECTION_GROUP** adicionados
- **68 índices totais** em firestore.indexes.json
- **Cloud Function `generateVolunteerCertificate`** corrigida
- **~190 falsos positivos** de lint eliminados
- **1378 testes passando**

---

## §10. Features + Permissions (PR #204..#208, 2026-07-31..08-03)

### §10.1. Contexto

5 PRs importantes entregues em 3 dias (2026-07-31 a 2026-08-03):

| PR | Data | Descrição |
|---|---|---|
| #204 | 2026-07-31 | Tabelas operacionais agregadas (SHELTER_PET_OPS_TABLES_V1) |
| #205 | 2026-07-31 | Agendamento + status na página do pet + CRUD de vacinas/vermifugação |
| #206 | 2026-08-01 | Fix medicação + ID do pet + status por data |
| #207 | 2026-08-03 | Fix permissions: criar abrigos, entrar, pets, voluntários |
| #208 | 2026-08-03 | Fix permissions: curtir/comentar em mural e fórum |

### §10.2. PR #204 — Tabelas Operacionais Agregadas (SHELTER_PET_OPS_TABLES_V1)

**Commit**: `20127d3c` (2026-07-31 15:30)

**Feature flag**: `SHELTER_PET_OPS_TABLES_V1` (default OFF, ativada
em `73a70be7`).

**Implementação**: 7 tabelas operacionais agregadas na aba
"Operacional" do painel admin da ONG:
1. Medicações (`ops_medications`)
2. Consultas veterinárias (`ops_vet_visits`)
3. Tratamentos (`ops_treatments`)
4. Vacinas/Vermifugação (`ops_health_records`)
5. Cuidados (`ops_care_log`)
6. Devoluções (`ops_devolutions`)
7. Histórico de adotantes (`ops_adopters_history`)

**Arquitetura declarativa**:
- `PET_OPS_CONFIGS` em `petOpsConfigs.jsx` (7 configs)
- `PetOpsTab` (container genérico) + `PetOpsTable` (lista) + `PetOpsForm` (formulário)
- `petOpsScheduling.js` (lógica pura, testada)
- `petHealthRecordsService.js` (novo service para health_records)

**Modelo unificado** (D-PET-OPS-UNIFIED-MODEL):
- Campo de data nativo + `scheduled_for` (opcional) + `completed_at` (opcional)
- Status derivado em runtime: `done` / `scheduled` / `overdue`

**Total**: 11 arquivos modificados, ~1100 linhas adicionadas.

### §10.3. PR #205 — Agendamento + Status na Página do Pet

**Commit**: `08e8b183` (2026-07-31 15:52, merge de `ac9a10f1`)

Leva o **modelo de agendamento** das tabelas operacionais para
DENTRO da página do pet (PetDetailV3) e no banco de dados do pet
— tudo vinculado à mesma subcoleção `pets/{petId}/...`, **sem
duplicar dados**.

**Peças compartilhadas**:
- `SchedulingFields.jsx` — toggle "Agendar para data futura"
- `RecordStatusBadge.jsx` — badge Agendada/Atrasada + proximidade
- `initScheduled()` / `applyScheduling()` — helpers puros

**Formulários com agendamento** (gravam `scheduled_for`):
- `PetVetVisitForm`, `PetTreatmentForm`, `PetCareLogForm`,
  `PetDevolutionForm`

**Listas com badge de status/proximidade**:
- `PetVetVisits`, `PetTreatments`, `PetDevolutions`,
  `PetAdoptersHistory`

**Vacinas e vermifugação (CRUD novo na página do pet)**:
- `usePetHealthRecords.js` — hook CRUD
- `PetHealthRecordForm.jsx` — form com agendamento (154 linhas)
- `PetHealthRecords.jsx` — lista de gestão (92 linhas)
- Visão pública: `PublicHealthRecord` (read-only, só `done`)

**Total**: 18 arquivos modificados, ~500 linhas adicionadas.

### §10.4. PR #206 — Fix Tabelas Operacionais (Medicação, ID, Status)

**Commit**: `52e95658` (2026-08-01 01:24)

4 ajustes nas tabelas operacionais do abrigo e na página de saúde
do pet:

1. **Medicação na saúde do pet** — `PetMedicationForm` agora usa
   `petMedicalService` (injeta `actor.uid`); adiciona opção de
   agendar para data futura.

2. **Coluna PET das planilhas** — mostra nome (ou "Sem nome") E
   ID imutável `#000001` / `pet_code` no mesmo padrão do painel
   admin. Também no seletor de pet do modal de registro.

3. **Datas corretamente classificadas** — `recordStatus()` considera
   data efetiva (`scheduled_for ?? dateField`). Registro sem
   `scheduled_for` mas com data nativa no futuro → "Agendada"
   (antes: "Realizada"). `proximityLabel`, `isUpcoming`,
   `summarizeAlerts` e `RecordStatusBadge` recebem `dateField`.

4. **Seletor "Novo registro"** — lista todos os pets do abrigo
   (`useMyPets`). Com o ID visível, pets sem nome são distinguíveis.

### §10.5. PR #207 — Fix Permissions (Criar Abrigos, Entrar, Pets, Voluntários)

**Commit**: `921ff92e` (2026-08-03 14:34)

Vários fluxos davam "Missing or insufficient permissions" para
qualquer usuário que não fosse o `platform_admin`. 4 correções
em `firestore.rules`:

1. **Criar organização/abrigo** (`createClub`):
   - Causa: doc do clube + membership admin no mesmo `writeBatch`
   - Fix: `isClubOwnerUidAfter` (getAfter/existsAfter)

2. **Entrar no abrigo por convite/código** (`joinClubByCode`):
   - Causa: membership + `member_count++` no mesmo batch
   - Fix: `isClubMemberAfter` (existsAfter) no ramo de `member_count`

3. **Cadastrar pets** (`getNextPetSeq`):
   - Causa: `pet_seq_counter/global` restrito a `platform_admin`
   - Fix: libera leitura/escrita do contador para qualquer auth

4. **Inscrever-se como voluntário** (`JoinVolunteerModal`):
   - Causa: hook chamado com shape errado; payloads sem
     `acceptance/actor/input`; sem `signature_text`; lia
     `terms_accepted_version` inexistente
   - Fix: reescreve `handleSubmit` para o contrato correto;
     coleta assinatura no passo do termo; relaxa rule de
     `volunteer_profile` create

**Mecanismo `getAfter`/`existsAfter`**: próprio do Firestore para
writes em batch/transação. Sem impacto de segurança: o criador
só vira admin do clube que ele mesmo cria.

### §10.6. PR #208 — Fix Permissions (Curtir/Comentar Mural e Fórum)

**Commit**: `f707062b` (2026-08-03 14:53)

Auditoria completa das regras de contadores denormalizados:
várias ações sociais comuns davam permission-denied para quem
não era autor/admin, porque a transação que incrementa o
contador no doc-pai era barrada pela regra de update.

3 correções em `firestore.rules`:

1. **Mural da ONG** (`club_posts`) — curtir/comentar:
   - Fix: ramo que libera atualizar **SOMENTE** `likes_count` /
     `comments_count`

2. **Mural da comunidade** (`community_posts`) — mesmo caso:
   - Fix: mesmo ramo de contadores

3. **Fórum da ONG** (`club_forum_threads`) — comentar:
   - Fix: libera membros do clube a atualizar **SOMENTE** esses
     campos de atividade

**Padrão usado** (D-FIRESTORE-IS-ONLY-COUNTERS-UPDATE):
```js
allow update: if isAuth() && (
  isAuthorOrAdmin() ||
  (isMember() && isOnlyCountersUpdate(['likes_count', 'comments_count', 'updated_at']))
);

function isOnlyCountersUpdate(allowedFields) {
  return request.resource.data.diff(resource.data).affectedKeys()
    .hasOnly(allowedFields);
}
```

Padrão idêntico ao já existente em `club_forum_threads(likes)` /
`community_forum_threads` / `community_forum_messages` (hasOnly
de contadores). O **doc de like/comentário continua gated**;
**contadores são cosméticos** (a verdade é a subcoleção).

### §10.7. Métricas (PR #204..#208)

| Métrica | Valor |
|---|---|
| Total de PRs | 5 |
| Total de arquivos modificados | ~30 |
| Total de linhas adicionadas | ~2000+ |
| Total de D-* decisões | 10 (D-PET-OPS-*, D-FIRESTORE-*) |
| Sub-abas operacionais adicionadas | 7 (SHELTER_PET_OPS_TABLES_V1) |
| Componentes compartilhados criados | 3 (SchedulingFields, RecordStatusBadge, helpers) |
| Services criados | 1 (petHealthRecordsService) |
| Regras Firestore corrigidas | 4 (criar abrigo, entrar, pets, voluntários) + 3 (contadores) |

---

## §11. V4 PERSONAS — Sistema Completo (2026-08-03..04)

### §11.1. Visão geral

V4 Personas = sistema de personas que substitui a abordagem monolítica
"user = adotante" por 6 personas dedicadas:

1. **Adotante** (legacy) — encontrar pets para adoção
2. **Doador** — cadastrar pets para doação
3. **Membro de Abrigo** (multi-club, Q17) — gerenciar abrigo(s)
4. **Membro de Comunidade** — gerenciar comunidade(s)
5. **Voluntário** (multi-roster, Q18) — ser voluntário em abrigo(s)
6. **Platform Admin** (override, Q7/Q9) — admin master

Multi-persona simultânea (D-PERSONA-MULTI): user pode ter 1+
personas habilitadas, 1 ativa por vez, troca instantânea
(D-PERSONA-SWITCH-NO-CONFIRM), 0expiração (D-PERSONA-NO-EXPIRATION).

### §11.2. Implementação

| Fase | Descrição | Commit | Deploy |
|---|---|---|---|
| 0 | Preparação (feature flags, constants) | `2a20f56c` | n/a |
| 1 | personaService + useActivePersona | `a705ccc6` | n/a |
| 2 | PersonaSwitcher + PersonaGate + PersonaBottomTabBar | `bdd400ef` | n/a |
| 3 | PersonaSelection + entry screens + integração | `e5946da0` | n/a |
| 4-8 | Adopter + Donor + Pickers + Pool | `2925fe93` | n/a |
| 9 | AdminPersonaView + docs | `b3f713e5` | n/a |
| 10 | Polimento (lint, tests) | `f9e1d1f6` | #1480 |
| 11 | Cleanup (linha de comando) | `5727804c` | #1480 |
| **Merge** | feature/v4-personas → main | `71907a0b` | #1480 |
| **Fix** | sw-v92 + logger | `ad335c1b` | #1480 |
| **Hardening** | 11 correções pós-varredura | `b5d815f6` | #1481 |

### §11.3. Arquivos criados (15 componentes)

**Core (V4 domain)**:
- `src/core/domain/personas.js` (6 personas, 14 helpers, 29 testes)
- `src/core/services/personaService.js` (10 funções públicas, 20 testes)
- `src/core/hooks/useActivePersona.js` (7.9KB, 6 testes)

**Componentes**:
- `src/components/PersonaSwitcher.jsx` — dropdown TopBar
- `src/components/PersonaBottomTabBar.jsx` — BottomTabBar contextual
- `src/components/guards/PersonaGate.jsx` — route guard (10 testes)
- `src/components/ShelterPicker.jsx` — multi-club selector (Q17)
- `src/components/VolunteerShelterPicker.jsx` — multi-roster (Q18)

**Páginas**:
- `src/pages/PersonaSelection.jsx` — `/acesso` (primeira escolha)
- `src/pages/DonorDashboard.jsx` — `/dashboard/doador`
- `src/pages/VolunteerPool.jsx` — `/voluntarios/pool` (Q26)
- `src/pages/onboarding/AdopterOnboarding.jsx` — wrapper
- `src/pages/onboarding/ShelterEntry.jsx` — código OU criar
- `src/pages/onboarding/CommunityEntry.jsx` — idem
- `src/pages/onboarding/DonorOnboarding.jsx` — 9 campos, 5 steps
- `src/modules/admin/pages/AdminPersonaView.jsx` — admin stats
- `src/modules/pets/components/PetTransferDialog.jsx` — Q20

**Hooks**:
- `src/modules/organizations/hooks/useUserClubMemberships.js`

**Testes**:
- `src/core/services/__tests__/personaService.integration.test.js` (14 cenários)

### §11.4. Decisões aplicadas (25 D-PERSONA-*)

Todas em `13-DECISIONS.md §16`. Principais:
- **D-PERSONA-MULTI** (Q1): multi-persona simultânea, ortogonal
- **D-PERSONA-ONE-AT-A-TIME** (Q11): 1 ativa por vez
- **D-PERSONA-SWITCH-NO-CONFIRM** (Q14): troca instantânea
- **D-PERSONA-MULTI-CLUB** (Q17): abrigo 1+ abrigos
- **D-PERSONA-MULTI-ROSTER-ISOLATED** (Q18): voluntário em 1+ abrigos
- **D-PERSONA-PET-TRANSFER** (Q20): pet pessoal → abrigo (IRREVERSÍVEL)
- **D-PERSONA-ORPHAN-PETS** (Q21): pets órfãos ocultos
- **D-PERSONA-ADMIN-OVERRIDE** (Q7, Q9): admin master
- **D-PERSONA-MIGRATION-AUTO** (Q29): pets → donor
- **D-PERSONA-FLAG-GRADUAL** (Q30): rollout 5 etapas
- **D-PERSONA-DONOR-ONBOARDING** (Q24): 9 campos
- **D-PERSONA-VOLUNTEER-POOL** (Q26): POOL encontrável
- **D-PERSONA-SHELTER-ENTRY** (Q25): código OU criar

### §11.5. Ativação no Firebase Console

V4 está **default OFF** — zero impacto em produção.

```js
// Admin > Remote Config > adicionar:
V4_PERSONA_ENABLED = true     // master switch
V4_PERSONA_ADOPTER = true     // persona 1
V4_PERSONA_DONOR = true       // persona 2
V4_PERSONA_SHELTER_STAFF = true  // persona 3
V4_PERSONA_COMMUNITY_STAFF = true  // persona 4
V4_PERSONA_VOLUNTEER = true   // persona 5
V4_PERSONA_PLATFORM_ADMIN = true  // persona 6
V4_PERSONA_SWITCHER = true    // botão switch TopBar
V4_PERSONA_SELECTION = true   // tela /acesso
V4_PERSONA_VOLUNTEER_POOL = true  // pool de voluntários
V4_PERSONA_PET_TRANSFER = true  // transfer pet p/ abrigo
```

Rollout gradual Q30: 1% → 5% → 25% → 50% → 100% dos usuários.

### §11.7. Ativação via Painel Admin Flags

D-FEATURE-FLAGS-OBRIGATORIAS: Toda feature nova DEVE aparecer no
painel admin flags. V4 tem seção dedicada em
`/admin/flags` (acesso restrito a `platform_admin`):

- **Seção V4 Personas** com banner roxo de rollout gradual Q30
- **11 flags agrupadas**: master + 6 personas + 4 features
- **Counter de progresso** (X/11 ativas)
- **Validação de dependência**: sub-flags só ligam se master ON
- **Toast informativo** ao ligar master: "Rollout gradual Q30: 1% → 5% → 25% → 50% → 100%"
- **Toast de erro** se tentar ligar sub-flag sem master
- **Audit log** (TASK-167): quem ligou, quando, de→para, motivo
- **Histórico** completo de mudanças (últimas 20)

**Como adicionar uma flag V4 nova**:
```js
// 1. src/core/featureFlags.js — adicionar no enum FEATURE_FLAG
V4_PERSONA_NOVO: 'v4_persona_novo',

// 2. src/core/featureFlags.js — adicionar em FEATURE_FLAG_META
[FEATURE_FLAG.V4_PERSONA_NOVO]: {
  label: 'V4 Personas · Novo (D-PERSONA-NOVO)',
  description: 'Descrição completa...',
},

// 3. src/core/featureFlags.js — adicionar em DEFAULT_FEATURE_FLAGS
[FEATURE_FLAG.V4_PERSONA_NOVO]: false,

// 4. (Se for sub-flag) src/modules/admin/pages/AdminFlags.jsx
//    adicionar no array v4FlagKeys
const v4FlagKeys = [
  ...,
  FEATURE_FLAG.V4_PERSONA_NOVO,
];
```

A flag aparece **automaticamente** no painel admin, desligada.

**Bundle size**: AdminFlags.jsx 216 → ~280 linhas (renderFlagRow
reutilizável). Build OK, sem impacto de performance.

### §11.6. Métricas finais

| Métrica | Valor |
|---|---|
| Componentes criados | 15 |
| Rotas novas | 8 (`/acesso`, `/dashboard/doador`, `/voluntarios/pool`, etc) |
| Testes unit | 65 (29 personas + 20 personaService + 6 useActivePersona + 10 PersonaGate) |
| Testes integração | 14 cenários |
| Decisões D-PERSONA-* | 25 |
| Linhas docs | 1585 (PLAN_PERSONAS_V4) + 30+ em 13-DECISIONS §16 |
| Bundle impact | 0 (flag default OFF) |
| Bundle deployed | sw-v92.js (216 entries) |

---

## §12. HARDENING PÓS-VARREDURA V4 (2026-08-04)

### §12.1. Contexto

Após merge V4, foi feita **varredura completa em 12 etapas**:
bundle deployed, tests, lint, imports, firestore rules, edge
cases, feature flags, hooks order, a11y, legacy compat,
regressões, build.

### §12.2. Bugs encontrados (11) e corrigidos

| # | Tipo | Arquivo | Descrição |
|---|------|---------|-----------|
| 1 | **SEGURANÇA** | `firestore.rules` | Sem validação de `active_persona`/`personas_enabled` |
| 2 | **SEGURANÇA** | `personaService.js` | `enablePersona` não validava `personaKey` |
| 3 | **LINT** | `useActivePersona.js` | Diretiva `eslint-disable` órfã |
| 4 | **LINT** | `PersonaGate.jsx` | Imports não usados |
| 5 | **LINT** | `PersonaSwitcher.jsx` | `userProfile` e `activeScopeSuffix` não usados |
| 6 | **LINT** | `PersonaBottomTabBar.jsx` | 3 imports não usados (Heart, Search, Bell) |
| 7 | **LINT** | `ShelterEntry.jsx` | `setActivePersona` e `userProfile` não usados |
| 8 | **LINT** | `DonorOnboarding.jsx` | `userProfile` e `updateUserProfile` não usados |
| 9 | **LINT** | `useUserClubMemberships.js` | `clubId` calculado mas não usado |
| 10 | **A11Y** | `PersonaSelection.jsx` | Botões de persona sem `aria-pressed`/`aria-label` |
| 11 | **DEAD CODE** | `PersonaSelection.jsx` | `setActivePersona`/`detectAvailablePersonas` no import mas não usados |

### §12.3. Fix de segurança em `firestore.rules`

**Problema**: V4 não tinha regra específica para `active_persona`
e `personas_enabled` — user podia escrever qualquer valor.

**Solução**: validação de formato com regex:

```js
// V4 PERSONAS: valid active_persona (string) — se presente
(!('active_persona' in request.resource.data) ||
  request.resource.data.active_persona == null ||
  (request.resource.data.active_persona is string &&
   request.resource.data.active_persona.size() > 0 &&
   request.resource.data.active_persona.size() <= 128 &&
   request.resource.data.active_persona.matches('^[a-z_]+(:[A-Za-z0-9_-]{1,128})?$'))) &&

// V4 PERSONAS: valid personas_enabled (array of strings)
(!('personas_enabled' in request.resource.data) ||
  request.resource.data.personas_enabled == null ||
  (request.resource.data.personas_enabled is list &&
   request.resource.data.personas_enabled.size() <= 16 &&
   request.resource.data.personas_enabled.hasOnly([].concat(
     request.resource.data.personas_enabled).mapValues(v,
     v is string && v.size() > 0 && v.size() <= 128 &&
     v.matches('^[a-z_]+(:[A-Za-z0-9_-]{1,128})?$')))))
```

### §12.4. Fix de validação em `enablePersona`

**Problema**: `enablePersona` aceitava qualquer string, persistia
sem validação.

**Solução**: valida tipo e scopeId antes de escrever:

```js
const { type, scopeId } = parsePersonaKey(personaKey);
if (!ALL_PERSONAS.includes(type)) {
  throw new Error(`Tipo de persona inválido: ${type}`);
}
if (isScopedPersona(type) && !scopeId) {
  throw new Error(`Persona ${type} requer scopeId`);
}
```

### §12.5. Testes adicionados (5)

`tests/security/firestore.rules.test.js` ganhou bloco "V4 PERSONAS":

1. Validação de `active_persona` como string
2. Validação de `personas_enabled` como list
3. Regex de personaKey (`^[a-z_]+(:[A-Za-z0-9_-]+)?$`)
4. Limite de 16 personas
5. Proteção `role=platform_admin` (owner-only)

### §12.6. Métricas pós-fix

| Métrica | Antes | Depois |
|---|---|---|
| Lint V4 | 11 warnings | 0 errors, 2 warnings (fast refresh) |
| Tests V4 unit | 79/79 | 79/79 ✅ |
| Tests V4 firestore | 11/11 | 16/16 ✅ (+5 novos) |
| Tests total | 2487/2487 | 2487/2487 ✅ |
| Build | OK (sw-v92) | OK (sw-v92) |
| **Deploy** | #1480 | **#1481** (3m, sucesso) |

### §12.7. Commit

```
b5d815f6 fix(v4): hardening completo pós-varredura — 11 correções
11 files changed, 81 insertions(+), 19 deletions(-)
```

---

## §13. Reaproveitado de pickleball e caocipp (2026-12-30)

Nada muda na estrutura do banco. Os outros repositórios foram só lidos.

| O quê | Onde | Origem | Flag |
|---|---|---|---|
| Remove EXIF/GPS dos JPEG antes do upload (mantém a orientação) | `core/lib/imageMetadata.js`, `storageService.js`, `bannerStorageService.js` | pickleball | — |
| Erro isolado por tela; chunk de deploy antigo pede para recarregar | `components/RouteErrorBoundary.jsx`, `Layout.jsx` | pickleball | — |
| Aviso no login aberto dentro do Instagram/Facebook | `core/lib/inAppBrowser.js`, `Login.v3.jsx` | pickleball | — |
| Links externos: `safeHttpUrl` e bloqueio global de `javascript:` | `core/lib/externalUrl.js`, `main.jsx` | pickleball/caocipp | — |
| CNPJ alfanumérico: máscara, dígitos verificadores, termo de adesão | `core/lib/cnpjUtils.js` | caocipp | — |
| "Como chegar" e "Adicionar à agenda" em eventos e vitrines | `components/EventActions.jsx`, `core/lib/ics.js` | pickleball/caocipp | `EVENT_ACTIONS_V1` OFF |
| QR e copia e cola do PIX (doações e loja) | `components/PixQr.jsx`, `core/lib/pix.js` | pickleball | `PIX_QR_V1` OFF |
| Faixa "sem conexão" | `components/OfflineBanner.jsx` | pickleball | `OFFLINE_BANNER_V1` OFF |

**Regras do Firestore** (conferidas no emulador, antes e depois):
- `audit_logs`: criava com qualquer `actor_id`; agora só com o próprio uid.
- `notifications`: aceitava link externo e autor falso; agora espelha `buildPayload`.
- `users/{uid}/prefs`: não tinha regra, então as preferências de notificação
  nunca eram salvas; agora o dono lê e grava.

**Checkout da loja (v2)**: a tela de sucesso perdia a chave PIX porque limpar o
carrinho desmontava as settings do abrigo. Agora guarda uma cópia (TASK-943).

**Não coberto**: PNG, WebP, HEIC e vídeo seguem com os metadados; fotos já
enviadas não foram reprocessadas.

## §14. Prestação de contas dos abrigos (2026-12-30)

**Correções (sem flag)** na aba "Prestação" (`ShelterFinanceTab`):
- Excluir lançamento e editar/excluir categoria mostravam sucesso sem gravar:
  o service esperava o path completo, recebia só o id e engolia o erro. Agora
  recebe `clubId` e o erro aparece. Falha ao listar também não vira lista vazia.
- A aba seguia a permissão de doações, mas as rules exigem `finance`. Agora
  interface e rules pedem `finance`; excluir é só de dono/admin.
- `shelter_ledger`: create valida autor, tipo, valor e data; update só platform admin.

**Novo, atrás de `SHELTER_ACCOUNTABILITY_V1` (OFF)**: comprovante, estorno no
lugar da exclusão, orçamento anual, importação OFX/CSV e relatório anual fechado
com parecer. Domínio em `modules/shelter/domain/finance/`.

| Caminho novo | Conteúdo |
|---|---|
| `clubs/{id}/shelter_ledger_receipts/{lancamento}` | link do comprovante (só o financeiro lê) |
| `clubs/{id}/shelter_finance_budgets/{AAAA}` | orçamento |
| `clubs/{id}/shelter_finance_reports/{AAAA}` | relatório; existir significa ano fechado |
| Storage `shelter_receipts/{uid}/{clubId}/` | arquivo, sem leitura pública |

**Cuidado**: `shelter_ledger` tem leitura pública. O texto do banco (nome, CPF de
quem doou) aparece só na tela de conferência e nunca é gravado.

## §15. Pedido de adoção de ponta a ponta (2026-12-30)

**Sintomas**: ninguém conseguia concluir "Quero adotar"; o abrigo não tinha onde
ver nem decidir pedidos; "Falar com o responsável" abria uma lista vazia; em
"Como você quer entrar?" só "Adotar" funcionava.

| Causa raiz | Correção |
|---|---|
| A página chamava `useSubmitApplication` sem `{ input, actor }` e com moradia fora do enum | `AdoptionWizard.v3` em 2 passos; `HOUSING_OPTIONS` e `toApplicantForm` ficam no domínio, junto do schema |
| `ApplicationsList` não era usada em nenhuma tela | Aba Operacional, "Pedidos de adoção" (`?tab=operational:applications`) |
| Rules negavam `getDoc` de documento inexistente (`resource.data` com `resource == null`), então conversa e interesse novos falhavam | `resource == null \|\|` na leitura de `conversations`, `club_chat_threads` e `adoption_interests` |
| Pedido sem termo quebrava o update nas rules | `.get('terms_accepted_at', null)` |
| `/acesso` chamava `enablePersona('shelter_staff')` sem o id do abrigo; `volunteer` também exigia escopo | `SELF_SERVICE_PERSONAS`; abrigo e comunidade são ligados na tela seguinte |
| Recarregar o painel antes de os vínculos carregarem trocava o acesso salvo por adotante | `usePersonaSignals().isReady` |
| Login e cadastro descartavam o destino | `core/lib/returnTo.js` (só caminhos internos) |

**Segurança (rules)**: quem pede a adoção só pode desistir (antes podia aprovar o
próprio pedido); só participantes escrevem em `club_chat_threads/*/messages`.

**Decisão em lote**: aprovar grava pedido, recusa dos demais e status do pet no
mesmo `writeBatch`. A mensagem da aprovação não vai mais para os recusados.

**Regra prática**: `getDoc` antes de criar exige `resource == null` na rule de leitura.

---

## §16. Entrada em abrigos e comunidades (2026-12-31)

As rules confiam no ID `{clubId}_{uid}` de `club_members`, mas a criação não
exigia convite nem conferia o ID. Agora:

| Caminho | O que a regra confere |
|---|---|
| Convite nominal | `club_member_invites/{clubId}_{uid}` pendente, criado por admin |
| Código | `club_join_requests` no mesmo batch, com código que existe em `club_invite_codes` |
| Pedido aprovado | o admin cria o vínculo (igual a antes) |

- ID e conteúdo têm de bater em vínculos, pedidos e convites; `club_id` e
  `user_id` não mudam depois. O mesmo vale para `community_members`, onde quem
  entra sozinho só entra como `member`.
- **O código saiu de `clubs`** (documento público) para `club_invite_codes`
  (ID = código, 8 caracteres). O campo antigo `clubs.invite_code` ficou nos
  documentos, mas não abre mais nada: cada abrigo gera o novo em Equipe.
- Remover um membro apaga o convite pendente e desativa o código do abrigo, para
  a pessoa não voltar sozinha. Convidar de novo quem recusou e
  pedir de novo depois de sair passaram a funcionar (antes a regra negava).
- Teste: `tests/security/club-members.emulator.mjs` (precisa do emulador).

---

## §17. Botões e listas que não gravavam nem carregavam (2026-12-31)

Varredura com as rules reais no emulador, chamando cada serviço como a pessoa que
usa a tela. Muitas ações davam aviso de sucesso ou lista vazia, mas eram negadas.

| Causa raiz | Correção |
|---|---|
| `isAppCheckVerified()` lia `request.auth.token.app_check`, que o Firebase nunca preenche: toda participação em escala era negada | Regra removida; participação exige voluntário ativo e equipe do abrigo ou inscrição própria (`isOwnShiftSignup`) |
| Consulta `collectionGroup` com filtro sem índice de grupo: falha só em produção e a tela mostra "nada aqui" | Consulta refeita quando dava; 2 índices novos (abaixo); `core/config/firestoreIndexes.test.js` cobra os próximos |
| `require()` no navegador (`useKanban`, `PetFeedV3`) lançava erro e a flag virava sempre `false` | `import` normal |
| `useKanban` chamava o serviço sem o `uid`: o quadro "Pendências" nunca criou nada | Quadro removido; "Tarefas" é o único, e "Minhas tarefas" no perfil lê dele |
| Perfil contava documentos em `adoptions`, `fosters` e `volunteerTasks`, que não existem | Contadores usam os mesmos hooks das seções |
| `new Date('2026-08-07')` é meia-noite em UTC, dia 6 no Brasil | `parseTimestamp` e `formatTaskDate` tratam data sem hora como dia local |
| `--accent-foreground` escuro sobre `--accent` escuro: item em foco nos menus ilegível | Token claro |

**Favoritos**: `users/{uid}.favorites` (`useFavorites.js`), com lista em `/meu-painel#favoritos`.

**Índices novos (só acréscimo)**, ambos `COLLECTION_GROUP`:
- `store_orders (buyer_uid, created_at desc)`: "Meus pedidos" cruza todos os abrigos.
- `tasks (responsible_uid, created_at desc)`: "Minhas tarefas" cruza todos os abrigos.

**Saiu**: `ShelterAdminDashboard` (as rotas antigas levam ao painel do abrigo) e o
quadro `Kanban*`. As coleções `kanban_*` e suas rules ficaram: nada foi apagado no banco.

**Regra prática**: o emulador não cobra índice e não recarrega as rules do banco
nomeado; reinicie-o depois de mudar `firestore.rules`.

---

## §18. Rotina, manutenção e estoque (2026-12-31)

Portado das arenas do pickleball, atrás de `SHELTER_OPERATIONS_V1` (OFF). Aba
"Rotina e estoque" no grupo Operacional (`ShelterOperationsTab`).

| Caminho novo em `clubs/{id}` | Conteúdo |
|---|---|
| `routines/{id}` | modelo da rotina |
| `routine_runs/{rotina}_{AAAA-MM-DD}` | o que foi feito no dia e por quem; só muda no próprio dia |
| `maintenance_orders/{id}` | ordem, com local interditado |
| `stock_items/{id}` | item e saldo por validade (`lots`) |
| `stock_items/{id}/movements/{id}` | entrada ou saída; imutável |
| `assets/{id}` | bem do patrimônio, com os empréstimos (`loans`) dentro; mudanças em transação |

- O saldo só muda na mesma transação de um movimento (garantido nas rules).
- Leitura e escrita pedem a permissão `animals`; ser membro comum não basta.
- Consumo nunca tira de lote vencido; vencido sai por "Perda ou descarte".

## §19. Lar temporário de ponta a ponta (2026-12-31)

| Causa raiz | Correção |
|---|---|
| "Quero ser lar temporário" levava a `/lares-temporarios/novo`, que não existe | Leva a `/voluntarios/seja?abrigo={id}&lar=1`, com a atividade `foster_home` já marcada |
| O abrigo não tinha tela para propor (`useProposeFoster` sem uso) | `ProposeFosterDialog`: pet, pessoa e datas; a pessoa recebe um aviso |
| Perfil e painel da pessoa liam a coleção raiz `foster_placements`, que não existe | `listMyFosterPlacements` lê `clubs/{id}/fosters` por `collectionGroup`, com o índice que já existia |
| O aceite mandava `document_hash` para um schema `strict`: sempre dava erro | Campo aceito e gravado |
| Filtro por status + `orderBy(start_date)` sem índice | Lista única, filtrada na tela |

**Fluxo**: `pending` (abrigo propõe) → `active` ou `cancelled` (só a pessoa responde, em
`/perfil#lares-temporarios`) → `extended` → `ended` (abrigo). Cada passo avisa o outro lado.

**Rules** (`clubs/{id}/fosters`): só a pessoa aceita, e só altera a resposta; o abrigo não
aceita no lugar dela; pet, pessoa e abrigo não mudam depois de criados.

**Regra prática**: `ended_at` nasce `null`, porque o índice de grupo ignora documento sem o campo.

**Saiu**: `/lares-temporarios/dashboard` (leva ao perfil), histórico público do lar e a lista
pública de "vagas", que mostrava propostas já destinadas a alguém.

---

## §20. Adoção depois do pedido (2026-12-31)

| Causa raiz | Correção |
|---|---|
| Entrevista e contrato tinham telas, mas nenhum botão ou function os criava | Conversa marcada no próprio pedido (`interview_*`); o termo já assinado no pedido vira o contrato, com a assinatura do abrigo na entrega (`shelter_signature_text`) |
| `post_adoption` só podia nascer por uma function que nunca foi publicada | Nasce no mesmo lote que conclui a adoção (`completeAdoption`) |
| `functions/postAdoptionCron.js` não estava em `functions/index.js` | `postAdoptionReminders.js`, chamado dentro de `sendShiftReminders` às 9h de Brasília, sem agendamento novo |
| Prazos da tela diferentes dos do termo assinado | `FOLLOW_UP_PLAN` segue as cláusulas 2.4 e 5.3 (3 semanas, 3 meses, 1, 2 e 3 anos), com teste |
| Classes `*-success` usadas, mas a cor não existia no Tailwind | Token `success` em `tailwind.config.js`, com valor para o modo escuro |
| `<main>` somava 64 px de espaço a uma barra que já ocupa lugar (`sticky`) | Espaço e a variável `--top-bar-h` removidos do `Layout` |
| Nome do abrigo em branco sobre fundo creme no celular (página pública) | `ClubCover` e `CommunityCover`: cor do texto no celular, cor da capa a partir de `sm` |

**Fluxo**: `applied` → conversa (opcional; a pessoa confirma ou pede outro horário) → `approved` →
entrega com assinatura → `adoption_completed` + `post_adoption/{applicationId}` → respostas da família →
devolução pedida pela família, confirmada pelo abrigo (`returned`, o pet volta para a busca).

**Rules**: quem pediu só mexe em `interview_status` e `interview_reply`; quem adotou, só em `check_ins` e
no pedido de devolução; `adoption_notes` é só da equipe; `post_adoption` exige, no mesmo lote, o pedido concluído.

**Impressão**: qualquer página com `#print-area` imprime só esse bloco (`@media print` em `src/index.css`).

**Saiu**: `src/modules/{adoption,contracts,interview}`, quadro kanban sem uso e as functions
`createContract*`, nunca publicadas. Endereços antigos levam ao perfil ou à aba de pedidos.

---

## §21. Certidões e licenças com vencimento (2026-12-31)

Portado do cofre de certidões das federações do pickleball, atrás de
`SHELTER_CERTIFICATES_V1` (OFF). Aba "Certidões" em Configurações
(`ShelterCertificatesTab`) e aviso na Visão Geral (`CertificatesNotice`).

- Coleção nova `clubs/{id}/certificates`, só para quem tem `finance`.
- A atual de cada tipo é a de validade mais longa; renovar é anexar a nova.
- O arquivo vai para a pasta fechada `shelter_receipts/` do Storage. Excluir o
  registro não apaga o arquivo: a regra do Storage não permite.
- O aviso é calculado na tela. Avisar por push ou e-mail depende de function.

## §22. Visual, início, entrada e filtros (2026-12-31)

| Causa raiz | Correção |
|---|---|
| Filtros de idade e sexo e a ordem "Mais recentes" do feed liam campos que não existem (`age_group`, `gender`, `created_at`) | `applyFeedFilters` e `sortByNewest` em `pets/domain/feedFilters.js`, com teste |
| Início, Buscar, Entrar e Voluntários mostravam contadores e depoimentos inventados | Retirados; o início conta pets disponíveis no banco (`countAvailablePets`) |
| Voluntários prometia seguro, que a lei citada não prevê e a plataforma não oferece | Promessa retirada da interface |
| Quatro itens do menu do abrigo acendiam juntos | `activeNavIndex` escolhe só o endereço mais específico |
| 1.949 cores literais do Tailwind em 165 arquivos | `BRAND_PALETTE` em `tailwind.config.js` (ver 05-DESIGN-SYSTEM §2.3) |
| "ONG", "organização" e "abrigo" para a mesma coisa | "Abrigo" na interface inteira; textos legais não mudaram |
| Mural mostrava "Comunidade" no lugar do nome: o post só guarda `community_id` | Nome vem de `useCommunities` |
| Cartão de outro abrigo em `/organizacoes/hub` abria `/comunidade/{clubId}` (página vazia) | Abre `/organizacoes/{clubId}`; corrigidos também busca rápida, parceiros e links de `/termos` |
| Excluir conta com login antigo apagava o perfil e deixava a conta viva | `deleteMyAccount` confere o horário do login antes de apagar qualquer dado |
| Preferências mandava escrever um email para excluir a conta | Leva direto a `/perfil#excluir-conta` |

**Páginas com versão única agora**: `Home.jsx` e `Login.jsx` (as `.v1` e `.v3` saíram). `V3_PAGE_HOME` e
`V3_PAGE_LOGIN` ficaram sem efeito. Quem já entrou e abre `/` vai para o início do seu acesso.

---

## §23. Rotinas do servidor (2026-12-31)

- **Aviso em dobro**: cada recurso mandava o seu push. Agora só `notificationDelivery.js` envia.
- **Avisos de comunidade nunca saíam**: o fan-out lia o id do documento de membro como se fosse o da pessoa, e os links levavam a páginas inexistentes.
- **E-mail aberto**: `sendEmailOnCall` deixava qualquer conta mandar e-mail a qualquer endereço. Desativada.
- **Código morto**: cinco rotinas agendadas que nunca foram publicadas saíram; os lembretes ficam em `dailyReminders.js`, cada um com sua chave (`09-DEPLOY` §7.1).
- **Testes de `functions/` verdes e bloqueando o deploy** (TASK-979).

---

## §24. Conta, comunidade, termos e busca (2026-12-31)

- **Busca (`/busca`)**: consultava as coleções `search_*`, que nunca existiram (sem função que as preenchesse e sem regra). O botão "Buscar" da barra do celular não achava nada. Agora procura em `useAvailablePets`, `useClubs` e `useCommunities`, sem acento e em qualquer ordem (`filterByText` em `src/modules/shelter/domain/search.js`), com o termo em `?q=`. Saíram `searchService`, `useSmartSearch`, os componentes `SmartSearch*` e o domínio antigo. O limite é a lista que `getAvailablePets` devolve.
- **Baixar meus dados**: a exportação falhava sempre (faltava o uid e uma coleção recusada derrubava tudo). `exportMyData(uid)` lê cada parte por conta própria e lista em `nao_incluido` o que não veio.
- **Excluir conta**: etapas independentes (`STEPS` em `deleteAccountService.js`). Pede entrada recente, recusa quem é a única pessoa administradora de um abrigo e tira o nome de posts, comentários e conversas. As rules passaram a deixar a pessoa trocar o próprio nome nesses textos.
- **Comunidade**: `/comunidade/:id` é a única página, para visitante e membro. `/comunidades/...` redireciona. Uma linha de abas (`mural`, `forum`, `eventos`, `sobre`, `equipe`); os links antigos `?tab=content:mural` continuam valendo.
- **Termos**: todo documento citado ou aceito abre em `/legal/:slug`. `TERMS_TYPE_META[*].section_path` tem endereços que nunca existiram, mas entra no hash dos aceites já gravados: não alterar. Para link, usar `TERMS_PAGE_PATH`.
- **Links de eventos e convites do abrigo**: apontavam para `/comunidade/{id do abrigo}`. Agora vão para `/organizacoes/...`.
- Apagados por falta de uso: `ShareReportButton` e `reportShareService` (a página `/relatorio/:token` nunca existiu).

---

## §25. Dados de contato das pessoas (2026-12-31)

- **Histórico do animal**: `pets/{id}/adopters_history` e `pets/{id}/devolutions` têm contato de pessoas. A leitura é de quem cuida do animal (`canManagePet`), da administração e da própria pessoa citada. Saúde, consultas, tratamentos e cuidados continuam públicos.
- Na interface, só `PetDetailV3` (rota protegida por `PetAdminRoute`) usa essas coleções.
- **Pessoas**: `users` é lido só pela própria pessoa e pela administração. Para nome, foto e cidade de outra pessoa, usar `getPublicProfile` ou `useChatUserDirectory` (coleção `public_profiles`, gravada por cada um ao entrar e ao editar o perfil). Nunca ler `users/{outra pessoa}` na interface.
- **Equipe do abrigo**: `club_members` é lido só pela equipe do próprio abrigo. Para quem é de fora, `listPublicClubMembers` (coleção `club_public_members`, feita por `toPublicMember`). Mudou um membro, chamar `publishMember`. Para avisar a equipe, `listClubStaffIds`.
- As duas cópias aparecem quando a pessoa entra no app; conta parada fica sem cópia até lá.
- `PetAdminRoute` espera `usePetPermissions().isLoading`: antes, quem cuida do animal caía na página pública ao abrir o endereço direto.
- As rules de convite e de pedido de entrada aceitam documento inexistente (`resource == null`): remover alguém que nunca teve convite terminava em erro.
- Coleção nova com contato de pessoas entra na lista de `src/core/config/firestoreRules.test.js`.

---

## §26. Prévia, busca e teste no celular (2026-12-31)

- **Link de pet ou abrigo sem foto no WhatsApp**: `/pet/*`, `/organizacoes/*` e `/sitemap-pets.xml` passam pela função `pageMeta`, que devolve o mesmo `index.html` com título, descrição e foto. A função precisa estar publicada antes do rewrite.
- **Google apontado para outro endereço**: `robots.txt` e o sitemap citavam `viralata.app`, que não é nosso. Agora `https://viralata.web.app`.
- **Pets sumiam do feed a partir do 100º**: o limite da consulta subiu para 500. Passando disso, paginar no banco (TASK-969).
- **Contraste abaixo do mínimo** na página do pet e nas listas de abrigos e comunidades.
- **Teste no celular a cada PR**: `npm run test:mobile` (workflow `mobile.yml`) sobe Auth, Firestore e Storage de teste com as regras reais e percorre as páginas públicas (sem rolagem lateral, axe sem falha séria) e o pedido de adoção até o abrigo recebê-lo. Local: Java 21 ou superior.
- **Primeira abertura baixava 928 KB de código** (comprimido) porque `manualChunks` juntava gráficos, PDF e markdown em `vendor`. Agora só React, rotas e React Query ficam ali, e a entrada baixa 422 KB. Não voltar a pôr "todo o resto" num pacote só.

---

## §27. Padrinhos do abrigo (2026-12-31)

Portado das mensalidades de clube do pickleball, atrás de `SHELTER_GODPARENTS_V1` (OFF). Painel, Financeiro, "Padrinhos"; convite na aba Doações da página pública.

| Coleção (em `clubs/{id}`) | Uso |
|---|---|
| `godparent_settings/main` | convite público: aberto ou não, chave PIX e valor sugerido |
| `godparents/{uid ou id}` | quem contribui; pelo site o id é a conta da pessoa, pela equipe não há conta |

- O PIX vai direto para o abrigo. Não há cobrança nem baixa automática: a pessoa avisa que pagou e **só o financeiro confirma** (garantido nas rules).
- Confirmar lança a receita na prestação de contas; desfazer estorna. Vale o valor de quando a pessoa avisou (`amountOf`), não o combinado atual.
- Excluir a conta encerra e tira nome e telefone dos cadastros (índice de grupo `godparents`).

## §28. Consertos pequenos, loja e eventos da equipe (2026-12-31)

- **Data e hora de formulário**: `todayISO()` e `toLocalInput()` em `src/core/utils/time.js`. `new Date().toISOString().slice(...)` devolve o dia de Londres: à noite, no Brasil, já é amanhã.
- **Confirmar e pedir motivo**: `confirmDialog({ input: 'Motivo' })` devolve o texto ou `false`. Não usar `window.confirm` nem `window.prompt`.
- **Plural**: `plural(n, 'membro')` em `src/core/utils/plural.js`, no lugar de "membro(s)".
- **Texto em coluna de uma letra no celular**: `flex-1 min-w-0` dentro de `flex-wrap` encolhe até zero. Usar `flex-[1_1_12rem]`.
- **Loja**: pedido novo e pergunta avisam a equipe; mudança de situação avisa quem comprou. O estoque baixa ao confirmar e volta ao cancelar (`stockAfterOrder`, em transação). O Pix do abrigo continua à vista em "Meus pedidos" enquanto o pedido está aberto. `/mercado` abre sem conta; comprar pede login.
- **Eventos da equipe** (`SHELTER_EVENTS_V1`, desligada): a tela existia sem caminho até ela. Agora `/organizacoes/:id/eventos`, com atalho na Agenda. As datas mandam: `starts_at` do evento acompanha a próxima (`syncEventStart`). A resposta numa data atualiza `event_invites`, de onde saem os lembretes.
- **Rules de evento**: qualquer conta conseguia criar o próprio convite e ler evento privado; membro comum mudava datas e respondia por outra pessoa. Agora `canSeeEvent` e `isEventManager`.
- **Certificado**: PDF feito no navegador por quem cuida do evento, uma página por pessoa. Nada é gravado; a função `generateEventCertificate` nunca foi publicada e não é usada.

---

## §29. Presença por QR (2026-12-31)

Portado do check-in das arenas do pickleball, atrás de `SHELTER_QR_CHECKIN_V1` (OFF; pede `SHELTER_VOLUNTEER_PROFILE_V1`). Cartaz A4 em Voluntários, Participações; o QR abre `/voluntarios/presenca/:clubId`.

- Chegada e saída na escala do dia ou, sem escala, uma visita avulsa (`isOwnVisitCheckIn` nas rules).
- Em `volunteer_participations`, a alternativa nova do `create` vem **antes** de `isOwnShiftSignup`: esta falha quando falta `shift_id`, e erro numa alternativa nega as seguintes.
- O QR não prova que a pessoa está no local. A equipe continua podendo corrigir horas.
- Chegada há mais de 14 h sem saída pede a hora real (`ForgottenExit`), também na agenda e na lista da equipe. As rules limitam a 48 h o que o voluntário grava, uma vez só.

---

## §30. Comunicados por público (2026-12-31)

Atrás de `SHELTER_ANNOUNCEMENTS_V1` (OFF). Engajamento, "Comunicados", só para a administração: escolhe o público (equipe, voluntários, lares temporários, adotantes, padrinhos) e envia pelo sino do app.

- Registro imutável em `clubs/{id}/announcements/{id}`, com quantas pessoas receberam.
- Quem está em dois públicos recebe uma vez só. Até 1.000 pessoas por público.
- `notifyUsers` agora devolve quantos avisos foram gravados. E-mail e push dependem das rotinas do servidor (§23).

---

## §31. Ajuda, denunciar, pet pessoal para o abrigo e limpeza (2026-12-31)

- **Uma versão só de cada página**: não existem mais `.v1.jsx`, `.v3.jsx` nem o arquivo que escolhia entre eles. Editar o arquivo com o nome da página. Exceção por enquanto: `OrganizationAdminPanel.v3.jsx`.
- **Chaves**: 111 viraram 57. Saíram as que nenhum código lia. Chave nova precisa ser lida em algum lugar; se a função ficou fixa, apagar a chave.
- **Denunciar**: `<ReportButton type targetId targetName excerpt authorId />`, de `src/modules/reports/components/`. Vai para `/admin/denuncias`. Usar em todo lugar que mostra texto escrito por outra pessoa.
- **Passar pet para o abrigo**: `transferPetToClub()` muda dono e abrigo juntos. É a única troca de `owner_id` que as rules aceitam de quem não é administrador da plataforma.
- **Ajuda** (`HELP_CENTER_V1`, desligada): textos em `HELP_SECTIONS`, `src/pages/Help.jsx`. Mudou um fluxo, atualizar a resposta.
- **Instalar o app**: `InstallAppButton`. `usePwaInstall` só chama `preventDefault` quando há um botão na tela; sem isso o convite do navegador sumiria para todo mundo.
- **Botão em cabeçalho escuro**: `PageHero` põe a classe `dark` em volta das ações, e as cores do tema se ajustam sozinhas.

---

## §32. Primeiro acesso mais curto (2026-12-31)

- **O que falta no perfil** é decidido em `src/modules/onboarding/domain/profileCompletion.js`. Nome e cidade bastam para usar a plataforma; as perguntas da casa só aparecem para o feed e o radar (`MATCH_PATH`). Página nova que use moradia ou rotina entra ali.
- **Dois "completos"**: `isProfileComplete` (contexto) é o básico. `userProfile.profile_completed` (gravado) é o de adotante, com casa e aceite.
- **Aceite dos termos**: um só, no fim do cadastro, pelo `TermsAcceptanceModal` com `acceptTerms()`. Antes o cadastro pedia três aceites e a tela seguinte pedia os mesmos de novo. O `LegalGate` cobra quem ficou sem aceitar e quando um termo muda de versão.
- **`/acesso`** é a primeira tela de quem acabou de criar a conta e não veio de um link. Quem veio de um link responde o básico e volta para ele.
- Quem escolhe "Doar um pet" vai direto para `/meus-pets`: o questionário do doador saiu porque nenhuma tela lia as respostas.

---

## §33. Ouvidoria anônima (2026-12-31)

Atrás de `SHELTER_OMBUD_V1` (OFF). Página `/organizacoes/:orgId/ouvidoria`, com link na aba Sobre; respostas em Engajamento, "Ouvidoria".

- `clubs/{id}/ombud_reports/{protocolo}`: o id é o protocolo de 16 caracteres sorteado no aparelho. Quem tem o protocolo acompanha; só a administração lista.
- **A conta de quem envia nunca é gravada**, nem na auditoria: as rules recusam qualquer campo fora da lista. Não acrescentar uid em `sendReport`.
- O texto enviado não muda depois; a administração só altera estado e resposta.

---

## §34. Selo de abrigo verificado (2026-12-31)

Atrás de `SHELTER_VERIFIED_V1` (OFF). O abrigo pede em Configurações, "Dados gerais"; a plataforma decide em Admin, Abrigos.

| Coleção | Quem lê | Quem grava |
|---|---|---|
| `club_verification_requests/{clubId}` | administração do abrigo e da plataforma | o abrigo pede; a plataforma decide |
| `club_verifications/{clubId}` | todos | só a plataforma |

- O selo fica fora de `clubs/{id}` porque o abrigo edita aquele documento.
- Vale para o nome e o CNPJ conferidos (`isVerified`): se um deles mudar, o selo some até nova conferência.

---

## §35. Início do painel do abrigo, remédios e datas (2026-12-31)

- **"Para resolver hoje"** (`ShelterHomeTab.jsx`): a regra de cada linha está em `src/modules/shelter/domain/operational/today.js`, função pura com teste. `useShelterToday` só junta as listas que as abas já usam (mesmo cache). Pendência nova entra ali, com a aba onde se resolve em `tab`. A flag `shelter_dashboard` liga e desliga a lista.
- **O dashboard antigo saiu**: a aba não abria nada e os cartões personalizados mostravam sempre 0. Os dados de `dashboard_widgets` continuam no banco. `/admin-debug` também saiu.
- **Remédio e tratamento duram**: ficam "Em andamento" do início até o fim marcado ou até alguém encerrar (`isOngoing` em `petOpsScheduling.js`). Encerrar grava `status` e `end_date`, que a edição desfaz.
- **Remédio criado na página do pet** não recebia `shelter_club_id` e por isso não aparecia em lugar nenhum. A página agora lê a lista do próprio pet, e o serviço grava o abrigo.
- **Data sem hora** (`'2026-12-31'`): usar `parseTimestamp`, nunca `new Date(texto)`, que no Brasil dá a véspera. Os testes rodam em `America/Sao_Paulo` (`vite.config.js`) para isso aparecer.

---

## §36. Telas da administração (2026-12-31)

- **Um jeito só de montar a tela**: `AdminPage.jsx` para o topo e `hooks/useAdmin.js` para os dados. O mapa de rotas e arquivos está em `modules/05-ADMIN.md`.
- **Saíram Saúde, Alertas e Alertas de segurança**: nada gravava os dados que mostravam. As rotas antigas levam ao painel. `functions/` e as regras dessas coleções não mudaram.
- **Administradores e Personas viraram Usuários**: uma lista, com suspender, liberar, tornar administrador e histórico no mesmo menu.
- **Histórico de ações** lia a coleção inteira em tempo real. Agora vem de 200 em 200. O histórico de uma pessoa inclui o que a administração fez com ela (`target_user_id`). Ação nova precisa de rótulo em `AUDIT_ACTION_LABELS`.
- **Aviso para um grupo** cortava em 500 pessoas sem dizer e mostrava "enviado" mesmo quando falhava. Agora a tela mostra quantas pessoas vão receber antes de enviar e quantas receberam depois.
- **Configurações** tinha 11 campos que nenhuma tela lia; ficaram os 5 que funcionam. O que já estava salvo continua no banco.
- **Gráficos** contam por dia no fuso local, não em UTC.

---

## §37. Parceiros e patrocínios (2026-12-31)

Portado dos contratos e patrocinadores das federações do pickleball, atrás de `SHELTER_SPONSORS_V1` (OFF). Financeiro, "Parceiros"; vitrine "Quem apoia este abrigo" na aba Sobre.

- `clubs/{id}/sponsors/{id}`: acordo, contato e prazo, só para o financeiro.
- `clubs/{id}/public_sponsors/{id}`: nome, logo, site e término de quem aceitou aparecer. Os dois mudam no mesmo lote.
- Aviso na Visão Geral 30 dias antes do término; renovar soma um ano. Dinheiro recebido continua sendo lançado em Prestação.

---

## §38. Parceiros e banners refeitos (2026-12-31)

- **Nunca tinha funcionado**: `storage.rules` não conhecia o caminho das imagens, então nenhum banner pôde ser criado (0 em produção). Das 7 posições oferecidas, só uma existia em alguma tela. Vistas, cliques, datas e limites também não valiam.
- **Agora**: uma tela em `/admin/parceiros` e o componente `PartnerBanner` na lista de pets, na página do pet e na da comunidade. Mapa em `modules/06-PARTNERS.md`.
- **Regras do banco**: o cadastro do parceiro (contato, anotações) só a administração lê; o público lê só banner ativo; a contagem não guarda conta, aparelho nem página de quem viu.
- **`/pet/:petId` é `PetDetailView.jsx`**. `PetDetail.jsx` atende `/pets/:petId`, de quem administra o pet.
- **`AdSlot`** (anúncio de rede) não mostra mais a caixa "Espaço para parceiros" quando não há rede configurada.
- `ADMIN_PARTNER_SPACES_V1` deixou de ser lida: a tela é da administração e não precisa de chave.

---

## §39. Cadastro de pet travado (2026-12-31)

- **Falha**: em `CreatePet.jsx` a terceira etapa mostrava Resgate, mas validava `vaccinated`, campo de uma tela de Saúde que nunca abria. "Continuar" não fazia nada e ninguém conseguia cadastrar pet. As etapas eram números soltos no texto da página.
- **Agora**: cada etapa tem nome e lista de campos (`STEPS`). Resgate só aparece para pet de abrigo e é opcional. Todo campo obrigatório avisa quando falta.
- **Revisão pulada**: "Continuar" e "Cadastrar Pet" eram o mesmo botão para o React, e o clique em um enviava o outro. Por isso têm `key`.
- **Descrição do pet** entrou no formulário: a página pública já mostrava, mas não havia onde escrever.
- **Teste**: `tests/mobile/create-pet.spec.js` cadastra como tutora e como abrigo e confere o pet na lista. Os testes no celular agora usam também o Storage de teste, com as regras reais.

---

## §40. Página pública do pet (2026-12-31)

- `/pet/:petId` = `PetDetailView.jsx` (pública). `/pets/:petId` = `PetDetail.jsx` (gestão). A pública não tem nada de gestão e não mostra raça nem título, que são internos do abrigo.
- **Botões cobertos no celular**: a altura da barra inferior era medida uma vez, antes de a barra existir, e `--bottom-tab-bar-height` ficava vazia. Para quem estava na conta, a barra cobria "Quero adotar" e "Conversar", e também o "Salvar" fixo dos dados do abrigo e da loja. Agora quem mede é `useBottomBarHeightVar`. Todo elemento fixo embaixo deve usar essa variável (e `--legal-footer-height` no computador).
- **Vacinas nunca apareciam ao público**: o formulário grava `application_date` e `flea_tick`; a página lia `date` e `ectoparasite`. As duas telas usam agora `usePetHealthRecords`. Dose agendada não aparece ao público.
- **Rótulos e textos** do pet (espécie, porte, idade, cuidados, casa certa) vêm de `petSummary.js`. "Não informado" é diferente de "não".
- **Convivência**: o cadastro dizia que o pet se dava bem com crianças, cães e gatos sem ninguém ter respondido. O padrão agora é "Não sei", que não aparece na página.
- **Microchip**: o cadastro gravava `microchip_id` e a ficha lia `microchip`. Vale `microchip`.
- **Datas**: a ficha de saúde mostrava o dia anterior. Data sem hora passa por `parseTimestamp`.
- **Teste**: `tests/mobile/pet-page.spec.js` confere que nada cobre "Quero adotar", favorita e manda mensagem até o abrigo receber.

---

## §41. Gestão do pet em quatro abas (2026-12-31)

- `/pets/:petId` (`PetDetail.jsx`) tem **Sobre, Interessados, Saúde e Histórico** (`?tab=about|interests|health|history`; os atalhos antigos continuam valendo). Situação muda em um toque. Editar é `/pets/:petId/edit` (`CreatePet.jsx`): não existe mais um segundo formulário de edição.
- **Um formulário só para os 7 registros** (remédio, consulta, tratamento, vacina, cuidado, adoção, devolução): `PetOpsForm` + `petOpsConfigs.jsx`, usado no pet e no painel do abrigo. Campo novo entra na config, não em um componente novo.
- **Regras do banco**: consultas, tratamentos e cuidados (custo, clínica, diagnóstico) eram legíveis por qualquer visitante; agora só pela equipe. Só `health_records` (vacinas) é público. Quem gerencia o pet pode excluir registro (antes era sempre negado). Avaliar exige ter feito parte daquela adoção. Quem curtiu e depois preencheu "Quero adotar" consegue completar as próprias respostas (antes perdia o que escreveu).
- **Curtir pet de abrigo** guarda nos favoritos. O pedido formal é o único caminho para o abrigo: antes o app dizia que o interesse tinha sido enviado, e ninguém recebia.
- **Histórico**: adoção concluída e devolução entram na linha do tempo (`petTimeline.js`).
- **Número de resgate** sai de um lugar só (`giveRescueNumber`, em `usePets.js`): cadastro, importação, transferência e pet antigo ao ser editado.
- **Lista de pets do abrigo**: uma busca, filtros recolhidos e lista no celular. "Nova linha" criava um pet vazio direto na busca pública; agora "Novo pet" abre o cadastro com o abrigo escolhido (`/pets/new?abrigo=`). Quem tem permissão de animais sem ser admin também consegue cadastrar.
- **Importação**: basta o nome. Título do anúncio saiu do cadastro, porque o público nunca o via.
- **Topo no celular**: o botão "Cadastrar pet" empurrava o menu para fora da tela de quem tem pets.
- **Teste**: `tests/mobile/manage-pet.spec.js` registra vacina (pública) e consulta (só da equipe), edita, tira o pet da busca e confere o menu do topo.

---

## §42. Painel do abrigo com menos abas (2026-12-31)

- **Menu** em `organizations/domain/adminTabs.js`: sete áreas (Início, Animais, Equipe, Comunicação, Loja, Financeiro, Ajustes), cada aba com a permissão (`needs`) e as flags que a ligam. Aba nova entra ali e no mapa `content` de `OrganizationAdminPanel.jsx`.
- **Endereço** é só a chave da aba (`?tab=applications`). `grupo:aba` continua valendo, porque avisos já enviados e as functions usam esse formato.
- **Uma prestação de contas**, em `clubs/{id}/shelter_ledger`. A pública (`PublicAccountsTab`) lia `club_ledger`, que as regras fecham ao visitante, e aparecia sempre vazia. Mostra só totais: observação pode ter nome de quem doou. Lançamentos de `club_ledger` vêm por "Trazer para cá", com id fixo `old_<id>`.
- **Flags retiradas**: as que só escolhiam entre versão nova e antiga (`shelter_team_v2`, `shelter_foster_v2`, `shelter_mural_v2`, `shelter_exhibition_ops_v1`, `shelter_pet_ops_tables_v1`, `shelter_donations`, `shelter_medication`, `shelter_pet_timeline`, `shelter_indicators`). A aba Saúde segue `shelter_health_records`.
- **`ErrorState` ignora `action`**: usar `onRetry`. O painel ficava sem botão quando a leitura falhava.
- **Pedidos de entrada** só são legíveis por quem administra; quem tem só a permissão de equipe não os vê em "Para resolver hoje".
- **Teste**: `tests/mobile/shelter-panel.spec.js`, com uma pessoa que só tem a permissão de financeiro.

---

## §43. Equipe e voluntários (2026-12-31)

- **Permissões da equipe** são só as chaves que as rules conhecem: `animals`, `volunteers`, `feed`, `donations` e `finance`, com os textos em `organizations/domain/memberPermissions.js`. As cinco subpermissões `volunteers:*` e "gerenciar equipe" para membro comum eram gravadas, mas nada as lia. Cuidar da equipe é de quem administra (`canManageClubTeam`).
- **Administrador**: o interruptor "Administrar o abrigo" chama `setMemberRole`. Antes nenhuma tela promovia alguém, e quem criou o abrigo não conseguia sair. Promover apaga `permissions` (sem o mapa, administrador pode tudo); rebaixar grava `{}`.
- **Linha de pessoa**: `users/components/PersonRow.jsx` (`<details>`) e `ContactLinks`, usados por equipe, voluntários, lares e página pública.
- **Convite por link**: `/entrar/abrigo?codigo=XXXXXXXX`. A administração é avisada quando alguém entra.
- **Cópia da ajuda**: o abrigo não lê `volunteer_profile`, só a cópia em `clubs/{id}/volunteers`. Salvar o perfil agora leva `skills` e `availability` para os abrigos em que a pessoa está ativa ou em pausa; antes, a lista mostrava os dias da inscrição para sempre.
- **Situação do voluntário**: a própria pessoa pausa, volta, sai e encerra em `/perfil/voluntario`, e o abrigo é avisado. Bloqueado só volta a ativo: sair e se inscrever de novo desfazia o bloqueio. Encerrar tudo ignora abrigos que bloquearam a pessoa, porque um item recusado pelas rules derrubava o lote.
- **Excluir voluntário** saiu da tela: as rules só deixam a administração da plataforma apagar, então o botão sempre falhava. "Marcar que saiu" resolve.
- **Telefone com DDD 55** era tratado como código do país e dava "Telefone inválido".
- **Barra de baixo**: item com `needs` em `personaCapabilities.js` some para quem não tem a permissão.
- **Flag retirada**: `shelter_volunteers_v2`.
- **Teste**: `tests/mobile/team-volunteers.spec.js`.

---

## §44. Relatórios do abrigo (2026-12-31)

- **Por que tudo aparecia zerado**: `reportsService` e `indicatorsService` buscavam pets por `shelter_owner_club_id`, campo que pet de abrigo não tem (o dono fica em `owner_id`), passavam `Timestamp` para `new Date()` e devolviam lista vazia quando a leitura falhava. As duas abas saíram.
- **Agora**: `?tab=numbers` abre `ShelterReportTab.jsx`. As contas ficam em `domain/operational/shelterReport.js`: uma lista só de movimentos (chegada, adoção e volta de cada pet), de onde saem cartões, gráfico, tabela e planilha. Endereços antigos (`reports`, `indicators`) continuam abrindo.
- **De onde vem cada número**: chegada é `rescue_date` ou, sem ela, `created_at`; adoção é `adopters_history` mais o pet marcado como adotado sem histórico (sem repetir); volta é `devolutions`. São os mesmos registros da aba "Adoções e devoluções". Depois de uma volta, a espera recomeça.
- **Data sem hora**: `toDay` trata `AAAA-MM-DD` e meia-noite em UTC como a data escrita. Com `new Date`, viraria a véspera no Brasil.
- **Falha não vira zero**: `useShelterPetRecords` devolve `failed`, e as telas dizem de quantos pets faltam registros.
- **Planilhas**: `core/utils/csv.js` (`;` entre colunas, acentos e vírgula decimal). A da prestação de contas abria no Excel em português com tudo numa coluna.
- **Imprimir**: o conteúdo fica em `#print-area`; no papel sai a tabela em vez do gráfico.
- **Teste**: `tests/mobile/manage-pet.spec.js` registra uma adoção e confere que o relatório soma mais uma.

---

## §45. Denúncias e mural do abrigo (2026-12-31)

### Denúncias
- **`/denuncias/nova`**: telefones de emergência antes do formulário, formulário curto e "Suas denúncias" com a situação de cada uma. `?ver=<id>` reabre o documento para imprimir ou salvar em PDF.
- **Fotos em pasta fechada**: `reportService` grava em `reports/{uid}/photos/`. Antes iam para `uploads/`, que é pública. As antigas continuam lá.
- **Código da denúncia**: `reportCode` (8 letras do id) aparece para quem denuncia e para a administração.
- **`window.scrollTo` em `useEffect`**: usar chaves. O Chrome novo devolve uma Promise, e o React tenta chamá-la na limpeza.

### Mural
- **Um cartão só**: `components/mural/MuralPost.jsx` serve à página do abrigo e ao painel. Escrever fica em `MuralComposer.jsx`; gravar, em `useMuralActions(clubId)`.
- **Blocos `match` repetidos se somam**: havia dois para `club_posts`, e o primeiro deixava qualquer pessoa da equipe publicar sem a permissão `feed`. Ficou só o que confere a permissão.
- **Excluir**: publicação com curtida ou comentário não saía nunca. Agora sai com os comentários, em lote.
- **Situação e data**: `derivePostStatus` decide rascunho, agendada, no ar ou arquivada. Publicar um rascunho conta a data a partir daquele momento. Editar não solta do topo nem republica o que estava arquivado.
- **Saíram**: "Mencionar membros" (não avisava ninguém) e o campo de tags. Tags antigas continuam visíveis e na busca.
- **`photo-picker`** (`src/components/ui`): escolher e tirar fotos, igual na denúncia e no mural.

### Testes no celular
- `reports`, `mural` e `team-events` (presença por data). A conta que administra a plataforma nos testes usa o e-mail que o app reconhece: só o papel no perfil não abre `/admin`.

---

## §46. Feiras de adoção, agenda de eventos e cabeçalho (2026-12-31)

### Feiras (na tela, "feira"; no código, `exhibition` e `/vitrines`)
- **Painel**: `ExhibitionsManager` (lista e `?feira=<id>`), `ExhibitionForm`, `ExhibitionDetails`, `ExhibitionPets` (escolha pela foto, animal de fora), `ExhibitionShifts` (vagas de voluntários) e `ExhibitionClose` (encerra com o destino de cada animal, e corrige depois).
- **Adiar leva tudo junto**: escalas e inscrições mudam com a feira, e quem confirmou é avisado. Cancelar libera as pessoas e avisa.
- **Encerrar atualiza o pet**: "Foi adotado" tira o animal da lista de adoção e grava no histórico dele.
- **Regras (`volunteer_participations`)**: quem tem só a permissão `animals` organiza a feira inteira. `event_date` muda até a chegada da pessoa e congela depois. O voluntário nunca mexe na data.

### Agenda (`/eventos`)
- **Eventos de comunidade nunca apareciam**: `z.string().datetime()` recusava o valor do campo `datetime-local`, então marcar um evento sempre dava erro, e a agenda lia `community_posts`. Agora a tela converte para ISO e a agenda lê `community_events`.
- **Uma página só**: feiras, comunidades e equipe, com `?tipo=` e `?cidade=`. `/vitrines` leva para `/eventos?tipo=feiras`; `/vitrines/:id` continua sendo a página da feira.
- **`EventCard`** (`src/components`) é o cartão de evento da Home, da agenda e da comunidade. **`eventWhen(início, fim)`** (`core/utils/time`) escreve a data.
- **`SocialShare`**: usa o compartilhar do aparelho; sem ele, WhatsApp e copiar link.
- A flag `COMMUNITY_EVENT_DETAIL_V1` saiu: a rota já não dependia dela.

### Cabeçalho
- Entre 768 e 1.279 px o seletor de acesso, o sino e o menu da conta ficavam fora da tela. O menu completo aparece a partir de `lg`, só com texto; abaixo disso vale o botão de menu. "Eventos" entrou no menu e na busca rápida.

---

## §47. Comunidades, mural aberto e nome das pessoas (2026-12-31)

### O que não funcionava
- **Criar comunidade** sempre dava erro: a página mandava o `uid` onde o service esperava a pessoa, a comunidade ia sem dono e as regras recusavam. **Excluir** era só da plataforma e deixava o conteúdo órfão.
- **Quem administrava sem ser dono** não conseguia moderar: as regras liam `community.id`, que comunidade antiga não tem.
- **Duas regras para `/communities`**: a primeira abria a escrita só para a plataforma, a segunda para o dono. Regras se somam, então a primeira só confundia. Ficou uma.
- **Dono de comunidade sem dono**: qualquer pessoa podia se declarar dona. O caminho saiu do app e das regras.
- **Aba cortada no celular**: `TabsList` centralizava as abas, e a primeira sumia quando não cabiam. Agora é `safe center`, que vale também para a página do abrigo.

### Como ficou
- Uma página para todo mundo, com o que cada pessoa pode (ver `modules/03-COMMUNITIES.md`). Painel, seis componentes do fórum e o "claim" saíram.
- **`/mural`** junta abrigos e comunidades com os mesmos cartões das páginas deles.
- **`PostCard` e `PostComments`** (`src/components`) servem abrigo, comunidade e conversa. **`PlaceFilter`** é o filtro de cidade e distância das listas.

### Nome no lugar do e-mail
- Quem não tinha nome no perfil aparecia pelo e-mail em comentários, conversas, chat, pedidos e doações. Agora o nome vem de `personName`, e a reserva é "Participante". Textos já gravados não mudam.

### Anexos
- O app oferecia Word e ZIP, que o Storage recusa. Agora oferece só foto e PDF.

---

## §48. Loja do abrigo, Mercado e pedidos (2026-12-31)

### O que não funcionava
- **Perguntas de compradores** não tinham tela de resposta, e ninguém era avisado delas.
- **Produto com tamanhos** e estoque por tamanho aparecia como esgotado. **"Lucro potencial"** dava sempre zero.
- **Entrega**: a compra não perguntava como receber, e o frete cadastrado não entrava em lugar nenhum. Quem ia retirar lia "Enviado".
- **Preço e estoque** do carrinho não eram conferidos ao enviar.
- **Regras**: aceitavam pedido já "pago" e em loja fechada, deixavam a equipe mudar os itens, e quem comprou não podia desistir. Qualquer conta avaliava qualquer produto quantas vezes quisesse.
- **`/mercado`** ficava em branco com a flag desligada, e não havia caminho até "Meus pedidos".

### Como ficou
- Ver `modules/16-STORE.md`. A flag `SHELTER_STORE_V2` saiu: é uma loja só.
- `Stars` e `StarsField` (`components/ui/stars`) servem à loja e à avaliação de adoção. `PhotoPicker` escolhe a capa e aceita vídeo.

### Janelas (`components/ui/dialog.jsx`)
- Toda janela entrava deslizando do canto: a animação começava em `translate(0, 0)`, e o centro é `translate(-50%, -50%)`. Agora abre no lugar.
- Dentro de uma janela, bloco com `overflow-x-auto` encolhe até sumir quando a janela atinge a altura máxima (item de grade com rolagem tem altura mínima zero). Usar `min-h-fit`.

---

## §49. Abrigos, voluntariado e conta da pessoa (2026-12-31)

### O que não funcionava
- **Convite para a equipe**: quem abria a página do abrigo via um botão parado, "Você foi convidado". Só dava para aceitar pelo sino.
- **Lista de abrigos**: abria filtrada pela cidade da pessoa num raio de 25 km, quase sempre vazia, e falha de carregamento parecia "nenhum abrigo".
- **Pedidos de adoção em três telas**: a abrigos no perfil, a tutores em "Meus interesses" (até 30 pets, sem avisar) e números sem lista no "Meu painel".
- **Preferências**: desligar o e-mail travava as escolhas que também valem para o celular. "Resumo semanal" e "Novidades" não existem no servidor.
- **Voluntários**: a página prometia declaração de horas em PDF, que não existia.

### Como ficou
- `/organizacoes`: todos os abrigos, os da cidade da pessoa primeiro, com busca e o vínculo que ela tem em cada um (`domain/directory.js`).
- `/entrar/abrigo` e `/entrar/comunidade` usam a mesma tela (`GroupEntry`). O convite se aceita ou recusa ali e na página do abrigo (`TeamInvite`).
- `/meu-painel` é **Minhas adoções**: ver `modules/11-ADOPTER.md`. A flag `SHELTER_ADOPTER_DASHBOARD_V1` saiu, porque só escondia a página.
- `/perfil` é uma lista de atalhos, com o que espera resposta em cima. As âncoras das abas antigas redirecionam.
- `/preferencias` junta avisos, aparência, baixar dados e excluir conta. Está em `LEGAL_ALLOWED_PATHS`: quem recusa os termos precisa conseguir excluir a conta.
- Declaração de horas em PDF na agenda do voluntário, com a flag `VOLUNTEER_HOURS_PDF_V1` (desligada).
- `/organizacoes/hub`, `/meus-interesses` e `/dashboard/doador` redirecionam.
- Pedidos da loja chamam-se **Minhas compras**, para não confundir com pedidos de adoção. A rota continua `/meus-pedidos`.

---

## §50. Tarefas da equipe, conversas e documentos do abrigo (2026-12-31)

### O que não funcionava
- **Tarefas**: concluir pedia quatro passos e um texto obrigatório. "Quem faz" lia um campo que não existe, então nunca sugeria a equipe e "Minhas tarefas" ficava sempre vazia. Quem recebia uma tarefa não era avisado.
- **Conversas**: "Sair do grupo" e "Excluir mensagem" falhavam sempre, porque as regras proibiam. "Não lidas", "Grupos", a hora e as fixadas liam campos inexistentes. Não havia marca de mensagem nova.
- **Conversa com o abrigo**: relia todas as mensagens a cada 8 a 10 segundos, e abrir a tela já criava um registro vazio.
- **Documentos do abrigo**: "Publicar" não mostrava a ninguém, "Exigir aceite" não valia em lugar nenhum e os rascunhos eram legíveis por qualquer pessoa em `clubs/{id}.documents`.

### Como ficou
- `clubs/{id}/tasks`: concluir é um toque. A lista vem por prazo, "Quem faz" é a equipe do abrigo (`club_members.user_name`) e quem recebe a tarefa é avisado.
- **Conversas**: ver `modules/08-CHAT.md`.
- **Documentos**: texto simples em `clubs/{id}/documents/{docId}`, com três modelos. O publicado aparece na página do abrigo, tem endereço próprio (`/organizacoes/:orgId/documentos/:docId`), pode ser impresso e, se o abrigo quiser, é lido no pedido de adoção. O campo antigo `clubs/{id}.documents` não é mais usado (nenhum abrigo tinha documentos).
- Trecho `[preencha: ...]` de um modelo impede a publicação até ser completado.
- Regras novas: grupo e mensagens em `conversations`, `read_at_ms` e anexos em `club_chat_threads`, e `clubs/{id}/documents`. Sem índice novo.

---

## §51. Doações, equipe, textos e limpeza (2026-12-31)

### O que não funcionava
- **Doações**: confirmar um comprovante não somava no arrecadado nem entrava na prestação de contas. O abrigo refazia as contas à mão em dois lugares. Quem doou nunca sabia o que aconteceu com o comprovante.
- **Comprovante** ia para `uploads/`, que qualquer pessoa com o endereço abre.
- **Regras**: quem doava podia criar o comprovante já confirmado, ou em nome de outro abrigo.
- **Equipe**: não havia como sair de um abrigo. O app dizia "Só você administra" a quem não era a única pessoa. Visitante via a aba Equipe carregando para sempre.
- **Link com `?tab=`** abria a página do abrigo no topo, e a pessoa não via a aba.
- Cerca de 5.000 linhas sem uso, 18 blocos de regras de coleções extintas e chaves de recursos que não mudavam nada.

### Como ficou
- **Doações e equipe**: ver `modules/02-ORGANIZATIONS.md`. Lançar e estornar estão em `shelterLedgerService.js` (`addDonationEntry`, `reverseEntry`), usados também por Padrinhos.
- **Regras**: criar comprovante exige `pending`, o abrigo da campanha e envio ligado. A equipe grava também `confirmed_amount` e `entry_id`. Sem índice novo.
- **Limpeza**: saíram a galeria e o kanban antigos, as páginas `/abrigo/*`, o hCaptcha do voluntário (nunca teve chave) e as flags `V4_PERSONA_ADOPTER`, `V4_PERSONA_PLATFORM_ADMIN` e `V4_PERSONA_VOLUNTEER_POOL`.
- **Textos**: sem palavras técnicas na tela ("feature flag", "chat", "workflow", "admin") e sem emoji. Cores literais viraram tokens.
- **Aviso de cookies**: duas ações do mesmo peso, "Só os essenciais" e "Aceitar".

### Não refazer
- Os comprovantes antigos continuam em `uploads/`. Mover é mexer em dados de produção: está nas pendências do dono.

---

## §52. Tema escuro, leitura, avisos e abertura mais leve (2026-12-31)

### O que não funcionava
- **Tema escuro**: é o padrão de quem usa o celular no escuro, e várias telas ficavam ilegíveis. As caixas `arena-*` tinham fundo branco fixo, e as cores do abrigo (`clubs.theme`) punham fundo claro sob texto claro no painel e na página do abrigo.
- **Cores do abrigo**: uma cor clara escolhida pelo abrigo apagava o texto dos botões, também no tema claro.
- **Falha de internet** aparecia como lista vazia ("Você ainda não tem pets") em mais de dez telas. O `onError` global de consultas não existe no TanStack Query 5, então nada era registrado.
- **Sino**: carregava todos os avisos da pessoa, cortava o texto e não funcionava pelo teclado.
- **Radar**: sem as respostas sobre a casa, avisava de quase todo pet, e a ajuda dizia que ele filtrava por região.
- Toda página esperava uma fonte de ícones que ninguém usava, e a lista de pets baixava 120 kB só para a animação do cartão.

### Como ficou
- **Superfície é sempre token** (`bg-card`, `bg-background`). `bg-white` só em QR Code e sobre foto. O que fica sobre foto é `bg-black/..` com `text-white`, nunca `foreground`.
- No escuro, `accent` e `destructive` são tons claros, porque também são cor de texto. `primary` no claro desceu para 40% de luz: passa no contraste até sobre `bg-primary/10`.
- **Cores do abrigo**: `buildClubThemeStyle` ajusta o tom até o texto ficar legível. Valem só no claro (`html:not(.dark) .club-theme`). A capa vale nos dois. O fundo escolhido ocupa a largura toda da página, e o vermelho dos erros também é ajustado.
- **Consulta que falha** mostra `ErrorState` com "Tentar novamente". O registro fica no `QueryCache` e no `MutationCache` (`App.jsx`).
- **Sino**: chama-se **Avisos**, traz os 100 mais recentes (índice `notifications` que já existia) e abre com `@radix-ui/react-popover`.
- **Radar**: pede as respostas antes de ligar. A lista de pets vazia oferece o radar.
- **Lista de pets**: duas colunas no celular, sem o bloco recolhível.
- Texto da interface tem no mínimo 12 px, fora o contador do sino, as iniciais e a barra de baixo.
- As fontes são pedidas no `index.html`, não dentro do CSS.

### Testes
- `tests/mobile/axe.mjs` (`expectReadable`) verifica cada tela no claro **e** no escuro. `readable.spec.js` cobre as telas de quem tem conta.

---

## §53. Bloquear uma pessoa nas conversas (2026-12-31)

Qualquer conta pode iniciar conversa com qualquer outra, e a única saída era tirar a conversa da lista, que voltava na mensagem seguinte.

- Na conversa de duas pessoas, o menu ganhou **Bloquear esta pessoa**. Ninguém escreve nem edita até quem bloqueou desbloquear. A outra pessoa não é avisada e lê só "Não é possível escrever nesta conversa".
- Dado: `conversations/{id}.blocked_by` (lista de uids, campo novo e opcional). As regras recusam mensagem, edição e bloqueio em nome de outra pessoa.
- Flag `CHAT_BLOCK_V1`, desligada. Com ela desligada o menu não aparece, mas uma conversa já bloqueada continua bloqueada.
- Grupo e conversa com abrigo ficam como estavam: do grupo a pessoa sai, e o abrigo encerra a conversa.

Testes: `tests/security/chat.emulator.mjs`, `tests/mobile/chat.spec.js`.

---

## §54. Radar por estado, prévia de link, feira e exclusão de conta (2026-12-31)

- **Radar**: o servidor avisa só de pet do mesmo estado da pessoa, e só quem já respondeu sobre a casa (`matchesRadar` em `functions/matching.js`). Pet sem estado não é barrado.
- **Prévia de link** (`functions/pageMetaCore.cjs`): além de pet e abrigo, cobre feira, comunidade, evento, documento publicado, produto (`?tab=store&produto=`) e doação (`?tab=donations`). Abrigo fora da lista pública e comunidade oculta continuam sem prévia. Página pública nova precisa de uma linha em `PAGES` e de um `rewrite` no `firebase.json`.
- **Feira pública**: mostra os animais escolhidos para ela. O espelho `exhibitions_public` leva só os ids (`pet_ids`), e a página lê cada pet na hora. Feira antiga mostra os animais do abrigo até ser salva de novo.
- **Exclusão de conta** (`functions/accountLeftovers.js`): tira nome e contato de pedido encerrado, avaliação, pergunta e comprovante de doação, sem apagar documento. Nasce desligada (`account_leftovers_v1`, 09-DEPLOY §7.1).
- **Saíram**: `accountPurgeCron` (nunca publicada; apagaria também os aceites de termos), `galleryPurgeCron` (nunca publicada) e o espelho `foster_placements_public`, que nenhuma tela lia. `onKanbanTaskCreated` e `onFosterWriteMirror` ficam sem efeito em `functions/retired.js`, porque tirar do código uma função publicada para o deploy.

Testes: `functions/pageMeta.test.js`, `matching.test.js`, `accountLeftovers.test.js`, `publicMirrorsCore.test.js`.

---

## §55. Abrigo ou animal excluído não volta para outra conta (2026-12-31)

Excluir um abrigo ou um animal não apaga as subcoleções (contratos, entrevistas, histórico de adotantes, saúde). O id continua em links antigos, e a regra deixava qualquer conta recriar o documento com o mesmo id, virar dona e ler o que sobrou.

- `clubs` e `pets` só podem ser criados com id que começa com os 8 primeiros caracteres do uid de quem cria (`startsWithOwnUid` em `firestore.rules`, `newOwnedId` em `src/core/utils/ownedId.js`). Vale também para tudo que já foi excluído, sem mexer em dados. Quem criar por script usa o Admin SDK e não passa por essa regra.
- Excluir abrigo com animal para adoção é recusado, com a contagem e o que fazer. Antes, os anúncios continuavam na busca sem ninguém para responder.
- A exclusão agora também apaga pedidos de entrada e convites, e funciona com mais de 500 registros.
- Em aberto: apagar as subcoleções que sobram depende de rotina no servidor e do prazo de guarda (LGPD).

Testes: `tests/security/club-members.emulator.mjs`, `tests/mobile/shelter-delete.spec.js`.

---

## §56. Lugares: um seletor só e menus por função (2027-01-01)

Primeira das nove etapas da revisão de tipos de usuário. A equipe de abrigo não tinha como sair do painel (o seletor sumia e `/` a devolvia), abrir uma página trocava o acesso ativo sem avisar, e havia três seletores diferentes.

- **Modelo**: uma conta, funções que se somam, e **lugares**: Minha área, cada abrigo em que a pessoa tem tarefa, cada comunidade que administra e Administração. O lugar sai do endereço da página (`src/core/domain/places.js`). Não há acesso ativo para guardar nem para divergir da tela.
- **Seletor** "Onde você está" (`components/nav/PlaceSwitcher.jsx`), para quem tem mais de um lugar, inclusive dentro do abrigo. Substitui `PersonaSwitcher`, `ShelterPicker` e `VolunteerShelterPicker`.
- **Menus** (`components/nav/PlaceNav.jsx`): barra de baixo com até cinco itens por lugar, também para quem não entrou. No abrigo, só o que a permissão da pessoa abre, e o "Mural" é o de dentro do painel. Menu da conta só com o que a pessoa usa, com o tema dentro dele.
- `PersonaGate` deixa de trocar o acesso sozinho. O painel do abrigo continua conferindo o vínculo, e as regras do banco não mudaram.
- `/` volta ao último lugar aberto no aparelho.
- Flag `PLACES_V1`, desligada; depende de `V4_PERSONA_ENABLED`. Com ela desligada, tudo fica como antes.
- Ainda não muda: participar de comunidade sem administrar não é lugar; adoção opcional, página Minha área e separação da gestão da comunidade são as próximas etapas.

Testes: `src/core/domain/places.test.js`, `tests/mobile/places.spec.js`.

---

## §57. Entrada por função e adoção opcional (2027-01-01)

Segunda etapa da revisão de tipos de usuário. Quem vinha só cuidar de um abrigo virava adotante: feed, favoritos e radar no menu, e perguntas sobre a própria casa.

- **Campo novo, aditivo**: `users/{uid}.adoption_enabled` (booleano). Sem ele, adoção ligada. As regras do banco já permitem à própria pessoa gravar.
- **Primeiro acesso**: conta nova que chega por `/entrar/abrigo` ou `/entrar/comunidade` passa por `/acesso` com a função já marcada e a pergunta "Também quero ver e adotar pets" (desligada para abrigo, ligada para as demais). O código de convite do endereço é mantido.
- **Sem adoção**: menus sem Pets, `/` leva ao primeiro lugar que a pessoa cuida ou à Minha área, o cadastro pede só nome e cidade, e o coração e o "Quero adotar" somem. `/feed`, `/radar` e `/quero-adotar` explicam e oferecem ligar (`AdoptionGate`).
- **Mudar depois**: Preferências, seção Adoção. Pedidos já enviados continuam valendo e visíveis em Minha área.
- Entrar sem destino volta a `/` (último lugar) quando os lugares estão ligados.
- Flag `ADOPTION_OPTIONAL_V1`, desligada; depende de `PLACES_V1`.

Código: `src/core/hooks/useAdoption.js`, `src/components/AdoptionSwitch.jsx`. Testes: `src/core/domain/places.test.js`, `tests/mobile/entry.spec.js`.

---

## §58. Minha área organizada por função (2027-01-01)

Terceira etapa da revisão de tipos de usuário. `/perfil` era uma lista de atalhos que não dizia em que abrigos e comunidades a pessoa estava nem o que podia fazer em cada um.

- **Grupos**: Precisa de você (convites de equipe com aceitar e recusar, propostas de lar temporário, tarefas), Você (adoção, pets, voluntariado, conversas, compras), Meus abrigos, Minhas comunidades e Conta.
- **Cada abrigo e comunidade** mostra o papel em uma linha, separa "Abrir gestão" de "Ver página" e, no abrigo, lista o que a permissão da pessoa libera. As frases saem de `accessSummary` e `MEMBER_PERMISSIONS`, as mesmas da aba Equipe.
- `listMyCommunities` passa a devolver `my_permissions`.
- Flag `MY_AREA_V1`, desligada; depende de `PLACES_V1`. Sem ela, `/perfil` fica como antes.

Código: `src/pages/MyArea.jsx`, `src/core/domain/myArea.js`. Testes: `src/core/domain/myArea.test.js`, `tests/mobile/{places,entry}.spec.js`.

---

## §59. Gestão separada das páginas públicas (2027-01-01)

Quarta etapa da revisão de tipos de usuário. A comunidade misturava na mesma página o que todo mundo vê e o que só a administração usa, e nenhuma tela interna dizia que era interna.

- **Gestão da comunidade** em `/comunidade/:id/gestao`: Pessoas, Eventos, Convites e Dados. Só quem administra entra; as regras do banco já barravam o resto e não mudaram.
- **Página da comunidade** fica igual para todos. Quem administra vê só o botão "Abrir gestão". Quem tem a tarefa de publicar ou marcar eventos continua fazendo isso ali.
- **Faixa de gestão** (`ManageBar`) no painel do abrigo, na gestão da comunidade e nas telas da administração: diz o papel da pessoa e leva à página pública.
- No seletor de lugares, a página pública da comunidade passa a contar como "Minha área", como já era com o abrigo.
- `?tab=config` leva à gestão. Com a flag desligada, `/gestao` volta para `?tab=config`.
- Flag `MANAGE_AREA_V1`, desligada; depende de `PLACES_V1`.

Código: `src/components/nav/ManageBar.jsx`, `src/modules/communities/pages/CommunityManage.jsx`, `src/core/domain/places.js`. Testes: `CommunityManage.test.jsx`, `CommunityDetail.test.jsx`, `places.test.js`, `tests/mobile/places.spec.js`.

---

## §60. Painel da administração com busca, fila e fichas (2027-01-01)

Quinta etapa da revisão de tipos de usuário. O painel era uma lista de telas soltas: para entender uma pessoa ou um abrigo era preciso passar por várias.

- **Busca única** no topo de `/admin`: telas, pessoas, abrigos, comunidades e recursos. Ignora acento.
- **Para resolver**: denúncias, pedidos de selo e abrigos em revisão em uma fila só, do mais antigo ao mais novo.
- **Seções por assunto**, com uma frase do que cada uma faz.
- **Fichas** em `/admin/usuarios/:id`, `/admin/organizacoes/:id` e `/admin/comunidades/:id`, ligadas entre si. A da pessoa junta abrigos, comunidades, voluntariado, pets, pedidos, denúncias e histórico. O e-mail aparece mascarado; conversas, ouvidoria e respostas de adoção não aparecem.
- **Recursos** agrupados por assunto, com aviso quando falta ligar outro antes.
- Flag `ADMIN_HUB_V1`, desligada. Com ela desligada, `/admin` é a tela de antes e as fichas voltam para a lista.

Fora desta etapa: entrar na gestão de um abrigo ou comunidade e revelar o contato, que dependem de justificativa registrada. "Contas a reativar" e "erros da plataforma" não entraram na fila porque a plataforma não guarda esses dados.

Código: `src/modules/admin/domain/adminMap.js`, `pages/AdminHome.jsx`, `pages/AdminRecord.jsx`, `components/{UserActions,ClubControls,CommunityControls}.jsx`. Testes: `adminMap.test.js`, `tests/mobile/admin.spec.js`.

---

## §61. Entrada da administração com justificativa registrada (2027-01-01)

Sexta etapa da revisão de tipos de usuário. Antes, as rules deixavam quem tem o papel `platform_admin` ler e mudar quase tudo dentro de qualquer abrigo, sem registro, e o painel do abrigo expulsava a administração.

**Nas rules (valem desde o merge, com a flag ligada ou não):**
- O papel `platform_admin` sozinho não abre mais a gestão de abrigo ou comunidade alheios, nem dados pessoais (perfil de adotante e de doador, aceites, pedidos, contratos, voluntariado, lar temporário).
- `adminInside(tipo, id)`: dono da plataforma (e-mail e papel) com acesso aberto há menos de 60 minutos, pela hora do servidor.
- O acesso (`admin_access_sessions/{uid}_{tipo}_{id}`) e o registro (`admin_access_logs/{id}`) nascem no mesmo commit, um conferindo o outro. O registro não muda nem se apaga: só recebe a hora em que o acesso foi encerrado.
- Nunca abrem, nem com acesso: conversas com o abrigo, ouvidoria e assinatura de contrato (`isClubOwnTeam`). Com acesso, a administração também não pode se incluir na equipe nem trocar quem é responsável.
- Sem acesso, a administração continua podendo: cuidar da lista pública (situação, destaque, comunidade e selo), moderar pets e conteúdo público, tratar denúncias e excluir. Também continua lendo o documento `users` e a equipe dos abrigos, de que as telas de contas e de avisos precisam: o e-mail mascarado na ficha é proteção da tela, não do banco.

**Na tela (flag `ADMIN_ENTRY_V1`, desligada, depende de `ADMIN_HUB_V1`):**
- Na ficha: "Entrar na gestão" ou "Ver dados da pessoa", com motivo e explicação de pelo menos 20 letras.
- Uma faixa no alto de toda tela mostra onde há acesso aberto, quanto tempo resta e o botão de encerrar.
- `/admin/acessos` lista todos os acessos; cada ficha mostra os dela.
- `useMyMembership` e `useMyCommunityMembership` devolvem uma participação com `via_entry: true` enquanto o acesso vale. Quem precisar distinguir da equipe de verdade confere esse campo.

Antes de ligar a flag: a Política de Privacidade precisa contar que a administração pode entrar, em que casos e com registro.

Testes: `tests/security/admin-entry.emulator.mjs` (sem acesso, com acesso, vencido, encerrado), `adminEntryService.test.js`, `tests/mobile/admin-entry.spec.js`.

## §62. Aparência e textos editáveis pela administração (2027-01-01)

Sétima etapa da revisão de tipos de usuário (flag `ADMIN_APPEARANCE_V1`, desligada, depende de `ADMIN_HUB_V1`). Desligada, o site fica exatamente com as cores e os textos do código.

**O que dá para mudar em `/admin/aparencia`:** cores dos temas claro e escuro e das faixas escuras, cantos, letra dos títulos, logo, foto e ordem das seções da página inicial, e os textos de 8 grupos de páginas.

**Como funciona:**
- `src/core/domain/appearance.js`: opções, `normalizeAppearance` (descarta tudo o que não conhece) e `appearanceCss`, que troca as variáveis de `index.css`. Cor sem contraste com o texto é ajustada nos dois temas. Os padrões ficam repetidos em `THEME`; `appearance.test.js` falha se `index.css` mudar sozinho.
- `src/core/domain/siteTexts.js`: lista dos textos. Para tornar mais um editável, incluir ali e usar `useSiteText()` na tela: `t('pagina.chave')`.
- `src/core/lib/appearanceStore.js`: fica fora do React. A publicada é guardada no aparelho, para o site não abrir com as cores antigas; a prévia vale só na aba de quem edita.
- Canto novo fora da escala do Tailwind precisa multiplicar por `--round`: `rounded-[calc(22px*var(--round))]`.

**Banco:** a aparência no ar é `platform_settings/global.appearance`, documento que o site já lia ao abrir. `appearance_versions/draft` é o rascunho; os outros documentos da coleção são as publicações, que não mudam nem se apagam. Publicar grava tudo em um lote e registra em auditoria.

Os três textos que já eram editáveis em Configurações continuam valendo como original quando o campo novo está vazio. Com a flag ligada, Configurações mostra só os limites.

Ainda não mudam por aqui: o ícone do aplicativo instalado, os textos dos avisos automáticos e os documentos legais.

Testes: `appearance.test.js`, `appearanceStore.test.jsx`, `tests/security/appearance.emulator.mjs`, `tests/mobile/appearance.spec.js`.

## §63. Funções, cargos prontos e quem pode criar (2027-01-01)

Oitava etapa da revisão de tipos de usuário (flag `ADMIN_ROLES_V1`, desligada, depende de `ADMIN_HUB_V1`).

**Em `/admin/funcoes`:** a administração edita os cargos prontos (nome, explicação e o que cada um pode), liga e desliga o cadastro de abrigos e de comunidades, e muda os nomes e as descrições das funções que aparecem na entrada do site.

**No abrigo:** na aba de equipe, um toque dá o cargo. "Ajustar ponto a ponto" continua disponível.

**Como funciona:**
- `src/core/domain/roles.js`: cargos de fábrica, `normalizeRoles` e `presetOf`. O cargo **não** é gravado na pessoa: ele só marca as permissões que já existiam em `club_members`, e a tela reconhece o cargo pelas permissões. Editar um cargo depois não muda quem já o recebeu.
- `useRoles()` devolve `presets` e `canCreate`. Página de criação nova deve usar `CreationClosed`.

**Banco:** tudo fica em `platform_settings/global.roles`, sem coleção nova. O fechamento também vale nas rules: `creationOpen(kind)` na criação de `clubs` e `communities`. Sem o campo ou com a flag desligada, a criação fica aberta como hoje. A administração cria mesmo com o cadastro fechado. O que já existe não muda.

Testes: `roles.test.js`, `tests/security/roles.emulator.mjs`, `tests/mobile/shelter-delete.spec.js` (as configurações que valem para o banco inteiro ficam nesse arquivo, para não atrapalhar os outros roteiros).

## §64. Ajuda por função, "ver como" e cada página conferida (2027-01-01)

Nona etapa da revisão de tipos de usuário (flag `ROLE_GUIDES_V1`, desligada). O "ver como" fica em `/admin` e depende de `ADMIN_HUB_V1`.

**Com a flag ligada:**
- A Ajuda separa os assuntos por função (`/ajuda?funcao=<id>`), com as funções da pessoa primeiro. Guias em `src/core/domain/guides.js`.
- `RoleIntro` mostra três passos na primeira visita. Dispensado, fica guardado no aparelho (`viralata:intro:<uid>:<id>`) e continua na Ajuda. Em telas com abas, só na primeira aba.

**Ver como** (`src/core/lib/viewAs.js`): a administração confere o site como visitante, adotante ou equipe, só na aba atual. Só reduz o que aparece; a conta e as rules continuam as mesmas, e o que for feito vale de verdade. `updateUserProfile` grava a partir do perfil real, nunca do reduzido.

**Corrigido para todos, sem flag:**
- Link direto para página com recurso ligado (`/ajuda`, `/mercado`) levava o visitante a outra página, porque os recursos chegam do banco depois da primeira tela. Página atrás de flag deve sair com `<FlagOff to="..." />`, nunca com `<Navigate>` direto.
- As páginas legais mostram que estão carregando, e o topo não mostra "Entrar" antes de reconhecer a conta.
- O termo de voluntariado não estoura mais a largura do celular.

Testes: `guides.test.js`, `FlagOff.test.jsx`, `tests/mobile/role-guides.spec.js` e `tests/mobile/every-page.spec.js`, que abre cada página com cada função no celular e no computador (título, carregamento, destino, rolagem lateral e erros). **Página nova entra na lista desse arquivo.**

## §65. Textos dos avisos automáticos no painel (2027-01-01)

Aba "Avisos" em Aparência e textos (flag `ADMIN_APPEARANCE_V1`, desligada), com o mesmo rascunho, publicação e histórico dos outros textos. Com a flag desligada, saem os textos originais.

- **Um catálogo só:** `functions/noticeTexts.json`, lido pelo site (`NOTICE_TEXTS` em `siteTexts.js`) e pelas functions (`functions/noticeTexts.js`). Fica em `functions/` porque o deploy delas só leva essa pasta.
- **No site:** `...notice('lar.aceito', { pessoa, pet })`, de `appearanceStore.js`. Devolve título e texto publicados, nunca a prévia.
- **No servidor:** `notice(await publishedTexts(db), chave, valores)`. Se a leitura falhar, sai o original.
- Palavras entre chaves são trocadas no envio. O painel mostra quais valem em cada aviso e acusa as que não existem.
- Conversas, comunicados e a mensagem escrita por uma pessoa continuam sendo só dela.

**Aviso novo entra no catálogo**, não no meio do serviço. Os testes `siteTexts.test.js` e `functions/noticeTexts.test.js` conferem que toda chave citada existe.

Três textos originais mudaram de redação para caberem em um campo só: remédio do dia, documento vencendo e saída do voluntário.

## §66. Cartas do feed na ordem certa (2027-01-01)

**Sintoma:** em Pets, a foto aparecia atrás da carta arrastada e sumia quando a carta seguinte assentava, ficando só a cor de fundo.

**Causa:** em `SwipeDeck`, cada carta de trás tem `transform` (escala e deslocamento), então vira um contexto de empilhamento próprio, e o `zIndex` posto dentro dela (em `SwipeCard`) não valia contra as vizinhas. A terceira carta cobria a segunda. Quem arrastava via a foto do pet errado; ao soltar, entrava o pet certo, às vezes sem foto.

**Correção:** o `zIndex` fica no elemento que tem o `transform` e vem da ordem da lista, com `isolate` no baralho. A carta que sai voa por cima da próxima, para a direita ao curtir e para a esquerda ao passar (o lado vem do `custom` do `AnimatePresence`).

Teste: `SwipeDeck.test.jsx`.
