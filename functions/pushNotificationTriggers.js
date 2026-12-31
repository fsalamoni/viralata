/** Leva cada aviso do sino ao celular e ao e-mail. Desligado sem as chaves do servidor (serverFlags.js). */
'use strict';

const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { logger } = require('firebase-functions');
const { getMessaging } = require('firebase-admin/messaging');
const { getFirestore } = require('firebase-admin/firestore');
const { deliverNotification } = require('./notificationDelivery');

exports.onNotificationCreated = onDocumentCreated(
  { document: 'notifications/{notificationId}', database: 'viralata', region: 'southamerica-east1' },
  async (event) => {
    try {
      await deliverNotification({
        db: getFirestore('viralata'),
        messaging: getMessaging,
        logger,
        id: event.params.notificationId,
        notification: event.data?.data(),
      });
    } catch (err) {
      logger.error('onNotificationCreated', { err: String(err) });
    }
  },
);
