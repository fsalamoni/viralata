# Viralata: guia rápido para sessões do Claude

PWA brasileira de adoção responsável de pets, gestão de abrigos e comunidade. React 18 + Vite + Firebase. Produção: https://viralata.web.app. Responder e escrever interface em pt-BR.

## Ler antes de mudar código
- Sempre: `AGENTS.md` (Regras A e B) e `docs/AI_GUIDE/11-CORE-DIRECTIVES.md`. O índice por tipo de tarefa está em `docs/AI_GUIDE/00-START-HERE.md` §1; ler só o que a tarefa pede.
- O que está em aberto: `docs/AI_GUIDE/29-PROJETO-CONTINUIDADE-2026-Q4.md` e `npm run scrum:list -- ready`.
- Se documento e código divergirem, vale o código. Rotas: `src/App.jsx`. Flags: `src/core/featureFlags.js`. Permissões e coleções: `firestore.rules`.

## Produção e banco de dados
- **Merge ou push em `main` publica em produção na hora** (hosting, rules, índices, CORS, functions). Só com autorização do Flavio. O preview de PR usa o banco de produção.
- Firebase `viralata-4cf0b`, Firestore **nomeado `viralata`** (não `(default)`). No cliente, usar `db` de `@/core/config/firebase`; em functions e scripts, `getFirestore('viralata')`. Sem o id, a chamada vai para o banco errado sem avisar.
- Nunca usar `firebase deploy --force`: existem índices em produção que não estão em `firestore.indexes.json`.
- Não escrever, migrar nem apagar dados de produção sem autorização. Mudanças de esquema são aditivas.
- `clubs` / `club_*` são ONGs e abrigos (nome herdado). Não renomear coleções.
- Os outros projetos Firebase do dono são de outras plataformas. Não tocar neles.

## Padrões
- Módulos em `src/modules/<nome>/{domain,services,hooks,components,pages}`; compartilhado em `src/core`. Páginas não acessam o Firestore direto: domain, service, hook, página.
- Funcionalidade nova nasce atrás de flag desligada. Mudar o padrão de uma flag exige `migrateLegacyFlags` + bump de `FLAGS_MIGRATION_VERSION`.
- Permissão validada em quatro camadas: interface, hook, service e `firestore.rules`.
- Tokens do design system (terracota, creme, oliva), sem cores literais do Tailwind; ícones lucide; sem emoji na interface.
- Mudou interface: subir a versão do service worker (`docs/AI_GUIDE/06-PWA-CACHE.md`).

## Verificar
```bash
npx vitest run <arquivo ou pasta>   # durante o trabalho
npm test && npm run lint && npm run typecheck && npm run build   # antes do PR
npm --prefix functions test         # 12 falhas já conhecidas em main (TASK-979)
```

## Nesta ferramenta
- O comando `mavis`, citado no `AGENTS.md`, não existe aqui: ignorar os avisos ao "root" e usar `npm run scrum:*` para o quadro.
- Não versionar `public/scrum.html` nem `.harness/painel-scrum.html` em PR: um robô os regrava todo dia em `main` e isso gera conflito.
- O repositório é público: nada de segredos ou dados pessoais em código, docs ou PR.
