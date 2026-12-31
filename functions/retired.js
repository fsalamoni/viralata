/**
 * Funções aposentadas que ainda existem em produção. O deploy automático para
 * quando uma função publicada some do código, então os nomes ficam aqui, sem
 * efeito, até serem apagados no Google Cloud (docs/AI_GUIDE/09-DEPLOY.md §7).
 */
'use strict';

const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onCall, HttpsError } = require('firebase-functions/v2/https');

const region = 'southamerica-east1';
const adoption = { document: 'clubs/{clubId}/adoption_workflow/{applicationId}', database: 'viralata', region };

// O app grava o aviso no sino e notificationDelivery.js leva ao celular.
exports.onAdoptionWorkflowCreated = onDocumentCreated(adoption, () => null);
exports.onAdoptionWorkflowStatusUpdated = onDocumentUpdated(adoption, () => null);

// O e-mail sai de notificationDelivery.js, nunca a pedido do navegador.
exports.sendEmailOnCall = onCall({ region }, () => {
  throw new HttpsError('unimplemented', 'Função desativada.');
});

// Nenhuma tela lia o total gravado: o app soma as participações.
exports.aggregateVolunteerHours = onSchedule(
  { schedule: '0 2 * * *', timeZone: 'UTC', region, maxInstances: 1 },
  () => null,
);

// O app já leva habilidades e horários aos abrigos ao salvar o perfil. O nome e
// o contato vivem em `users/{uid}`, não neste documento: copiar daqui os apagava.
exports.onVolunteerProfileUpdated = onDocumentUpdated(
  { document: 'users/{userId}/volunteer_profile/main', database: 'viralata', region },
  () => null,
);

// O quadro kanban saiu do app: as tarefas (`tasks`) avisam por conta própria.
exports.onKanbanTaskCreated = onDocumentCreated(
  { document: 'clubs/{clubId}/kanban_tasks/{taskId}', database: 'viralata', region },
  () => null,
);

// Nenhuma tela lia o espelho público dos lares temporários.
exports.onFosterWriteMirror = onDocumentWritten(
  { document: 'clubs/{clubId}/fosters/{fosterId}', database: 'viralata', region },
  () => null,
);
