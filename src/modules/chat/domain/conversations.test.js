import { describe, it, expect } from 'vitest';
import {
  toMember,
  dedupeMembers,
  directConversationId,
  conversationTypeFor,
  conversationTitle,
  directCounterpart,
  lastMessagePreview,
  isUnread,
  mergeConversations,
  messageSummary,
  participantNames,
  withDayMarks,
} from './conversations.js';
import { CONVERSATION_TYPE } from './constants.js';

describe('chat/conversations domain', () => {
  describe('toMember', () => {
    it('normalizes a user-like object', () => {
      expect(toMember({ uid: 'a', platform_name: 'Ana', photoURL: 'p' })).toEqual({
        uid: 'a',
        name: 'Ana',
        photo_url: 'p',
      });
    });
    it('accepts id/user_id as uid', () => {
      expect(toMember({ id: 'x', name: 'X' }).uid).toBe('x');
      expect(toMember({ user_id: 'y', name: 'Y' }).uid).toBe('y');
    });
    it('returns null without an id', () => {
      expect(toMember({ name: 'No id' })).toBeNull();
      expect(toMember(null)).toBeNull();
    });
    it('falls back to a default name', () => {
      expect(toMember({ uid: 'a' }).name).toBe('Usuário');
    });
  });

  describe('dedupeMembers', () => {
    it('removes duplicates and invalid entries', () => {
      const result = dedupeMembers([
        { uid: 'a', name: 'A' },
        { uid: 'a', name: 'A dup' },
        { name: 'invalid' },
        { uid: 'b', name: 'B' },
      ]);
      expect(result.map((m) => m.uid)).toEqual(['a', 'b']);
    });
  });

  describe('directConversationId', () => {
    it('is deterministic regardless of argument order', () => {
      expect(directConversationId('u1', 'u2')).toBe(directConversationId('u2', 'u1'));
    });
    it('produces the expected format', () => {
      expect(directConversationId('b', 'a')).toBe('dm_a__b');
    });
    it('returns null with a missing id', () => {
      expect(directConversationId('a', '')).toBeNull();
      expect(directConversationId('', 'b')).toBeNull();
    });
  });

  describe('conversationTypeFor', () => {
    it('is direct for two members', () => {
      expect(conversationTypeFor(['a', 'b'])).toBe(CONVERSATION_TYPE.DIRECT);
    });
    it('is group for three or more', () => {
      expect(conversationTypeFor(['a', 'b', 'c'])).toBe(CONVERSATION_TYPE.GROUP);
    });
  });

  describe('conversationTitle', () => {
    it('uses the other member name for direct chats', () => {
      const conv = {
        type: CONVERSATION_TYPE.DIRECT,
        members: [
          { uid: 'me', name: 'Eu' },
          { uid: 'other', name: 'Bruno Costa' },
        ],
      };
      expect(conversationTitle(conv, 'me')).toBe('Bruno Costa');
    });
    it('prefers a saved group title', () => {
      const conv = {
        type: CONVERSATION_TYPE.GROUP,
        title: 'Treino de quinta',
        members: [{ uid: 'me', name: 'Eu' }, { uid: 'a', name: 'A' }, { uid: 'b', name: 'B' }],
      };
      expect(conversationTitle(conv, 'me')).toBe('Treino de quinta');
    });
    it('builds a group title from first names when none is saved', () => {
      const conv = {
        type: CONVERSATION_TYPE.GROUP,
        members: [
          { uid: 'me', name: 'Eu' },
          { uid: 'a', name: 'Ana Lima' },
          { uid: 'b', name: 'Bruno Costa' },
        ],
      };
      expect(conversationTitle(conv, 'me')).toBe('Ana, Bruno');
    });
    it('summarizes large groups with a +N suffix', () => {
      const conv = {
        type: CONVERSATION_TYPE.GROUP,
        members: [
          { uid: 'me', name: 'Eu' },
          { uid: 'a', name: 'Ana' },
          { uid: 'b', name: 'Bruno' },
          { uid: 'c', name: 'Carla' },
          { uid: 'd', name: 'Diego' },
        ],
      };
      expect(conversationTitle(conv, 'me')).toBe('Ana, Bruno, Carla +1');
    });
  });

  describe('directCounterpart', () => {
    it('returns the other member of a direct chat', () => {
      const conv = {
        type: CONVERSATION_TYPE.DIRECT,
        members: [{ uid: 'me', name: 'Eu' }, { uid: 'other', name: 'Outro' }],
      };
      expect(directCounterpart(conv, 'me').uid).toBe('other');
    });
    it('returns null for groups', () => {
      const conv = { type: CONVERSATION_TYPE.GROUP, members: [] };
      expect(directCounterpart(conv, 'me')).toBeNull();
    });
  });

  describe('lastMessagePreview', () => {
    it('mostra o texto, o anexo ou que ainda não há mensagem', () => {
      expect(lastMessagePreview({ last_message: { text: 'Oi' } }, 'eu')).toBe('Oi');
      expect(lastMessagePreview({ last_message: { has_attachments: true } }, 'eu')).toBe('Anexo');
      expect(lastMessagePreview({}, 'eu')).toBe('Nenhuma mensagem ainda');
    });
    it('diz quem escreveu quando fui eu ou quando é grupo', () => {
      const last_message = { text: 'Oi', sender_id: 'ana', sender_name: 'Ana Lima' };
      expect(lastMessagePreview({ last_message }, 'ana')).toBe('Você: Oi');
      expect(lastMessagePreview({ type: CONVERSATION_TYPE.GROUP, last_message }, 'eu')).toBe('Ana: Oi');
    });
  });

  it('participantNames inclui quem está vendo', () => {
    const members = [{ uid: 'eu', name: 'Eu' }, { uid: 'ana', name: 'Ana Lima' }];
    expect(participantNames({ members }, 'eu')).toBe('Ana e você');
    expect(participantNames({ members: [members[0]] }, 'eu')).toBe('Só você');
  });

  it('messageSummary resume texto e anexo, e some quando não sobra mensagem', () => {
    expect(messageSummary({ text: ' Oi ', sender_id: 'ana', sender_name: 'Ana', created_at_ms: 7 }))
      .toEqual({ text: 'Oi', sender_id: 'ana', sender_name: 'Ana', at_ms: 7, has_attachments: false });
    expect(messageSummary({ text: '', attachments: [{}] }).text).toBe('Anexo');
    expect(messageSummary(undefined)).toBeNull();
  });

  describe('isUnread', () => {
    const last_message = { sender_id: 'ana', at_ms: 10 };
    it('só quando outra pessoa escreveu depois da última leitura', () => {
      expect(isUnread({ last_message, read_at_ms: { ana: 10 } }, 'eu')).toBe(true);
      expect(isUnread({ last_message, read_at_ms: { ana: 10, eu: 9 } }, 'eu')).toBe(true);
      expect(isUnread({ last_message, read_at_ms: { ana: 10, eu: 12 } }, 'eu')).toBe(false);
      expect(isUnread({ last_message, read_at_ms: {} }, 'ana')).toBe(false);
    });
    it('conversa antiga, sem registro de leitura, conta como lida', () => {
      expect(isUnread({ last_message }, 'eu')).toBe(false);
      expect(isUnread(undefined, 'eu')).toBe(false);
    });
  });

  it('mergeConversations junta os abrigos com quem já houve mensagem, da mais nova para a mais antiga', () => {
    const list = mergeConversations(
      [{ id: 'a', last_message_at_ms: 1 }, { id: 'b', last_message_at_ms: 9 }],
      [
        { id: 's1_eu', club_id: 's1', club_name: 'Patinhas', last_message: 'Oi', last_message_sender_id: 'dona', last_message_at_ms: 5, read_at_ms: { eu: 2 } },
        { id: 's2_eu', club_id: 's2', last_message: '', last_message_at_ms: 99 },
      ],
    );
    expect(list.map((c) => c.id)).toEqual(['b', 's1_eu', 'a']);
    expect(conversationTitle(list[1], 'eu')).toBe('Patinhas');
    expect(isUnread(list[1], 'eu')).toBe(true);
  });

  it('withDayMarks marca a troca de dia e a primeira mensagem seguida de cada pessoa', () => {
    const today = Date.now();
    const rows = withDayMarks([
      { id: 1, sender_id: 'ana', created_at_ms: new Date(2020, 2, 5).getTime() },
      { id: 2, sender_id: 'ana', created_at_ms: today },
      { id: 3, sender_id: 'ana', created_at_ms: today },
      { id: 4, sender_id: 'eu', created_at_ms: today },
    ]);
    expect(rows.map((r) => r.day)).toEqual(['5 de março de 2020', 'Hoje', null, null]);
    expect(rows.map((r) => r.isFirst)).toEqual([true, true, false, true]);
  });
});
