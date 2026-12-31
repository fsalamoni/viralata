import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

// O deploy automático para quando uma função publicada some do código.
const PUBLISHED = [
  'aggregateVolunteerHours', 'clearMockData', 'eraseMyVolunteerData', 'getMockStatus', 'hardDeleteVolunteerDocument',
  'healthCheck', 'inferPetColumns', 'loadMockData', 'onAdoptionWorkflowCreated', 'onAdoptionWorkflowStatusUpdated',
  'onClubWrite', 'onCommunityEventCreated', 'onCommunityPostCommented', 'onCommunityPostCreated', 'onCommunityPostLiked',
  'onExhibitionWriteMirror', 'onFosterWrite', 'onFosterWriteMirror', 'onKanbanTaskCreated', 'onParticipationCreatedNotifyAdmin',
  'onParticipationUpdatedCheckInOut', 'onPetCreatedNotifyRadar', 'onPetWrite', 'onVolunteerCreatedNotifyAdmin',
  'onVolunteerUpdatedNotifyStatus', 'onVolunteerWrite', 'sendEmailOnCall', 'sendPushNotification', 'sendShiftReminders',
  'softDeleteVolunteer',
];

it('nenhuma função publicada em produção sumiu do código', () => {
  const exported = Object.keys(require('./index.js'));
  expect(PUBLISHED.filter((name) => !exported.includes(name))).toEqual([]);
});

describe('avisos de comunidade', () => {
  it('index.js recebe funções de verdade', () => {
    const notices = require('./communityNotifications.js');
    expect(Object.values(notices).map((f) => typeof f)).toEqual(Array(4).fill('function'));
  });
});
