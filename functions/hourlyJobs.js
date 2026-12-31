/**
 * Tarefas de hora em hora. `sendShiftReminders` é o único agendamento em uso:
 * três são gratuitos por conta de cobrança, então tarefa nova entra aqui e
 * escolhe a hora em que age. O nome é o que está publicado em produção.
 */
'use strict';

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { logger } = require('firebase-functions');
const { getFirestore } = require('firebase-admin/firestore');
const { runPostAdoptionReminders } = require('./postAdoptionReminders');
const { runDailyReminders } = require('./dailyReminders');
const { runAccountLeftovers } = require('./accountLeftovers');

exports.sendShiftReminders = onSchedule(
  { schedule: 'every 60 minutes', timeZone: 'UTC', region: 'southamerica-east1', maxInstances: 2 },
  async () => {
    const db = getFirestore('viralata');
    for (const job of [runPostAdoptionReminders, runDailyReminders, runAccountLeftovers]) {
      try {
        await job({ db, logger });
      } catch (err) {
        logger.error(`sendShiftReminders: ${job.name}`, { err: String(err) });
      }
    }
  },
);
