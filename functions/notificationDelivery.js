/**
 * Leva os avisos do sino (`notifications`) para o celular e para o e-mail.
 *
 * Ponto único: quem quer avisar grava em `notifications`; aqui se decide se o
 * aviso também sai do app. Respeita as escolhas da pessoa em
 * `users/{uid}/prefs/notifications` (tela Preferências).
 *
 * Desligado enquanto `shelter_fcm_v1` (celular) e `email_v1` (e-mail) não
 * estiverem em `platform_config/feature_flags`. O e-mail exige também
 * RESEND_API_KEY e EMAIL_FROM no ambiente.
 */
'use strict';

const { FieldValue } = require('firebase-admin/firestore');
const { getServerFlags } = require('./serverFlags');
const { sendPushCore, SITE_URL } = require('./sendPushNotificationCore.cjs');

/** Escolha da tela Preferências que vale para cada tipo. Sem par: sempre avisa. */
const PREF_OF_TYPE = Object.freeze({
  adoption_interest: 'interest_received',
  adoption_match: 'interest_accepted',
  adoption_rejected: 'interest_rejected',
  adoption_completed: 'adoption_completed',
  chat_message: 'chat_message',
});

/**
 * Tipos que viram e-mail, com texto fixo: qualquer conta pode gravar um aviso
 * para outra, então o texto do aviso nunca vai no e-mail.
 */
const EMAIL_OF_TYPE = Object.freeze({
  adoption_interest: ['Novidade nos pedidos de adoção', 'Há uma novidade nos pedidos de adoção que você acompanha.'],
  adoption_match: ['Novidade no seu pedido de adoção', 'O abrigo atualizou o seu pedido de adoção.'],
  adoption_rejected: ['Resposta do seu pedido de adoção', 'O abrigo respondeu ao seu pedido de adoção.'],
  adoption_completed: ['Adoção concluída', 'A sua adoção foi concluída. O termo e as próximas datas estão no seu pedido.'],
  club_invite: ['Convite para fazer parte de um abrigo', 'Você recebeu um convite para a equipe de um abrigo.'],
  event_invite: ['Convite para um evento', 'Você recebeu um convite para um evento.'],
  reminder: ['Lembrete do Viralata', 'Você tem um lembrete para ver no Viralata.'],
});

/** Só caminho interno, como nas regras do Firestore. */
const safeLink = (link) => (/^\/([^/\\].*)?$/.test(String(link || '')) ? link : '/');

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function buildEmail(type, link) {
  const [subject, body] = EMAIL_OF_TYPE[type];
  const url = new URL(safeLink(link), SITE_URL).href;
  const prefs = `${SITE_URL}/preferencias`;
  return {
    subject,
    text: `${body}\n\nAbrir no Viralata: ${url}\n\nPara deixar de receber estes e-mails: ${prefs}`,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;background:#faf6f0;font-family:Arial,sans-serif;color:#3b2f2a">
<div style="max-width:520px;margin:0 auto;padding:32px;background:#fff;border-radius:12px">
<h1 style="margin:0 0 12px;font-size:20px">${escapeHtml(subject)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.5">${escapeHtml(body)}</p>
<a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#a8472a;color:#fff;text-decoration:none;font-weight:bold">Abrir no Viralata</a>
<p style="margin:32px 0 0;font-size:12px;color:#75655c">Você recebe este e-mail porque tem conta no Viralata. <a href="${prefs}" style="color:#75655c">Escolher o que receber</a>.</p>
</div></body></html>`,
  };
}

async function sendEmail({ to, email, env, fetchImpl }) {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], ...email }),
  });
  if (!res.ok) throw new Error(`Resend respondeu ${res.status}`);
}

/** No máximo um e-mail por pessoa, tipo e hora. O registro não guarda o endereço. */
async function reserveEmail(db, uid, type, now) {
  try {
    await db.collection('email_delivery_log').doc(`${uid}_${type}_${now.toISOString().slice(0, 13)}`)
      .create({ user_id: uid, type, created_at: FieldValue.serverTimestamp() });
    return true;
  } catch (err) {
    if (err?.code === 6) return false; // 6 = já existe
    throw err;
  }
}

async function deliverNotification({
  db, messaging, logger, id, notification, now = new Date(), env = process.env, fetchImpl = fetch,
}) {
  const result = { push: false, email: false };
  const { user_id: uid, type } = notification || {};
  if (!uid) return result;
  const flags = await getServerFlags(db);
  const pushOn = flags.shelter_fcm_v1 === true;
  const emailOn = flags.email_v1 === true && Boolean(EMAIL_OF_TYPE[type]) && Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
  if (!pushOn && !emailOn) return result;

  const prefs = (await db.collection('users').doc(uid).collection('prefs').doc('notifications').get()).data() || {};
  if (prefs[PREF_OF_TYPE[type]] === false) return result;

  if (pushOn) {
    try {
      const sent = await sendPushCore({
        db,
        messaging: messaging(),
        logger,
        data: {
          recipientUid: uid,
          type: type || 'generic',
          title: notification.title,
          body: notification.message,
          link: safeLink(notification.link),
          tag: id,
        },
      });
      result.push = sent.sent > 0;
    } catch (err) {
      logger.error('notificationDelivery: celular', { id, err: String(err) });
    }
  }

  if (emailOn && prefs.email_notifications !== false) {
    try {
      const to = (await db.collection('users').doc(uid).get()).data()?.email;
      if (to && await reserveEmail(db, uid, type, now)) {
        await sendEmail({ to, email: buildEmail(type, notification.link), env, fetchImpl });
        result.email = true;
      }
    } catch (err) {
      logger.error('notificationDelivery: e-mail', { id, err: String(err) });
    }
  }
  return result;
}

module.exports = { deliverNotification, buildEmail, safeLink, EMAIL_OF_TYPE, PREF_OF_TYPE };
