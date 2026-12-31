# 19-FAQ-AND-MISTAKES.md — FAQ + Erros Comuns

> **Atualizado em 2026-08-03** (sw-v75..v97 + PR #204..#208)
>
> Respostas para perguntas frequentes + armadilhas comuns.

---

## §1. FAQ — Perguntas Frequentes

### §1.1. Onde está X?

**P: Onde está o feed de pets?**
R: `src/modules/pets/pages/PetFeed.v3.jsx` (V3) ou `PetFeed.v1.jsx`
(V1 legacy). Wrapper em `src/pages/Feed.jsx` decide via feature flag.

**P: Onde está o detalhe de pet?**
R: `src/modules/pets/pages/PetDetail.jsx` (admin) ou
`PetDetailView.jsx` (público).

**P: Onde está o painel admin da plataforma?**
R: `src/modules/admin/pages/AdminDashboard.jsx`. Rota: `/admin`.

**P: Onde está o painel admin de ONG?**
R: `src/modules/organizations/pages/OrganizationAdminPanel.jsx`
(o menu fica em `domain/adminTabs.js`).
Rota: `/organizacoes/:id/admin`.

**P: Onde está o painel de abrigo?**
R: `src/modules/organizations/pages/OrganizationAdminPanel.jsx`.
Rota: `/organizacoes/:orgId/admin`. O menu está em `organizations/domain/adminTabs.js`.

**P: Onde estão as tarefas da equipe?**
R: `src/modules/shelter/components/tasks/`. Aba `?tab=tasks` do painel. O kanban antigo não existe mais.

**P: Onde está o mural da comunidade?**
R: `src/modules/communities/components/CommunityMural.jsx`.
Rota: `/comunidades/:id/mural`.

**P: Onde está o chat?**
R: `src/modules/chat/pages/ChatPage.jsx`. Rota: `/chat`.

**P: Onde estão as notificações?**
R: `src/modules/notifications/components/Notifications.jsx` (sino no
TopBar) + `NotificationsPage.jsx` (página completa).

**P: Onde está o relatório de denúncias?**
R: `src/modules/reports/pages/CreateReport.jsx` (criar) +
`MyReports.jsx` (user) + `AdminReports.jsx` (admin).

### §1.2. Como adicionar Y?

**P: Como adicionar um novo pet?**
R: User clica em "Cadastrar pet" → `CreatePet.jsx` → chama
`createPet()` em `petService.js` → grava em `pets/{petId}` +
auto-gera `pet_seq` via Cloud Function → log em `pet_audit_log`.

**P: Como adicionar uma nova ONG?**
R: User vai em `/organizacoes/criar` → form → chama `createClub()`
em `clubService.js` → grava em `clubs/{clubId}` → status
`pending` (aprovação por platform_admin).

**P: Como adicionar um novo admin de ONG?**
R: Owner da ONG vai em `/organizacoes/:id/admin/membros` → adiciona
uid → role + permissions → grava em `clubs/{clubId}/members/{uid}`.

**P: Como adicionar um novo voluntário?**
R: User vai em `/voluntarios/seja` → wizard → cria perfil em
`volunteer_profile/{uid}` + join em `clubs/{clubId}/volunteers/{uid}`.

**P: Como adicionar uma nova rota?**
R: Editar `src/App.jsx` + adicionar entrada em `04-PAGES-ROUTES.md`.

**P: Como adicionar um novo campo em pet?**
R:
1. Adicionar em `02-DATA-MODEL.md` §2.2
2. Adicionar em `firestore.rules` se afeta permissões
3. Adicionar em `src/modules/pets/domain/petSchema.js` (Zod)
4. Atualizar `PetCard.jsx`, `PetDetail.jsx` para usar
5. Adicionar runtime test
6. Adicionar migration se aplicável

**P: Como adicionar um novo feature flag?**
R:
1. Adicionar em `src/core/config/featureFlags.js` DEFAULT (false)
2. Se OFF→ON muda comportamento, adicionar em `migrateLegacyFlags`
3. Bumpar `FLAGS_MIGRATION_VERSION`
4. Adicionar entrada em `platform_settings/main.feature_flags` (admin)
5. Ativar via `/admin/flags`

### §1.3. Por que Y?

**P: Por que `pet_seq` é imutável?**
R: Para ter ID permanente estável. Migrações podem renomear docId
mas `pet_seq` permanece. Ver `D-PET-SEQ-IMMUTABLE`.

**P: Por que há V1 e V3 mas não V2?**
R: V2 foi pulado para economizar tempo. V1 → V3 direto.
Wrappers em `src/pages/` decidem via feature flag.

**P: Por que feature flags para tudo?**
R: Para permitir ativar/desativar features sem deploy.
Admin pode ligar aos poucos. Ver `D-FEATURE-FLAGS-OBRIGATORIAS`.

**P: Por que service worker é bumpado a cada deploy?**
R: Para evitar bundle stale. SW vN-1 pode servir bundle antigo.
Bump vN → vN+1 força fresh. Ver `D-PWA-BUMP-ALWAYS-UI`.

**P: Por que runtime tests são obrigatórios?**
R: Static analysis não pega variáveis undefined em escopo
(ex: `canEdit` em `PetDetail.jsx:770`). Runtime test renderiza
o componente e detecta. Ver `D-PET-DETAIL-RUNTIME-TEST`.

**P: Por que emojis não são permitidos?**
R: Pedido do usuário. Usar `lucide-react` para ícones.
Ver `D-USER-EMOJIS`.

**P: Por que `window.location.reload()` é perigoso?**
R: Interrompe user no meio de ação. Sempre deferir.
Ver `D-PWA-STALE-UNREGISTER-DEFER`.

**P: Por que defense-in-depth?**
R: Para garantir segurança em todas as camadas:
UI esconde + Hook valida + Service re-valida + Rules bloqueia.

**P: Por que 3 audit scripts + 1 combinado?**
R: Para validar:
1. Imports lucide (tree shaking)
2. aria-current (acessibilidade)
3. Referências em docs (links quebrados)
Combinado em `audit-docs.mjs` para rodar tudo de uma vez.

### §1.4. Onde encontro Z?

**P: Onde encontro as decisões de design importantes?**
R: `13-DECISIONS.md` (D-*).

**P: Onde encontro os fixes recentes?**
R: `15-RECENT-FIXES.md` (últimos 30 dias).

**P: Onde encontro o schema do Firestore?**
R: `02-DATA-MODEL.md` (completo).

**P: Onde encontro as regras do Firestore?**
R: `firestore.rules` (2155 linhas) + `07-FIRESTORE-RULES.md` (helpers).

**P: Onde encontro os testes?**
R: `*.test.jsx` e `*.test.js` ao lado de cada arquivo.
Runtime tests: `*.runtime.test.jsx`.

**P: Onde encontro o SCRUM?**
R: `.harness/SCRUM_TASKS.json` + UI em `/scrum` (admin).

**P: Onde encontro os workflows de deploy?**
R: `.github/workflows/` + `09-DEPLOY.md`.

**P: Onde encontro os ícones?**
R: `node_modules/lucide-react`. Import explícito em cada arquivo.
Validar com `scripts/validate-lucide-imports.mjs`.

### §1.5. Como debug X?

**P: Bundle deployed mas user não vê a feature?**
R: SW vN-1 cacheado. Ver:
- Bundle deployed: `curl -m 10 -s https://viralata.web.app/ | grep index`
- SW: `curl -m 10 -s https://viralata.web.app/sw-v74.js`
- Feature no bundle: `curl ... | grep "feature-name"`
- SW no browser: DevTools → Application → Service Workers

**P: Test falha com "X is not a function"?**
R: Mock mal feito. Verificar se mock exporta corretamente.

**P: Test falha com "Cannot destructure X"?**
R: Provider mockado faltando. Adicionar `QueryClientProvider`,
`MemoryRouter`, etc.

**P: Build falha com import error?**
R: Path errado, componente não existe, ou default vs named export.
Verificar `import MyComponent from './MyComponent'` vs
`import { MyComponent }`.

**P: Firestore "Permission denied"?**
R: Rules não deployadas OU helper com erro OU path errado.
Ver: `firebase firestore:rules:get` + `firebase emulators:start`.

**P: "ReferenceError: X is not defined" em produção?**
R: Variável não declarada em escopo. Adicionar runtime test
para componentes críticos.

**P: "X is not defined" no build (só prod)?**
R: Tree shaking + globals. Provavelmente import faltando.
Validar com `node scripts/validate-lucide-imports.mjs`.

**P: PWA não atualiza?**
R: SW cacheado. Limpar cache: DevTools → Application →
Storage → Clear site data. Ou aguardar 24h (browser auto).

---

## §2. Erros Comuns — Anti-Padrões

### §2.1. ❌ ERRADO vs ✅ CERTO

#### ❌ Refactor massivo sem aprovação

```bash
# ❌ ERRADO
git checkout -b refactor-everything
# Reescreve 50 arquivos
git push
```

```bash
# ✅ CERTO
# 1. Perguntar antes
# 2. Dividir em PRs pequenos
# 3. Cada PR com 1 foco
```

#### ❌ Mudar schema sem migração

```js
// ❌ ERRADO
// Adicionar campo required em collection existente
// Users antigos não têm o campo → quebra
allow create: if request.resource.data.new_field is string;
```

```js
// ✅ CERTO
// Campo optional + default + migration
allow create: if request.resource.data.new_field == null 
  || request.resource.data.new_field is string;

// Migration script
// node scripts/migrate-add-new-field.mjs
```

#### ❌ Remover camada de segurança sem repor

```js
// ❌ ERRADO
// Remover ensureCanMutatePet porque "rules já validam"
batch.update(doc(db, 'pets', petId), data);
```

```js
// ✅ CERTO
// Manter defense-in-depth
await ensureCanMutatePet(petId, actor);
batch.update(doc(db, 'pets', petId), data);
```

#### ❌ Hard-coded secrets

```js
// ❌ ERRADO
const apiKey = 'AIzaSyD...';
```

```js
// ✅ CERTO
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
```

#### ❌ `// TODO` sem contexto

```js
// ❌ ERRADO
// TODO: fix this
```

```js
// ✅ CERTO
// TODO(Mavis, 2026-07-24): migrate to React Query
// Tracking: TASK-XXX
// Context: User complained about N+1 in feed
```

#### ❌ Branch acumulada por > 7 dias

```bash
# ❌ ERRADO
# Branch feature/TASK-XXX aberta há 3 semanas
```

```bash
# ✅ CERTO
# PR aberto em 24-48h
# Se demorar, rebase com main + testar
```

#### ❌ Merge sem CI passing

```bash
# ❌ ERRADO
# gh pr merge --admin (force)
```

```bash
# ✅ CERTO
# Esperar CI verde
# Verificar checks passando
# Depois merge
```

#### ❌ Push direto em main (sem PR)

```bash
# ❌ ERRADO
git checkout main
git commit -m "fix"
git push origin main
```

```bash
# ✅ CERTO
git checkout -b fix/TASK-XXX
git commit -m "fix: ..."
git push origin fix/TASK-XXX
gh pr create
```

#### ❌ Console.log em produção

```js
// ❌ ERRADO
console.log('DEBUG: pet created', pet);
```

```js
// ✅ CERTO
import { logger } from '@/core/observability/logger';
logger.debug('pet_created', { petId: pet.id });
```

#### ❌ Emoji em código/UI

```jsx
// ❌ ERRADO
<h1>Bem-vindo! 🐶</h1>
```

```jsx
// ✅ CERTO
<h1>Bem-vindo!</h1>
<Dog className="w-6 h-6 inline" />
```

#### ❌ `var`, `==`, `any`

```js
// ❌ ERRADO
var x = 1;
if (x == null) { }
function process(data: any) { }
```

```js
// ✅ CERTO
const x = 1;
if (x === null) { }
function process(data: Pet) { }
```

#### ❌ `window.location.reload()` durante interação

```js
// ❌ ERRADO
setTimeout(() => window.location.reload(), 50);
```

```js
// ✅ CERTO
const lastActivity = Number(sessionStorage.getItem('pwa-stale-last-activity') || '0');
if (Date.now() - lastActivity < 5000) {
  setTimeout(() => { /* defer */ }, 5000);
  return;
}
setTimeout(() => window.location.reload(), 50);
```

#### ❌ Misturar `import` e `require` em tests

```js
// ❌ ERRADO
import { describe } from 'vitest';
const { myFunction } = require('./myService');
```

```js
// ✅ CERTO
import { describe } from 'vitest';
import { myFunction } from './myService';
```

#### ❌ Esquecer de atualizar docs

```bash
# ❌ ERRADO
# Mudou rota, schema, decisão → não atualizou docs
```

```bash
# ✅ CERTO
# Mudou rota → atualiza 04-PAGES-ROUTES.md
# Mudou schema → atualiza 02-DATA-MODEL.md
# Decisão importante → cria D-* em 13-DECISIONS.md
```

#### ❌ Esquecer de rodar `sync.cjs --fix` após merge

```bash
# ❌ ERRADO
# PR merged, mas SCRUM não foi sync
```

```bash
# ✅ CERTO
# Após merge
node .harness/sync.cjs --fix
git add .harness/ public/
git commit -m "chore(scrum): sync after PR #XXX"
git push
```

#### ❌ Esquecer de bump SW ao mudar UI

```bash
# ❌ ERRADO
# Mudou pagination-controls.jsx
# Não bumpou SW → user vê bundle antigo
```

```bash
# ✅ CERTO
# Mudou UI → bump vN → vN+1
# 1. vite.config.js
# 2. registerPwa.js
# 3. cleanupStaleCaches.js (adicionar vN na STALE)
# 4. tests
# 5. build + deploy
```

#### ❌ Esquecer de validar imports lucide

```bash
# ❌ ERRADO
# Adicionou <MessageSquare /> no JSX
# Não adicionou no import → "is not defined" em prod
```

```bash
# ✅ CERTO
# 1. Adicionar <MessageSquare /> no JSX
# 2. Adicionar MessageSquare no import
# 3. Rodar node scripts/validate-lucide-imports.mjs
# 4. Commit + push
```

#### ❌ Esquecer de criar runtime test para componente crítico

```bash
# ❌ ERRADO
# Criou PetCard novo
# Sem runtime test → bugs passam (canEdit undefined, etc)
```

```bash
# ✅ CERTO
# Para componentes críticos: SEMPRE runtime test
# *.runtime.test.jsx com dados mockados
```

### §2.2. Resumo Visual de Anti-Padrões

| ❌ ERRADO | ✅ CERTO |
|----------|---------|
| Refactor massivo | PRs pequenos focados |
| Sem migration | Migration + version bump |
| Sem defense-in-depth | UI + Hook + Service + Rules |
| Hard-coded secrets | env vars |
| TODO sem contexto | TODO com autor/data/task |
| Branch +7 dias | PR em 24-48h |
| Force merge | CI verde + checks |
| Push direto main | PR + review |
| console.log | logger |
| Emoji | lucide-react |
| var/==/any | const/===/typed |
| reload imediato | defer ou banner |
| ESM + CJS mixed | ESM puro |
| Docs desatualizados | Sempre atualizar |
| sync.cjs skipped | SEMPRE rodar |
| SW não bumped | vN → vN+1 |
| lucide não validado | validate-lucide-imports |
| Sem runtime test | runtime test para críticos |

---

## §3. Lições Aprendidas (Post-mortem)

### §3.1. sw-v72.5 (MessageSquare undefined)

**Lição**: ícone no JSX sem import = quebra em prod.
**Prevenção**: `validate-lucide-imports.mjs` em CI.

### §3.2. sw-v73.1/73.2 (PWA stale unregister)

**Lição**: bundle deployed OK mas user via bundle stale.
**Prevenção**: auto-unregister SEMPRE (não só com flag).

### §3.3. sw-v73.3 (canEdit ReferenceError)

**Lição**: var renomeada em escopo de componente passou em static.
**Prevenção**: runtime tests para componentes críticos.

### §3.4. sw-v73.3 (reload interrompendo user)

**Lição**: window.location.reload() durante interação = UX destrutivo.
**Prevenção**: track activity + defer ou banner explícito.

### §3.5. Test fixes (2026-07-23)

**Lição**: testes misturando ESM/CJS quebram suite.
**Prevenção**: ESM puro em todos os tests.

**Lição**: testes com collection errada após denormalização.
**Prevenção**: validar testes ao adicionar coleção denormalizada.

**Lição**: testes com prop renomeada quebram.
**Prevenção**: atualizar tests ao renomear prop.

### §3.6. sw-v75..v91 (VolunteerSignup — 17 deploys, 9 bugs)

**Lição 1 — Toast API drift (D-TOAST-SONNER-API)**: ao migrar de shadcn
para sonner, é fácil esquecer de atualizar os calls. Static analysis
não pega. **Prevenção**: lint rule para detectar `toast({` em CI.
Backlog: 123 outras ocorrências em outros arquivos.

**Lição 2 — setDoc merge não é update puro (D-FIRESTORE-CREATE-VALIDATION)**:
`setDoc({merge: true})` no primeiro write é `create`. Rules de create
aplicam. **Prevenção**: SEMPRE incluir TODOS os campos obrigatórios
do create rule.

**Lição 3 — Firestore rejeita undefined (D-FIRESTORE-NO-UNDEFINED)**:
enviar `undefined` em setDoc quebra com erro genérico.
**Prevenção**: omitir via conditional spread `...(value ? { field: value } : {})`.

**Lição 4 — zod .optional() não aceita null (D-ZOD-NO-NULL-OPTIONAL)**:
`z.string().optional()` aceita `string|undefined` mas NÃO `null`.
**Prevenção**: OMITIR campo do objeto (conditional spread) ao invés de
enviar `null`.

**Lição 5 — State local vs Firestore (D-VOLUNTEER-SIGNATURE-SOURCE)**:
useEffect auto-avança step pode deixar state local vazio. **Prevenção**:
Firestore é a fonte canônica para campos críticos em fluxos
multi-step.

**Lição 6 — Idempotência em mutations de create (D-IDEMPOTENT-JOIN)**:
UI desabilitada, click repetido, network retry — mutation pode ser
chamada 2x. **Prevenção**: SEMPRE tratar "doc já existe" como sucesso
idempotente, não erro.

**Lição 7 — React Query queryKey com objeto (D-REACT-QUERY-KEY-PRIMITIVES)**:
React Query compara queryKey por REFERÊNCIA. Objeto criado a cada
render = refetch = re-render = **LOOP INFINITO (React #306)**.
**Prevenção**: SEMPRE extrair primitivos e usar `?? null` para nullables.

**Lição 8 — Esbuild tree-shaking é agressivo (D-MODULE-LEVEL-CONSTANTS-NO-TREE-SHAKE)**:
`false && condition` é removido pelo esbuild. **Prevenção**:
constantes de debug DEVEM ser módulo-level (`const SHOW_X = false`).

**Lição 9 — Stack trace é rei**: React #306 só foi identificado como
queryKey object em **sw-v87**, depois de análise exaustiva da stack
trace. **Sempre ler a stack completa, não só o erro genérico.**

**Lição 10 — Workflow para bugs críticos persistentes**: quando bug
persiste por 3+ deploys sem solução:
1. Logs estruturados no service (`[TEMP-DIAG-...]`)
2. Simplificar a rule gradualmente
3. try/catch defensivo em getDoc/setDoc
4. Idempotência em mutations de create
5. Analisar stack trace completa
6. Desabilitar componente (constante de módulo)
7. Se persiste: bug é em OUTRO lugar

---

## §3B. Anti-Padrões de VolunteerSignup (Novos 2026-07-31)

#### ❌ `toast({title, description, variant})` (shadcn API)

```jsx
// ❌ Errado (shadcn API, quebra com React #31)
toast({ title: 'Erro', description: 'msg', variant: 'destructive' });

// ✅ Correto (sonner API)
toast.error('Erro', { description: 'msg' });
```

#### ❌ setDoc com merge + campos faltando (create)

```js
// ❌ Errado (signature_text faltando no primeiro write = create)
await setDoc(ref, {
  terms_accepted_at: now,
  terms_version: v,
  document_hash,
}, { merge: true });

// ✅ Correto
await setDoc(ref, {
  terms_accepted_at: now,
  terms_version: v,
  document_hash,
  signature_text: parsed.signature_text,
  signature_hash_input: `${s}|${v}|${now}`,
}, { merge: true });
```

#### ❌ `setDoc` com `undefined` ou `null`

```js
// ❌ Errado (Firestore rejeita)
await setDoc(ref, { radius_km: undefined, notes: null });

// ✅ Correto (omitir campos vazios)
await setDoc(ref, {
  ...(radiusKm !== '' ? { radius_km: Number(radiusKm) } : {}),
  ...(notes.trim() ? { notes: notes.trim() } : {}),
});
```

#### ❌ React Query com objeto no queryKey (LOOP INFINITO)

```js
// ❌ Errado (LOOP INFINITO = React #306)
const { data } = useQuery({
  queryKey: ['volunteers', clubId, options],  // options é objeto
  queryFn: () => listVolunteers(clubId, options),
});

// ✅ Correto (primitivos no queryKey)
const { status, maxResults } = options;
const { data } = useQuery({
  queryKey: ['volunteers', clubId, status ?? null, maxResults ?? 200],
  queryFn: () => listVolunteers(clubId, options),
});
```

#### ❌ Mutation de create SEM idempotência

```js
// ❌ Errado (race condition causa "já está na rostagem")
if (existing) {
  throw new Error('Voluntário já está na rostagem deste abrigo.');
}

// ✅ Correto (idempotente)
if (existing) {
  return { id: existing.id, ...existing.data(), _alreadyExisted: true };
}
```

#### ❌ getDoc SEM try/catch em multi-tenant

```js
// ❌ Errado (403 em race condition vira throw genérico)
const existing = await getDoc(ref);
if (existing.exists()) {
  throw new Error('Já existe');
}

// ✅ Correto (defesa em 2 camadas)
let existing = null;
try {
  const existingSnap = await getDoc(ref);
  existing = existingSnap.exists() ? existingSnap : null;
} catch (readErr) {
  if (readErr?.code === 'permission-denied') {
    existing = null;  // assume doc não existe
  } else {
    throw readErr;
  }
}
```

#### ❌ `false &&` para desabilitar (tree-shaking)

```jsx
// ❌ Errado (esbuild remove via tree-shaking)
{false && activeGroupKey === 'people' && ...}

// ✅ Correto (constante módulo-level preservada)
const SHOW_VOLUNTEERS_TAB = false;
{SHOW_VOLUNTEERS_TAB && activeGroupKey === 'people' && ...}
```

---

## §4. Onde Pedir Ajuda

1. **Antes de pedir**:
   - `15-RECENT-FIXES.md` (fix recente?)
   - `14-TROUBLESHOOTING.md` (problema comum?)
   - `13-DECISIONS.md` (decisão similar?)
   - `git log --oneline -20` (mudanças recentes?)

2. **Onde pedir**:
   - GitHub issues
   - Canal de comunicação (definir)
   - Email: fsalamoni (human maintainer)

3. **Como pedir** (template em `16-AGENT-ONBOARDING.md` §6.3)

---

**Próxima leitura**: `13-DECISIONS.md` (decisões importantes)

### Q: Meu toast() está dando erro React #31, o que fazer?

**R**: Você provavelmente está usando API shadcn/ui ao invés de sonner:

```js
// ERRADO (shadcn API, NUNCA use)
toast({ title: 'msg', description: 'desc', variant: 'destructive' });

// CORRETO (sonner API)
toast.error('msg');
toast.error('msg', { description: 'desc' });
toast.success('msg', { description: 'desc' });
```

O `useToast()` retorna `sonnerToast` direto. Veja `D-TOAST-SONNER-API` em
`13-DECISIONS.md` e `28-VOLUNTEER-SIGNUP-BUGFIX.md`.

### Q: setDoc({merge: true}) está dando Permission Denied mesmo eu sendo o owner, o que está errado?

**R**: `setDoc({merge: true})` no primeiro write é `create` no Firestore,
não `update`. As rules de `create` aplicam. Você precisa incluir TODOS os
campos obrigatórios da rule de create, não só os de update.

Exemplo real: `volunteer_profile/main` exige `signature_text` no create.
Mesmo em setDoc com merge, é create no primeiro write. Daí o erro
"Missing or insufficient permissions".

Solução: incluir `signature_text` (e qualquer outro campo exigido pela
rule de create) no `setDoc`. Veja `D-VOLUNTEER-SIGNATURE` em
`13-DECISIONS.md` e `28-VOLUNTEER-SIGNUP-BUGFIX.md`.

### Q: Estou usando React Query com `queryKey: [..., options]` mas está dando React #306. O que fazer?

**R**: **NÃO é isso!** O React Query 5 faz **hash determinístico** do
queryKey via `hashKey`. Objetos com mesmo conteúdo (mesmo recriados)
têm o mesmo hash. Portanto, `queryKey: [..., options]` **NÃO causa loop**.

A causa raiz do React #306 (sw-v92, 2026-07-31) é: **componentes
carregados via `React.lazy()` que têm apenas named export, sem
`export default`**. Ao resolver, `module.default` é `undefined` →
React #306 "Element type is invalid... Lazy element type must resolve
to a class or function".

**Diagnóstico**:
```bash
# Procurar todos os componentes usados em lazy()
grep -rn "lazy(() => import" src/ --include="*.jsx"

# Verificar se cada um tem export default
for f in $(grep -rl "lazy(() => import" src/ --include="*.jsx"); do
  echo "=== $f ==="
  grep "^export" "$f"
done
```

**Fix (D-LAZY-DEFAULT-EXPORT)**: adicionar `export default` ao
componente, mantendo o named export:

```jsx
// ❌ Errado (NAMED export only — QUEBRA com React.lazy)
export function MyComponent() { return <div>...</div>; }

// ✅ Correto
export function MyComponent() { return <div>...</div>; }
export default MyComponent;  // para React.lazy()
```

Ver `14-TROUBLESHOOTING.md` §12 para mais detalhes.

### Q: Permission denied em uma collection que eu tenho acesso, mas a rule parece correta. O que está errado?

**R**: 5 causas comuns (sw-v95, 2026-07-31):

1. **Função NUNCA definida** na rule. Compilador trata como `false`:
   ```js
   // ❌ Errado (shelterCanAccess não existe)
   allow read: if isAuth() && shelterCanAccess(clubId);

   // ✅ Correto (definida no escopo do match)
   match /clubs/{clubId} {
     function shelterCanAccess(clubId) { return ...; }
     match /kanban_cards/{cardId} {
       allow read: if isAuth() && shelterCanAccess(clubId);
     }
   }
   ```

2. **Subcoleção órfã** (no top-level em vez de aninhada):
   ```js
   // ❌ Errado (petId fora de escopo)
   match /health_records/{recordId} {
     allow read: if isAuth() && isOwnerOfPet(petId);
   }

   // ✅ Correto
   match /pets/{petId} {
     match /health_records/{recordId} {
       allow read: if isAuth() && isOwnerOfPet(petId);
     }
   }
   ```

3. **`auth.uid` em vez de `request.auth.uid`** (variável inexistente).

4. **CollectionGroup sem regra `{path=**}`** (regras aninhadas NÃO cobrem).

5. **CollectionGroup composta sem índice `COLLECTION_GROUP`** em
   `firestore.indexes.json`.

Ver `14-TROUBLESHOOTING.md` §13 e `D-FIRESTORE-RULES-DEFINITION` em
`13-DECISIONS.md` §12.

### Q: React warning "Rendered fewer hooks than expected" — como corrigir?

**R**: Você provavelmente está chamando um hook DEPOIS de um early
return. Hooks DEVEM ser chamados no TOPO do componente, ANTES de
qualquer `if (...) return ...`.

```jsx
// ❌ Errado (hook depois de early return — viola Rule of Hooks)
function PetDetail() {
  if (isLoading) return <Loading />;
  const classes = useArenaPageClasses();  // ← violação
  if (!pet) return <NotFound />;
  return <div className={classes}>...</div>;
}

// ✅ Correto
function PetDetail() {
  const classes = useArenaPageClasses();  // ← hook primeiro
  if (isLoading) return <Loading />;
  if (!pet) return <NotFound />;
  return <div className={classes}>...</div>;
}
```

**MAS**: ESLint `react-hooks/rules-of-hooks` **NÃO detecta** quando
o hook é chamado depois de early return em mesmo escopo. **Code
review manual necessário**. Ver `D-HOOKS-ORDER-PRESERVE` em
`13-DECISIONS.md` §13.

### Q: Cloud Function quebra em runtime com "Cannot find module 'X'" mesmo eu tendo `require('X')`?

**R**: Você provavelmente está em `functions/` e a dependência
`X` está em `package.json` do app principal, mas não em
`functions/package.json`. Cloud Functions tem dependências isoladas.

**Fix (D-FUNCTIONS-DEPS-CHECK)**:
```bash
cd functions/
# Adicionar a dependência
npm install <X> --save

# Verificar
npm ls | grep <X>
```

Aplicação em sw-v94: `pdfkit` faltando em `functions/package.json`
foi adicionado. Ver `D-FUNCTIONS-DEPS-CHECK` em
`13-DECISIONS.md` §13.

### Q: Usuário não-admin tenta criar organização e recebe "permission-denied", mas platform_admin consegue. O que está errado?

**R**: O `createClub` provavelmente grava o doc do clube E o
membership admin do criador no MESMO `writeBatch`. A regra de
create de `club_members` está usando `isClubOwnerUid` (get do
clube), mas em um batch o clube **ainda não foi commitado** → negado.

**Fix (D-FIRESTORE-BATCH-AFTER)**: usar `getAfter` / `existsAfter`:

```js
// ❌ Errado (em batch, get() vê o doc ANTES do commit)
function isClubOwnerUid(clubId, uid) {
  return exists(/databases/$(database)/documents/clubs/$(clubId))
    && get(/databases/$(database)/documents/clubs/$(clubId)).data.created_by == uid;
}

// ✅ Correto
function isClubOwnerUidAfter(clubId, uid) {
  return existsAfter(/databases/$(database)/documents/clubs/$(clubId))
    && getAfter(/databases/$(database)/documents/clubs/$(clubId)).data.created_by == uid;
}
```

**Aplicação em PR #207**:
- `createClub` (criação de organização/abrigo)
- `joinClubByCode` (entrar por convite/código)

**Sem impacto de segurança**: o criador só vira admin do clube
que ele mesmo cria.

Ver `D-FIRESTORE-BATCH-AFTER` em `13-DECISIONS.md` §15 e
`14-TROUBLESHOOTING.md` §15.1.

### Q: pet_seq duplica para usuários não-admin ao cadastrar pets. Por quê?

**R**: O `getNextPetSeq` usa `runTransaction` em
`pet_seq_counter/global`, mas a regra restringia a `platform_admin`.
A transação de outros usuários **falhava silenciosamente**, caindo
no fallback por timestamp, que **quebra a unicidade**.

**Fix (D-FIRESTORE-COUNTER-OPEN-AUTH)**: liberar `pet_seq_counter`
para qualquer auth:

```js
match /pet_seq_counter/{counterId} {
  allow read, write: if isAuth();
}
```

**Doc só guarda value** (sem PII ou dados sensíveis), então é
seguro abrir.

Ver `D-FIRESTORE-COUNTER-OPEN-AUTH` em `13-DECISIONS.md` §15.

### Q: Membro comum não consegue curtir/comentar em post do mural. O que está errado?

**R**: A transação que cria o doc de like/comment E incrementa
`likes_count` / `comments_count` no post-pai via `updateDoc` é
barrada pela regra de update do post-pai (que só permite
autor/admin/permission).

**Fix (D-FIRESTORE-COUNTER-OPEN-TO-MEMBERS)**: adicionar ramo
que libera atualizar **SOMENTE contadores** para membros:

```js
function isOnlyCountersUpdate(allowedFields) {
  return request.resource.data.diff(resource.data).affectedKeys()
    .hasOnly(allowedFields);
}

allow update: if isAuth() && (
  isAuthorOrAdmin() ||
  (isClubMember(clubId) && isOnlyCountersUpdate(['likes_count', 'comments_count', 'updated_at']))
);
```

**Aplicação em PR #208**:
- `club_posts` (mural da ONG)
- `community_posts` (mural da comunidade)
- `club_forum_threads` (fórum da ONG)

Ver `D-FIRESTORE-COUNTER-OPEN-TO-MEMBERS` em `13-DECISIONS.md` §15
e `14-TROUBLESHOOTING.md` §16.1.

### Q: Como criar uma nova sub-aba operacional do abrigo (ex.: nova coleção em pets/{petId})?

**R**: Use o **modelo declarativo** (D-PET-OPS-DECLARATIVE-CONFIGS):

1. **Service**: criar CRUD em `petMedicalService.js` (ou similar)
   ```js
   export const listNewCollection = async (petId) => { ... };
   export const createNewCollection = async (petId, data, actor) => { ... };
   // ... update, delete
   ```

2. **Config**: adicionar entrada em `PET_OPS_CONFIGS` em
   `petOpsConfigs.jsx`:
   ```js
   new_collection: {
     key: 'new_collection',
     tabKey: 'ops_new_collection',
     title: 'Nova Coleção',
     icon: IconName,
     dateField: 'native_date_field',
     dateLabel: 'Data',
     emptyHint: 'Nenhuma nova coleção registrada.',
     listFn: listNewCollection,
     createFn: createNewCollection,
     updateFn: updateNewCollection,
     deleteFn: deleteNewCollection,
     fields: [
       { name: 'name', label: 'Nome', type: 'text', required: true },
       { name: 'native_date_field', label: 'Data', type: 'date', required: true },
     ],
     columns: [
       { key: 'name', label: 'Nome' },
     ],
   },
   ```

3. **Ativar flag**: `SHELTER_PET_OPS_TABLES_V1 = true` em
   `core/featureFlags.js`.

**Vantagem**: zero código duplicado. Container `PetOpsTab` e form
genérico `PetOpsForm` consomem o config automaticamente.

Ver `D-PET-OPS-DECLARATIVE-CONFIGS` em `13-DECISIONS.md` §14 e
`REGENCY_PET_OPS_V3.md` §14.

