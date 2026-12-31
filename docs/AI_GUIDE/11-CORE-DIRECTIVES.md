# 11-CORE-DIRECTIVES.md — Regras Invioláveis, Princípios, Engineering HOT

> **⚠️ LEITURA OBRIGATÓRIA antes de QUALQUER mudança no código**
> Atualizado em 2026-08-03 (sw-v75..v97: VolunteerSignup + React #306 + Firestore Rules)

---

## §1. Princípios Fundamentais

### §1.1. NÃO PREJUDICAR NADA

> "Não quero que você estrague nada. Tudo está funcionando, vamos
> manter assim. Funcionalidade, banco, nada."

**Implicações**:
- Antes de qualquer mudança, ler código existente e entender contexto
- Mudanças incrementais, NUNCA refactor massivo sem aprovação
- Testes ANTES de mudar (TDD quando possível)
- Backup mental: "como reverter se quebrar?"
- Defense-in-depth: nunca remover uma camada de segurança sem adicionar
  outra equivalente

### §1.2. CALMA, CAUTELA, ATENÇÃO

> "Faça com calma e atenção, não estrague nada!"

**Implicações**:
- Pensar antes de digitar
- Validar antes de commitar
- Verificar depois de deploy
- Documentar enquanto faz (não "depois")

### §1.3. RESOLVER DE FORMA DEFINITIVA

> "Resolva de uma vez, de modo definitivo e completo."

**Implicações**:
- Não fazer "fix temporário" sem documentar
- Não introduzir TODO sem plano claro
- Não usar "gambiarra" — usar a solução certa
- Se for spec grande, dividir em tasks mas fazer completo

### §1.4. UX/UI É PRIORIDADE

> "UX/UI é prioridade."

**Implicações**:
- User experience vem antes de código bonito
- Testar em mobile, em conexões lentas
- Acessibilidade WCAG 2.1 AA
- Skeletons, loading states, error states
- Mensagens de erro claras e úteis
- Não usar emoji em UI (D-USER-EMOJIS)

### §1.5. PREVENÇÃO > CORREÇÃO

> "Prevenir e prever falhas antes de entregar."

**Implicações**:
- Runtime tests > static analysis (pega mais bugs)
- Validators e schemas (Zod) em toda input
- Defense-in-depth: UI + Hook + Service + Rules
- Empty states, error states, loading states

### §1.6. MERGE + DEPLOY AUTOMÁTICO

> "MERGES + DEPLOYS AUTOMÁTICOS: quando terminar conjunto de tarefas,
> fazer merge (squash) + deploy."

**Implicações**:
- Push em main = deploy
- Não acumular branches
- Não fazer "merge depois"
- Verificar CI passing antes de declarar done

### §1.7. DOCUMENTAÇÃO SEMPRE ATUALIZADA

> Toda mudança → doc correspondente atualizado.

**Implicações**:
- Mudou rota? Atualizar `04-PAGES-ROUTES.md`
- Mudou schema? Atualizar `02-DATA-MODEL.md`
- Mudou arquitetura? Atualizar `01-ARCHITECTURE.md`
- Mudou decisão? Adicionar D-* em `13-DECISIONS.md`
- Bug fix? Adicionar em `15-RECENT-FIXES.md`

---

## §2. Regras de Código

### §2.1. SEM EMOJI

> **D-USER-EMOJIS**: usuário não quer nenhum emoji no código OU na UI.

```jsx
// ❌ Errado
<h1>Bem-vindo! 🐶</h1>
<button>Adotar ❤️</button>

// ✅ Correto
<h1>Bem-vindo!</h1>
<button>Adotar</button>
<Dog className="w-4 h-4 inline" />  // ícone lucide-react
```

### §2.2. SEM `console.log` em produção

```js
// ❌ Errado
console.log('DEBUG: pet created', pet);

// ✅ Correto
import { logger } from '@/core/observability/logger';
logger.debug('pet_created', { petId: pet.id });
```

### §2.3. SEM `var`, USAR `const`/`let`

```js
// ❌ Errado
var x = 1;

// ✅ Correto
const x = 1;
let y = 2;
```

### §2.4. SEM `==`, USAR `===`

```js
// ❌ Errado
if (x == null) { }

// ✅ Correto
if (x === null) { }
```

### §2.5. SEM `any` (TypeScript)

```ts
// ❌ Errado
function process(data: any) { }

// ✅ Correto
function process(data: Pet) { }
```

### §2.6. SEM `// TODO` sem contexto

```js
// ❌ Errado
// TODO: fix this

// ✅ Correto (com issue link, autor, data)
// TODO(Mavis, 2026-07-24): Refatorar para usar React Query
// Tracking: TASK-XXX
```

### §2.7. SEM `window.location.reload()` se user pode estar interagindo

> **D-PWA-STALE-UNREGISTER-DEFER (sw-v73.3)**: NUNCA fazer
> `window.location.reload()` se o user pode estar digitando/rolando/clicando.
> Track activity via `pwa-stale-last-activity` (sessionStorage).
> Se interagiu < 5s, defer 5s.

```js
// ❌ Errado
setTimeout(() => window.location.reload(), 50);

// ✅ Correto
const lastActivity = Number(sessionStorage.getItem('pwa-stale-last-activity') || '0');
const isInteracting = (Date.now() - lastActivity) < 5000;
if (isInteracting) {
  setTimeout(() => {
    if (document.visibilityState === 'visible') {
      window.location.reload();
    }
  }, 5000);
  return;
}
setTimeout(() => { window.location.reload(); }, 50);
```

---

## §3. Regras de Feature Flag

### §3.1. TUDO ATRÁS DE FLAG

> **D-FEATURE-FLAGS-OBRIGATORIAS**: Toda feature nova DEVE estar atrás
> de feature flag, ativada no admin.

```jsx
// ✅ Padrão
import { useFeatureFlag } from '@/core/hooks/useFeatureFlag';

export default function MyPage() {
  const { enabled: useV3 } = useFeatureFlag('my-feature-v3');
  return useV3 ? <MyPageV3 /> : <MyPageV1 />;
}
```

### §3.2. MIGRAÇÃO EM `migrateLegacyFlags`

> **D-FEATURE-FLAG-MIGRATION**: Ao mudar flag OFF→ON, SEMPRE adicionar
> migração em `migrateLegacyFlags` + bump `FLAGS_MIGRATION_VERSION`.

```js
// src/core/config/featureFlags.js
export function migrateLegacyFlags(flags) {
  if (flags.version < 73) {
    // sw-v73: pet_log public read for owner
    flags['pet-log-public-read'] = flags['pet-log-public-read'] ?? false;
    flags.version = 73;
  }
  return flags;
}
```

### §3.3. SE A FLAG MUDA SEM MIGRAÇÃO, É FACHADA

> Mudar o DEFAULT no código sem migração no Firestore = fachada. Users
> existentes não recebem a feature.

---

## §4. Regras de PWA / Service Worker

> Ver `06-PWA-CACHE.md` para detalhes.

### §4.1. SEMPRE VALIDAR IMPORTS LUCIDE

> **D-PET-OPS-LUCIDE-IMPORT (sw-v72.5)**: SEMPRE validar que TODOS os
> ícones do lucide usados em JSX estão no import. Build NÃO pega isso
> (tree shaking + globals).

```bash
node scripts/validate-lucide-imports.mjs
```

### §4.2. SEMPRE BUMP SW AO MUDAR UI

> **D-PWA-BUMP-ALWAYS-UI**: SEMPRE bumpar SW ao mudar UI. Bundle pode
> estar stale no user.

```js
// vite.config.js: vN → vN+1
filename: 'sw-vN.js'  →  filename: 'sw-vN+1.js'

// src/core/pwa/registerPwa.js
const swUrl = 'sw-vN+1.js';

// src/core/pwa/cleanupStaleCaches.js: adicionar vN na STALE_SW_NAMES
```

### §4.3. UNREGISTER RODAR SEMPRE

> **D-PWA-UNREGISTER-ALWAYS (sw-v73.2)**: `unregisterStaleAndMaybeReload`
> roda SEMPRE, não só quando `PWA_ENABLED=true`.

### §4.4. DEFER RELOAD SE USER INTERAGINDO

> **D-PWA-STALE-UNREGISTER-DEFER (sw-v73.3)**: NUNCA
> `window.location.reload()` se user pode estar interagindo. Track
> activity via `pwa-stale-last-activity` (sessionStorage). Se interagiu
> < 5s, defer 5s.

### §4.5. SEMPRE RUNTIME TEST PARA COMPONENTES CRÍTICOS

> **D-PET-DETAIL-RUNTIME-TEST (sw-v73.3)**: SEMPRE criar
> `*.runtime.test.jsx` para componentes críticos. Static analysis +
> imports tests não substituem. Bug `canEdit` só foi pego com runtime
> test.

---

## §5. Regras de Firestore

### §5.1. pet_seq É IMUTÁVEL

> **D-PET-SEQ-IMMUTABLE (sw-v72.4)**: `pet_seq` é o ID PERMANENTE de
> um pet. NUNCA pode ser alterado. Gerado atomicamente por Cloud Function
> usando `pet_seq_counter`. Client NUNCA escreve.

```js
// firestore.rules
allow update: if canManagePet(petId) &&
  request.resource.data.pet_seq == resource.data.pet_seq;  // ★ IMUTÁVEL
```

### §5.2. pet_audit_log É APPEND-ONLY

> **D-PET-LOG-IMMUTABLE (sw-v72.4)**: `pet_audit_log` é append-only.
> Update bloqueado. Delete só por platform_admin.

```js
// firestore.rules
allow update: if false;  // ★ IMUTÁVEL
```

### §5.3. SEMPRE LOG EM CRUD DE PET

> **D-PET-LOG-PER-CHANGE (sw-v72.4)**: cada CRUD de pet DEVE chamar
> `appendPetLog()` com actor, action, target, details.

```js
// src/modules/pets/services/petService.js
import { appendPetLog } from './petLogService';

export async function updatePet(petId, data, actor) {
  // ... update
  await appendPetLog(petId, {
    action: 'pet_updated',
    actor,
    target: { collection: 'pets', doc_id: petId },
    details: { fields_changed: Object.keys(data) },
  });
}
```

### §5.4. DEFENSE-IN-DEPTH: UI + HOOK + SERVICE + RULES

> Toda escrita segue o padrão:
> 1. **UI**: esconde botão se user não tem permissão
> 2. **Hook**: valida permissão antes de chamar service
> 3. **Service**: re-valida com helper (ensureCanMutatePet, etc)
> 4. **Firestore Rules**: bloqueio final

### §5.5. ensureCanMutatePet ANTES DE batch.update

> **D-ENSURE-CAN-MUTATE-PET**: toda escrita em pet DEVE chamar
> `ensureCanMutatePet(petId, actor)` ANTES do `batch.update()`.

```js
import { ensureCanMutatePet } from './petPermissions';

export async function updatePet(petId, data, actor) {
  await ensureCanMutatePet(petId, actor);  // ★ throw se sem permissão
  const batch = writeBatch(db);
  batch.update(doc(db, 'pets', petId), data);
  await batch.commit();
}
```

### §5.6. NOTAS: AUTOR PODE DELETAR

> **D-PET-NOTES-AUTHOR-DELETE (sw-v72.4)**: `pet_notes` — read/create
> canManage, update=false, delete autor ou platform_admin.

```js
// firestore.rules
allow delete: if (isAuth() && resource.data.author.uid == request.auth.uid) || isPlatformAdmin();
```

---

## §6. Regras de UI

### §6.1. TopBar + BottomTabBar OBRIGATÓRIOS

> Páginas públicas DEVEM usar `withLayout(name, Component)` para ter
> TopBar + BottomTabBar + Footer. Admin pages podem omitir.

### §6.2. SEM PONTOS DE ADMIN EM PÁGINA PÚBLICA

> **D-PET-PUBLIC-V2-SEM-ADMIN (sw-v72)**: Páginas PÚBLICAS (PetDetailView)
> NÃO devem ter botões de admin/gestão. ZERO. Apenas "Quero adotar",
> "Compartilhar", "Reportar".

```jsx
// ❌ Errado (página pública com botão admin)
<button>Editar pet</button>
<button>Painel</button>

// ✅ Correto
<button>Quero adotar</button>
<button>Compartilhar</button>
<button>Reportar</button>
```

### §6.3. HERO PADRÃO PARA PET

> **D-PET-PUBLIC-V2-HERO (sw-v72)**: Hero `from-rose-500 via-orange-500
> to-amber-500` é o padrão para páginas de pet público.

### §6.4. LABEL FALLBACK OBRIGATÓRIO

> **D-LABEL-FALLBACK (sw-v72.2)**: `LABEL[campo] || campo` é padrão
> obrigatório. Não pode quebrar se label não existir.

```jsx
const SIZE_LABELS = { small: 'Pequeno', medium: 'Médio', large: 'Grande' };
const sizeLabel = SIZE_LABELS[pet.size] || pet.size;  // ★ FALLBACK
```

### §6.5. PAINEL ÚNICO, NO TOPO

> **D-CLUB-DETAIL-PANEL-UNICO (sw-v72.3)**: APENAS 1 botão Painel, no topo
> da página. NÃO múltiplos botões espalhados.

### §6.6. LINK PLURAL

> **D-LINK-PLURAL-ORGS (sw-v72.3)**: SEMPRE `/organizacoes/` (plural) para
> diretório de ONGs. `/clubes/` é legacy e redireciona.

### §6.7. LINK MUTÁVEL COM RUNTIME TEST

> **D-PET-PUBLIC-V2-RUNTIME-SAFETY (sw-v72.2)**: testes DEVEM cobrir pet
> com TODOS os campos (mesmo campos nullable) para garantir que não
> quebra com dados reais.

---

## §7. Regras de Hash Router

### §7.1. TABS VIA HASH URL

> **D-HASH-ROUTER-PET-TABS (sw-v72.4)**: tabs de PetDetailView são
> navegáveis por hash URL (`#log`, `#notes`, `#timeline`). User pode
> compartilhar link direto para a tab.

```jsx
const [tab, setTab] = useSearchParams();
const activeTab = tab.get('tab') || 'overview';

<Tabs value={activeTab} onValueChange={(v) => setTab({ tab: v })}>
  <TabsList>
    <TabsTrigger value="overview">Visão geral</TabsTrigger>
    <TabsTrigger value="log">Log</TabsTrigger>
    <TabsTrigger value="notes">Anotações</TabsTrigger>
  </TabsList>
</Tabs>
```

---

## §8. Regras de Testes

### §8.1. SEMPRE CRIAR RUNTIME TEST PARA COMPONENTES CRÍTICOS

> **D-PET-DETAIL-RUNTIME-TEST (sw-v73.3)**: Variáveis undefined em
> escopo (como `canEdit` → `canEditHistory`) só são pegas com render
> real. Static analysis + imports tests não substituem.

### §8.2. NUNCA MISTURAR `import` E `require` NO MESMO `.test.jsx`

> **D-TEST-MIXED-ESM-CJS (sw-v73.3)**: nunca misturar `import` e
> `require` no mesmo `.test.jsx`. Usar ESM puro.

```js
// ❌ Errado
import { describe, it, expect } from 'vitest';
const { myFunction } = require('./myService');  // ★ QUEBRA SUITE

// ✅ Correto
import { describe, it, expect } from 'vitest';
import { myFunction } from './myService';
```

### §8.3. SEMPRE `.default` EM DYNAMIC IMPORT

> **D-TEST-NAMED-VS-DEFAULT-EXPORT (sw-v73.3)**: testes com dynamic
> import devem usar `.default` se o componente só tem `export default`.

```js
// ❌ Errado
const Component = await import('./MyComponent');

// ✅ Correto
const Component = (await import('./MyComponent')).default;
```

### §8.4. SEMPRE ATUALIZAR TESTS AO ADICIONAR COLEÇÃO DENORMALIZADA

> **D-TEST-COLLECTION-EXPECTATION (sw-v73.3)**: ao adicionar coleção
> denormalizada (TASK-312), atualizar testes que esperam collection
> original.

```js
// ❌ Errado
expect(mockCollection).toHaveBeenCalledWith(mockDb, 'clubs', 'c1', 'fosters');

// ✅ Correto
expect(mockCollection).toHaveBeenCalledWith(mockDb, 'clubs', 'c1', 'search_fosters');
```

### §8.5. SEMPRE ATUALIZAR TESTS AO RENOMEAR PROP

> **D-TEST-COMPONENT-API-CHANGED (sw-v73.3)**: ao renomear prop no
> componente, atualizar testes imediatamente.

```jsx
// ❌ Errado (após renomeação message → title/description)
<ErrorState message="Erro" />

// ✅ Correto
<ErrorState title="Erro" description="Tente novamente" />
```

---

## §9. Engineering HOT (Checklist Pré-Commit)

Antes de fazer commit, SEMPRE verificar:

```bash
# 1. Lint passa
npm run lint

# 2. Tests passam
npx vitest run

# 3. Build passa
npx vite build

# 4. Imports lucide OK
node scripts/validate-lucide-imports.mjs

# 5. Bundle grep (se renomeou variável)
grep OLD_NAME src/
grep NEW_NAME src/

# 6. Runtime test (se criou/modificou componente crítico)
# Verificar que *.runtime.test.jsx existe
```

---

## §10. Regras de Hotfixes PWA

### §10.1. SEMPRE SEGUIR O WORKFLOW

> **D-FUTURE-PWA-DEPLOY-CHECKLIST (sw-v72.5)**: ao deployar PWA com
> SW novo:
> 1. SEMPRE bump SW (vN → vN+1)
> 2. SEMPRE adicionar lógica de auto-unregister (se vN-1 é stale)
> 3. SEMPRE fazer reload DEFERIDO (não imediato)
> 4. SEMPRE ter banner "Nova versão disponível" como fallback
> 5. NUNCA fazer reload durante interação do user

### §10.2. SEMPRE VALIDAR BUNDLE DEPLOYED

> Após deploy, SEMPRE validar bundle:
> 1. `curl -m 10 -s https://viralata.web.app/sw-vN.js` (deve existir)
> 2. `curl -m 10 -s https://viralata.web.app/ | grep index` (bundle correto)
> 3. `curl -m 10 -s ... | grep <feature>` (feature presente)

### §10.3. SEMPRE VERIFICAR SW CACHEADO

> **D-FUTURE-PWA-SW-CACHE (sw-v73.1)**: bug "já foi deployado mas não
> funciona" → verificar bundle deployed (curl+grep) E SW cacheado do
> browser (DevTools).

---

## §11. Anti-Padrões (NUNCA FAZER)

### §11.1. ❌ Refactor massivo sem aprovação
### §11.2. ❌ Mudar schema sem migração
### §11.3. ❌ Remover camada de segurança sem repor
### §11.4. ❌ Hard-coded secrets/URLs
### §11.5. ❌ `// TODO` sem contexto
### §11.6. ❌ Branch acumulada por > 7 dias
### §11.7. ❌ Merge sem CI passing
### §11.8. ❌ Push direto em main (sem PR)
### §11.9. ❌ Console.log em produção
### §11.10. ❌ Emoji em código/UI
### §11.11. ❌ `var`, `==`, `any`
### §11.12. ❌ `window.location.reload()` durante interação
### §11.13. ❌ Misturar `import` e `require` em tests
### §11.14. ❌ Esquecer de atualizar docs
### §11.15. ❌ Esquecer de rodar `sync.cjs --fix` após merge

---

## §12. Quando Em Dúvida

1. **Verificar `15-RECENT-FIXES.md`** — bug similar já aconteceu?
2. **Verificar `13-DECISIONS.md`** — decisão similar já foi tomada?
3. **Verificar `14-TROUBLESHOOTING.md`** — problema comum já documentado?
4. **Verificar `00-START-HERE.md` §1** — qual doc ler para esta task?
5. **Em último caso, perguntar ao usuário** — explicitamente, sem ficar
   em loop

---

## §13. Regras de Firestore (VolunteerSignup) — D-FIRESTORE-*

### §13.1. SEMPRE incluir campos obrigatórios do create rule

> **D-FIRESTORE-CREATE-VALIDATION (sw-v75)**: `setDoc({merge: true})` em
> doc que pode não existir é tratado como `create` no Firestore. Rules
> de `create` aplicam, não só `update`. SEMPRE incluir TODOS os campos
> requeridos pela rule de `create` (não só os de `update`).

```js
// ❌ Errado (signature_text faltando no primeiro write = create)
await setDoc(ref, {
  terms_accepted_at: now,
  terms_version: v,
  document_hash,
  updated_at: serverTimestamp(),
}, { merge: true });

// ✅ Correto
await setDoc(ref, {
  terms_accepted_at: now,
  terms_version: v,
  document_hash,
  signature_text: parsed.signature_text,  // ★ obrigatório pela rule create
  signature_hash_input: `${s}|${v}|${now}`,
  updated_at: serverTimestamp(),
}, { merge: true });
```

### §13.2. NUNCA enviar `undefined` em setDoc

> **D-FIRESTORE-NO-UNDEFINED (sw-v80)**: Firestore rejeita `undefined`
> com erro "setDoc called with invalid data. Unsupported field value:
> undefined". Usar `null` ou omitir via conditional spread.

```js
// ❌ Errado
await setDoc(ref, { radius_km: undefined, notes: undefined });

// ✅ Correto (omitir)
await setDoc(ref, {
  ...(radiusKm !== '' ? { radius_km: Number(radiusKm) } : {}),
  ...(notes.trim() ? { notes: notes.trim() } : {}),
});
```

### §13.3. zod `.optional()` aceita undefined mas NÃO null

> **D-ZOD-NO-NULL-OPTIONAL (sw-v80)**: `z.string().optional()` aceita
> `string|undefined` mas NÃO `null`. Enviar `null` em campo optional
> falha validation. Usar conditional spread para OMITIR o campo.

```js
// ❌ Errado
await setDoc(ref, { notes: null });  // zod rejeita

// ✅ Correto
await setDoc(ref, {
  ...(notes.trim() ? { notes: notes.trim() } : {}),
});
```

### §13.4. SEMPRE try/catch defensivo em getDoc de multi-tenant

> **D-DEBUG-FIRESTORE-RULES-LEVEL-2 (sw-v84)**: getDoc pode falhar com
> 403 se rule de READ exigir isPlatformAdmin (com `get()` interno
> falhando em race condition). Tratar permission-denied no read como
> "doc não existe" (defense in depth + idempotência).

```js
let existing = null;
try {
  const existingSnap = await getDoc(ref);
  existing = existingSnap.exists() ? existingSnap : null;
} catch (readErr) {
  if (readErr?.code === 'permission-denied') {
    console.warn('getDoc failed, assuming doc does not exist');
    existing = null;
  } else {
    throw readErr;
  }
}
```

---

## §14. Regras de Idempotência (D-IDEMPOTENT-*)

### §14.1. MUTATIONS DE CREATE DEVEM SER IDEMPOTENTES

> **D-IDEMPOTENT-JOIN (sw-v85)**: UI desabilitada, click repetido,
> network retry — mutation pode ser chamada 2x. SEMPRE tratar
> "doc já existe" como SUCESSO idempotente, não erro.

```js
// ❌ Errado (throw quando doc já existe)
if (existing) {
  throw new Error('Voluntário já está na rostagem deste abrigo.');
}

// ✅ Correto (idempotente)
if (existing) {
  return { id: existing.id, ...existing.data(), _alreadyExisted: true };
}
```

**UI trata `_alreadyExisted`**:
```js
if (joinResult?._alreadyExisted) {
  toast.success('Você já está na rostagem deste abrigo!', { ... });
} else {
  toast.success('Inscrição confirmada!', { ... });
}
```

**Aplicação**: TODA mutation de create de subcoleções que pode ser
re-tentada pelo user.

---

## §15. Regras de React Query (D-REACT-QUERY-*)

### §15.1. NUNCA usar objeto no queryKey

> **D-REACT-QUERY-KEY-PRIMITIVES (sw-v87)**: React Query compara
> queryKey por **REFERÊNCIA** de objeto. Objeto criado a cada render
> (mesmo com conteúdo igual) faz queryKey mudar de ref → refetch →
> re-render → **LOOP INFINITO (React #306)**.

```js
// ❌ Errado (LOOP INFINITO)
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

**Aplicado em 10 hooks** (sw-v87):
- useShelterVolunteers, useUserVolunteerRosters
- useVolunteerAssignments, useParticipations
- useApplications, useExhibitions, useFosters
- useMedicalRecords, useMedications, usePetPhotos

**Verificação preventiva**:
```bash
grep -rn "queryKey:.*\boptions\b" src/ --include="*.jsx" --include="*.js"
# Se aparecer: REFATORAR para primitivos
```

---

## §16. Regras de Toast (D-TOAST-*)

### §16.1. SEMPRE usar sonner API (NUNCA shadcn)

> **D-TOAST-SONNER-API (sw-v75)**: O `useToast()` retorna
> `sonnerToast` direto. A API shadcn (`{title, description, variant}`)
> é INCOMPATÍVEL com sonner. Usar API errada causa **React error #31**
> "object with keys {title, description, variant}".

```jsx
// ❌ Errado (shadcn API)
toast({ title: 'Erro', description: 'msg', variant: 'destructive' });
toast({ title: '✓ Sucesso.' });

// ✅ Correto (sonner API)
toast.error('Erro', { description: 'msg' });
toast.success('Sucesso');
```

**Helpers disponíveis**:
- `toast.success(msg)` / `toast.error(msg)` / `toast.warning(msg)` / `toast.info(msg)`
- OU `toast(msg, { description: '...' })` para opções customizadas

**Detecção automática**:
```bash
grep -rn "toast({" src/ --include="*.jsx" --include="*.js" | grep -v "use-toast" | grep -v ".test."
```

**Backlog conhecido**: 123 outras ocorrências de `toast({title,description,variant})` em outros arquivos (chat, communities, organizations, shelter components). Refatorar em lote quando possível.

---

## §17. Regras de Build (D-MODULE-LEVEL-*)

### §17.1. Constantes de debug DEVEM ser módulo-level

> **D-MODULE-LEVEL-CONSTANTS-NO-TREE-SHAKE (sw-v91)**: esbuild remove
> expressões dead-code como `false && condition`. Constantes de debug
> DEVEM ser no escopo do módulo, não inline.

```js
// ❌ Errado (esbuild remove via tree-shaking)
{false && activeGroupKey === 'people' && ...}

// ✅ Correto (preservado no bundle minified como 'const tr=!1')
const SHOW_VOLUNTEERS_TAB = false;
{SHOW_VOLUNTEERS_TAB && activeGroupKey === 'people' && ...}
```

---

## §18. Regras de Componentes Lazy (D-LAZY-DEFAULT-EXPORT, sw-v92, 2026-07-31)

**REGRA INViolável**: Componentes carregados via `React.lazy()`
DEVEM ter `export default`. Para manter compatibilidade com testes,
manter AMBOS:
- `export function Name()` — para imports nomeados
- `export default Name` — para `React.lazy()`

```js
// ❌ Errado (NAMED export only — QUEBRA com React.lazy)
export function MyContracts() {
  return <div>...</div>;
}

// ✅ Correto (BOTH named AND default)
export function MyContracts() {
  return <div>...</div>;
}

// Default export para React.lazy() (mantém named export acima para imports diretos/testes).
export default MyContracts;
```

**Por quê**: `React.lazy(() => import('./MyContracts'))` resolve
para `module.default`. Se o módulo só tem named export,
`module.default` é `undefined` → React #306 "Element type is
invalid... Lazy element type must resolve to a class or function".

**Causa raiz do React #306 (sw-v92)**: 13 componentes do painel
admin tinham apenas named export → React #306 ao acessar 9 abas
+ 4 rotas. **Build OK, mas runtime crashava** ao lazy resolver.

**Prevenção**:
1. **Lint rule** custom: detectar `lazy(() => import(...))` que
   aponta para arquivo sem `export default`.
2. **E2E test** que valida cada rota lazy carrega sem erros.

**Aplicação preventiva**: ao criar novo componente lazy, SEMPRE
começar com o template acima (BOTH exports).

---

## §19. Regras de Firestore Rules (D-FIRESTORE-RULES-DEFINITION, sw-v95)

**REGRA INViolável**: Toda função referenciada em uma rule DEVE
estar **definida** no escopo do `match` que a usa. Caso contrário,
o compilador trata como `false` e a regra sempre nega.

**REGRA INViolável**: Subcoleções DEVEM ser aninhadas sob o path
correto. Variáveis de escopo (`{petId}`, `{clubId}`,
`{communityId}`) só estão disponíveis dentro do `match` que as
declara.

**REGRA INViolável**: SEMPRE usar `request.auth.uid` (NUNCA
`auth.uid`).

**REGRA INViolável**: CollectionGroup queries precisam de regra
própria `{path=**}` (regras aninhadas por path NÃO cobrem).

**REGRA INViolável**: CollectionGroup queries COMPOSTAS precisam
de índice `COLLECTION_GROUP` explícito em
`firestore.indexes.json`.

```js
// ❌ Errado (função nunca definida)
match /clubs/{clubId}/kanban_cards/{cardId} {
  allow read: if isAuth() && shelterCanAccess(clubId);  // ← função não existe
}

// ❌ Errado (subcoleção órfã — petId fora de escopo)
match /health_records/{recordId} {
  allow read: if isAuth() && isOwnerOfPet(petId);  // ← petId não está em escopo
}

// ❌ Errado (auth.uid em vez de request.auth.uid)
match /contracts/{contractId} {
  allow create: if auth.uid != null;  // ← variável inexistente
}

// ❌ Errado (collectionGroup sem regra {path=**})
match /volunteers/{volunteerId} {  // ← não cobre collectionGroup
  allow read: if isAuth() && isOwner(resource.data.volunteer_uid);
}

// ✅ Correto (todos combinados)
match /clubs/{clubId} {
  // 1. Função definida no escopo correto
  function shelterCanAccess(clubId) {
    return isAuth() && exists(/databases/$(database)/documents/club_members/$(clubId + '_' + request.auth.uid));
  }
  match /kanban_cards/{cardId} {
    allow read: if isAuth() && shelterCanAccess(clubId);
  }
}

match /pets/{petId} {
  // 2. Subcoleção aninhada (petId em escopo)
  match /health_records/{recordId} {
    allow read: if isAuth() && isOwnerOfPet(petId);
  }
}

match /contracts/{contractId} {
  // 3. request.auth.uid correto
  allow create: if request.auth.uid != null;
}

match /{path=**}/volunteers/{volunteerId} {
  // 4. collectionGroup coberto
  allow read: if isAuth() && isOwner(resource.data.volunteer_uid);
}
```

**Prevenção**:
1. CI deve rodar `firebase firestore:rules:get --emulator` e
   falhar se houver warning "Invalid function/variable name".
2. CI deve verificar que cada `collectionGroup()` no código tem
   regra `{path=**}` correspondente.
3. CI deve verificar que cada `collectionGroup()` composta tem
   índice `COLLECTION_GROUP` em `firestore.indexes.json`.

**Aplicação retroativa em sw-v95..v97**: 10+ paths corrigidos,
4 índices adicionados.

---

## §20. Regras de Hooks Order (D-HOOKS-ORDER-PRESERVE, sw-v93)

**REGRA INViolável**: SEMPRE chamar hooks no TOPO do componente,
ANTES de qualquer early return. Caso contrário, o React perde o
tracking e emite warning "Rendered fewer hooks than expected".

```jsx
// ❌ Errado (hook depois de early return — viola Rule of Hooks)
function PetDetailV3() {
  if (isLoading) return <Loading />;  // ← early return ANTES do hook
  const classes = useArenaPageClasses();  // ← violação
  if (!pet) return <NotFound />;
  return <div className={classes}>...</div>;
}

// ✅ Correto (hooks ANTES de early return)
function PetDetailV3() {
  const classes = useArenaPageClasses();  // ← hook primeiro
  if (isLoading) return <Loading />;
  if (!pet) return <NotFound />;
  return <div className={classes}>...</div>;
}
```

**Causas comuns** (sw-v93):
- `useArenaPageClasses` (PetDetailV3) depois de `if (isLoading)`
- `useEffect` (LegalFooter) depois de `return null` (mode hidden)
- `useMemo` (CrossRosterSection) depois de `return null`

**Prevenção**:
1. ESLint plugin `eslint-plugin-react-hooks` (já configurado).
2. **MAS atenção**: ele NÃO detecta quando o hook é chamado
   DEPOIS de early return em mesmo escopo (não é regra condicional,
   é regra de ORDEM). **Code review manual necessário.**

---

## §21. Regras de Batch Operations (D-FIRESTORE-BATCH-AFTER, PR #207)

**REGRA INViolável**: Em `writeBatch` que cria doc E referencia
ele na mesma operação, a rule DEVE usar `getAfter` / `existsAfter`
para enxergar o estado pós-commit. Caso contrário, o doc ainda
não existe no momento da avaliação da rule → "permission denied".

```js
// ❌ Errado (em batch, get() vê o doc ANTES do commit)
function isClubOwnerUid(clubId, uid) {
  return exists(/databases/$(database)/documents/clubs/$(clubId))
    && get(/databases/$(database)/documents/clubs/$(clubId)).data.created_by == uid;
}

// ✅ Correto (em batch, getAfter() vê o doc APÓS o commit)
function isClubOwnerUidAfter(clubId, uid) {
  return existsAfter(/databases/$(database)/documents/clubs/$(clubId))
    && getAfter(/databases/$(database)/documents/clubs/$(clubId)).data.created_by == uid;
}
```

**Aplicação típica**:
- `createClub` (cria doc do clube + membership admin no mesmo batch)
- `joinClubByCode` (cria membership + incrementa `member_count` no mesmo batch)
- Qualquer batch que **cria** um doc e em paralelo **atualiza**
  outro que referencia o primeiro

**Sem impacto de segurança**: o doc é criado pelo próprio user
que está sendo avaliado, então ele se autoautoriza.

**Quando usar**:
- `exists()` / `get()`: para updates normais (doc já existe)
- `existsAfter()` / `getAfter()`: para batch/transaction que cria o doc
- `request.resource.data`: para validações de **campos do update**
  (sempre disponível, independente de batch)

---

## §22. Regras de Counter Patterns (D-FIRESTORE-COUNTER-OPEN-TO-MEMBERS, PR #208)

**REGRA INViolável**: Quando o **doc-pai tem um campo denormalizado**
(contador, last_activity, etc) que é atualizado por **outros
atores** ao criar subdocs, a rule de update do doc-pai DEVE ter
um ramo que libera atualizar **SOMENTE esses campos** para os
atores relevantes.

**Padrão recomendado** (reutilizável):
```js
allow update: if isAuth() && (
  // 1. Autor/admin com regras específicas
  isAuthorOrAdmin() ||
  // 2. Qualquer ator pode atualizar SOMENTE contadores
  isOnlyCountersUpdate(['counter1', 'counter2', 'updated_at'])
);

function isOnlyCountersUpdate(allowedFields) {
  return request.resource.data.diff(resource.data).affectedKeys()
    .hasOnly(allowedFields);
}
```

**Aplicação típica**:
- `club_posts.likes_count` / `comments_count`
- `community_posts.likes_count` / `comments_count`
- `club_forum_threads.comment_count` / `last_activity_ms` /
  `participant_ids`

**O doc de like/comentário continua gated à parte**; **contadores
são cosméticos** (a verdade é a subcoleção).

**Helper compartilhado**: `isOnlyCountersUpdate(allowedFields)` em
`firestore.rules`, reutilizado entre mural ONG, mural comunidade
e fórum.

**Padrão de campos atualizáveis por ator**:
- Autor: pode editar o post (até receber curtidas)
- Admin: pode editar tudo
- Membro: pode atualizar SOMENTE contadores

---

## §23. Regras de Pet Operations (D-PET-OPS-*, PR #204..#206)

**REGRA INViolável**: Todas as subcoleções operacionais do pet
seguem o **mesmo modelo de dados unificado**:
- Campo de data nativo (ex.: `visit_date`, `start_date`, `care_date`)
- `scheduled_for` (opcional, ISO date) — agendamento para o futuro
- `completed_at` (opcional, ISO) — marca agendamento como realizado

**Status derivado em runtime** (D-PET-OPS-STATUS-DERIVED):
```js
recordStatus(record, dateField) // retorna 'done' | 'scheduled' | 'overdue'
```

**Data efetiva** (D-PET-OPS-DATE-EFFECTIVE):
```js
const effectiveDate = record.scheduled_for ?? record[dateField];
```

**Regras de uso**:
- **Tabelas operacionais** (`SHELTER_PET_OPS_TABLES_V1`): mostram
  contadores, status, proximidade
- **Página do pet** (PetDetailV3): CRUD só para `canManage=true`;
  visitantes veem `PublicHealthRecord` (read-only, só `done`)
- **Toda tabela/seletor de pet**: mostra nome + ID imutável
  `#000001` / `pet_code` (D-PET-ID-DISPLAY)
- **Medicação** (D-PET-MEDICATION-VIA-MEDICAL-SERVICE): DEVE usar
  `petMedicalService` (NÃO service legado)

**Configuração declarativa** (D-PET-OPS-DECLARATIVE-CONFIGS):
- Sub-abas definidas em `PET_OPS_CONFIGS` em `petOpsConfigs.jsx`
- Adicionar nova sub-aba = adicionar entrada no config (zero
  código duplicado)

---

## §24. Sistema de Personas V4 (D-PERSONA-*)

### §24.1. Princípios V4 (D-PERSONA-MULTI, D-PERSONA-ONE-AT-A-TIME)

- **Multi-persona simultânea**: user pode ter 1+ personas
  habilitadas em `personas_enabled[]`, 1 ativa por vez em
  `active_persona`
- **Troca instantânea** (D-PERSONA-SWITCH-NO-CONFIRM): sem
  confirmação, UX imediata
- **0 expiração** (D-PERSONA-NO-EXPIRATION): personas NUNCA
  expiram, persistem enquanto o user quiser
- **Scoped personas** (D-PERSONA-MULTI-CLUB, D-PERSONA-MULTI-ROSTER-ISOLATED):
  formato `tipo:scopeId` (ex: `shelter_staff:club_abc`)

### §24.2. Schema de Personas no Firestore

**`users/{uid}`** (D-PERSONA-MULTI):
```js
{
  // V3 legacy (mantido para compat)
  profile_completed: bool,
  role: 'user' | 'platform_admin',
  // ... outros campos legacy

  // V4 PERSONAS
  active_persona: 'adopter' | 'donor' | 'shelter_staff:clubId' | ...,
  personas_enabled: ['adopter', 'donor', ...],  // max 16
}
```

**Validação no firestore.rules** (D-PERSONA-MULTI + hardening):
- `active_persona` é string formato `^[a-z_]+(:[A-Za-z0-9_-]+)?$`
- `personas_enabled` é list com max 16 items
- Cada item mesmo formato
- Role `platform_admin` SÓ pode ser setado pelo owner
  (D-PERSONA-ADMIN-OWNER-ONLY)

### §24.3. Onboarding por persona (D-PERSONA-ONBOARDING-ONCE)

Cada persona tem onboarding **1x por persona**:
- **Adotante**: questionário (moradia, rotina, filhos) — wrapper
  `AdopterOnboarding`
- **Doador**: 9 campos (Q24):
  `donor_motivation`, `has_donated_before`, `pets_count`,
  `experience_with_species[]`, `experience_years`,
  `donor_accepts_home_check`,
  `donor_accepts_post_adoption_followup`,
  `donor_preferred_contact_method`, `donor_bio`
- **Membro de Abrigo**: código OU criar (Q25)
- **Membro de Comunidade**: idem
- **Voluntário**: termo + skills
- **Platform Admin**: N/A (owner atribui role)

### §24.4. Migração automática (D-PERSONA-MIGRATION-AUTO, Q29)

`migrateLegacyUserToV4(uid, userProfile)` é chamado no primeiro
acesso V4:
- User com 1+ pets pessoais → adiciona `donor` à personas_enabled
- User com role `platform_admin` → adiciona `platform_admin`
- User com `volunteer_profile` → adiciona `volunteer`
- Define `active_persona` se ainda null

**Idempotente**: pode ser chamado várias vezes sem efeito colateral.

### §24.5. Rollout gradual (D-PERSONA-FLAG-GRADUAL, Q30)

V4 está **default OFF** — 8 feature flags:
- 1 master: `V4_PERSONA_ENABLED`
- 4 personas: `V4_PERSONA_DONOR`, `V4_PERSONA_SHELTER_STAFF`, etc (adotante e administração não têm flag)
- 3 features: `V4_PERSONA_SWITCHER`, `V4_PERSONA_SELECTION`,
  `V4_PERSONA_PET_TRANSFER`

**Rollout em 5 etapas**: 1% → 5% → 25% → 50% → 100%
(cada etapa: monitorar 1-2 dias).

### §24.6. Hooks V4 (D-HOOKS-ORDER-PRESERVE)

**OBRIGATÓRIO**: TODOS os hooks ANTES de early return.

```js
export function MyComponent() {
  // 1. Hooks primeiro
  const enabled = useFeatureFlag(FLAG);
  const { user } = useAuth();
  const { active } = useActivePersona();
  const ref = useRef(null);

  // 2. useEffect (se houver click-outside, etc)
  useEffect(() => { /* ... */ }, [open]);

  // 3. Early return SÓ DEPOIS de TODOS os hooks
  if (!enabled) return null;
  if (!user) return null;
  if (isLoading) return null;
  // ... resto
}
```

**Erros comuns encontrados**:
- `useEffect` DEPOIS de early return → "Rules of Hooks"
- `useRef` + `useEffect` com early return intermediário
- `useFeatureFlag` que não é declarado

### §24.7. Hardening PÓS-VARREDURA (11 bugs)

Lição aprendida: **SEMPRE** fazer varredura completa após merge de
feature grande. V4 encontrou 11 bugs que escaparam dos testes:

1. **Firestore rules SEM validação de V4** — user podia escrever
   qualquer string em `active_persona`. Fix: regex + size check.
2. **`enablePersona` sem validação** — qualquer string era
   persistida. Fix: validar tipo + scopeId.
3. **8 bugs de lint** — imports não usados, diretivas órfãs.
4. **1 bug de a11y** — botões sem `aria-pressed`/`aria-label`.

**Checklist pós-merge** (12 etapas):
1. Bundle deployed (curl+grep)
2. Tests (core + components + pages + modules)
3. Lint (todos arquivos novos)
4. Imports/exports (sem undefined)
5. Firestore rules (regras de novos campos)
6. Edge cases (null, undefined, empty)
7. Feature flags (default OFF?)
8. Hooks order (D-HOOKS-ORDER-PRESERVE)
9. a11y (aria-* em todos botões)
10. Legacy compat (não regrediu)
11. Regressões (curl nas rotas antigas)
12. Build (vite OK?)

---

**Próxima leitura**: `12-CODING-STANDARDS.md` (padrões de código detalhados), `13-DECISIONS.md §16` (D-PERSONA-* completo), `19-V4-PERSONAS-INDEX.md` (índice V4).
