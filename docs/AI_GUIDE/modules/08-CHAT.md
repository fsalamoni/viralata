# Module 08: Conversas

> Uma lista só com pessoas, grupos e abrigos. Na tela o nome é **Conversas**; a rota continua `/chat`.

## §1. Telas

| Onde | Componente | O que faz |
|---|---|---|
| `/chat` (`?c=ID`, `?abrigo=ID`, `?pet=ID`) e `/chat/:id` | `ChatPage` | Lista ao lado da conversa no computador; uma por vez no celular |
| Botão de conversa rápida | `ChatWindow`, `ShelterWindow` | A mesma conversa em janela |
| Painel do abrigo, `?tab=chat&conversa=ID` | `ClubChatAdminTab` | A equipe responde quem escreveu ao abrigo |

`ConversationView` desenha qualquer conversa (pessoa, grupo ou abrigo). `ConversationPane` dá a altura certa para o campo de escrever ficar sempre visível.

## §2. Dados

- `conversations/{id}` (`type`: `direct` ou `group`) com `messages/{id}`. `last_message` resume a conversa na lista.
- `club_chat_threads/{clubId}_{uid}` com `messages/{id}`: conversa com um abrigo. **Nasce com a primeira mensagem**, nunca ao abrir a tela.
- `read_at_ms.{uid}` nas duas: até quando a pessoa leu. É o que faz a marca de mensagem nova (`isUnread` em `domain/conversations.js`).

- `blocked_by` na conversa `direct`: quem bloqueou. Com alguém ali, ninguém escreve nem edita. Cada par tem uma só conversa direta, por isso fechar a conversa é bloquear a pessoa. Flag `CHAT_BLOCK_V1`, desligada; a regra vale sempre. Grupo e conversa com abrigo não têm bloqueio: do grupo a pessoa sai, e o abrigo encerra a conversa.

## §3. Regras que não podem mudar sem pensar

- A escuta é em tempo real (`useLive`, em `src/core/hooks`). Reler a conversa de tempos em tempos custa uma leitura por mensagem a cada vez.
- Cada pessoa só escreve, edita e apaga em nome próprio, e só tira a si mesma do grupo. A última a sair apaga o grupo.
- Na conversa com o abrigo, apagar limpa o texto e os anexos e deixa a marca de apagada.
- Abrir a conversa marca os avisos dela como lidos (`useReadNotices`).

Testes: `src/modules/chat/domain`, `tests/security/chat.emulator.mjs`, `tests/mobile/chat.spec.js`.

---

**Próximo módulo**: `modules/09-NOTIFICATIONS.md`
