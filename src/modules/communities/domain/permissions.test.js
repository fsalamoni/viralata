import { describe, expect, it } from 'vitest';
import { communityAccess, communityPeople } from './permissions.js';

const community = { id: 'c1', owner_id: 'dono' };
const member = (extra) => ({ community_id: 'c1', user_id: 'ana', role: 'member', ...extra });

describe('communityAccess', () => {
  it('dono pode tudo, mesmo sem documento de participante', () => {
    expect(communityAccess(community, null, 'dono')).toEqual({ isOwner: true, isAdmin: true, isMember: true, canPost: true, canEvents: true });
  });

  it('administrador pode tudo, menos o que é só do dono', () => {
    expect(communityAccess(community, member({ role: 'admin' }), 'ana')).toEqual({ isOwner: false, isAdmin: true, isMember: true, canPost: true, canEvents: true });
  });

  it('participante comum só recebe a tarefa que ganhou', () => {
    expect(communityAccess(community, member(), 'ana')).toMatchObject({ isMember: true, isAdmin: false, canPost: false, canEvents: false });
    expect(communityAccess(community, member({ permissions: { feed: true } }), 'ana')).toMatchObject({ isAdmin: false, canPost: true, canEvents: false });
    expect(communityAccess(community, member({ permissions: { events: true } }), 'ana')).toMatchObject({ canPost: false, canEvents: true });
  });

  it('visitante, conta deslogada e comunidade sem dono não ganham nada', () => {
    const nothing = { isOwner: false, isAdmin: false, isMember: false, canPost: false, canEvents: false };
    expect(communityAccess(community, null, 'bia')).toEqual(nothing);
    expect(communityAccess(community, null, undefined)).toEqual(nothing);
    expect(communityAccess({ id: 'c2' }, null, undefined)).toEqual(nothing);
    expect(communityAccess(null, null, null)).toEqual(nothing);
  });
});

describe('communityPeople', () => {
  it('separa quem cuida, com o dono na frente', () => {
    const { team, participants } = communityPeople(community, [
      member(), member({ user_id: 'bia', role: 'admin' }), member({ user_id: 'dono', role: 'admin' }),
    ]);
    expect(team.map((m) => m.user_id)).toEqual(['dono', 'bia']);
    expect(participants.map((m) => m.user_id)).toEqual(['ana']);
  });

  it('dono sem documento de participante aparece do mesmo jeito', () => {
    expect(communityPeople(community, [member()]).team).toEqual([{ user_id: 'dono', role: 'admin' }]);
  });
});
