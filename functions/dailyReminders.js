/**
 * Lembretes diários, às 8h de Brasília, gravados no sino do app. O envio ao
 * celular e por e-mail é de `notificationDelivery.js`.
 *
 * Roda dentro de `sendShiftReminders` (de hora em hora), sem agendamento
 * próprio: cada agendamento a mais no Google Cloud tem custo mensal.
 *
 * Cada lembrete tem a sua chave em `platform_config/feature_flags` e nasce
 * desligado: reminder_medication, reminder_health, reminder_interview,
 * reminder_certificates, reminder_events e reminder_shifts.
 */
'use strict';

const { FieldValue } = require('firebase-admin/firestore');
const { getServerFlags } = require('./serverFlags');

/** 11h UTC = 8h em Brasília (sem horário de verão desde 2019). */
const REMINDER_HOUR_UTC = 11;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const BRT = -3 * HOUR;
const CERT_WARN_DAYS = [30, 7, 0];

/** Dia em Brasília, `YYYY-MM-DD`. */
const dayOf = (date) => new Date(date.getTime() + BRT).toISOString().slice(0, 10);

/** Texto sem fuso (campo datetime-local) vale como horário de Brasília. */
function parseAt(value) {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();
  const text = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(text) ? `${text}-03:00` : text);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Data de um campo só de dia, que o app grava como meia-noite UTC. */
function dueDay(value) {
  const text = String(value || '');
  if (/^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(text)) return text.slice(0, 10);
  const date = parseAt(value);
  return date ? dayOf(date) : null;
}

const shortDay = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
function whenText(at, now) {
  const hour = new Date(at.getTime() + BRT).toISOString().slice(11, 16);
  return `${dayOf(at) === dayOf(now) ? 'hoje' : 'amanhã'} às ${hour}`;
}
const inNextDay = (at, now) => at && at >= now && at - now < DAY;

const isAdmin = (m) => ['admin', 'owner'].includes(m.role);
/** Mesmas regras de `listClubStaffIds` no app. */
const caresForAnimals = (m) => isAdmin(m) || m.permissions?.animals === true || m.permissions?.edit_pets === true;
const caresForFinance = (m) => isAdmin(m) || m.permissions?.finance === true;

/** Acesso aos dados com cache dos abrigos e das equipes, durante uma execução. */
function context(db, now) {
  let clubs;
  const teams = new Map();
  return {
    db,
    now,
    today: dayOf(now),
    clubIds: async () => {
      clubs ||= db.collection('clubs').select().get();
      return (await clubs).docs.map((d) => d.id);
    },
    staff: async (clubId, filter) => {
      if (!teams.has(clubId)) {
        teams.set(clubId, db.collection('club_members').where('club_id', '==', clubId).get());
      }
      return (await teams.get(clubId)).docs.map((d) => d.data())
        .filter((m) => m.user_id && filter(m)).map((m) => m.user_id);
    },
  };
}

/** Um aviso por abrigo, com quantos animais têm remédio no dia. */
async function medication(ctx) {
  const out = [];
  for (const clubId of await ctx.clubIds()) {
    const snap = await ctx.db.collectionGroup('medications')
      .where('shelter_club_id', '==', clubId).where('status', '==', 'active').get();
    const pets = new Set(snap.docs.filter((d) => {
      const { start_date: start, end_date: end } = d.data();
      return (!start || dueDay(start) <= ctx.today) && (!end || dueDay(end) >= ctx.today);
    }).map((d) => d.ref.path.split('/')[1]));
    if (!pets.size) continue;
    out.push({
      id: `med_${clubId}_${ctx.today}`,
      uids: await ctx.staff(clubId, caresForAnimals),
      title: 'Medicação de hoje',
      message: pets.size === 1 ? 'Um animal do abrigo tem remédio hoje.' : `${pets.size} animais do abrigo têm remédio hoje.`,
      link: `/organizacoes/${clubId}/admin?tab=operational:medications`,
    });
  }
  return out;
}

/** Consulta veterinária agendada, na véspera. Mesma regra de `recordStatus` no app. */
async function health(ctx) {
  const tomorrow = dayOf(new Date(ctx.now.getTime() + DAY));
  // Sem `where`: filtro em grupo de coleção exigiria índice novo.
  // ponytail: lê todas as fichas uma vez por dia; filtrar no banco quando passar de alguns milhares.
  const snap = await ctx.db.collectionGroup('vet_visits')
    .select('scheduled_for', 'visit_date', 'completed_at', 'shelter_club_id').get();
  const out = [];
  for (const doc of snap.docs) {
    const visit = doc.data();
    if (visit.completed_at || dueDay(visit.scheduled_for || visit.visit_date) !== tomorrow) continue;
    const petId = doc.ref.path.split('/')[1];
    const pet = (await ctx.db.collection('pets').doc(petId).get()).data() || {};
    // Consulta registrada na página do pet não leva o abrigo: vale o dono do pet.
    const clubId = visit.shelter_club_id || (pet.owner_type === 'organization' && pet.owner_id);
    if (!clubId) continue;
    out.push({
      id: `vet_${doc.id}_${tomorrow}`,
      uids: await ctx.staff(clubId, caresForAnimals),
      title: 'Consulta veterinária amanhã',
      message: `${pet.name || pet.title || 'Um animal'} tem consulta marcada para ${shortDay(tomorrow)}.`,
      link: `/pets/${petId}`,
    });
  }
  return out;
}

/** Conversa de adoção nas próximas 24 horas, para a família e para a equipe. */
async function interview(ctx) {
  const out = [];
  for (const clubId of await ctx.clubIds()) {
    const snap = await ctx.db.collection('clubs').doc(clubId).collection('adoption_workflow')
      .where('interview_at', '>=', ctx.now.toISOString())
      .where('interview_at', '<', new Date(ctx.now.getTime() + DAY).toISOString())
      .get();
    for (const doc of snap.docs) {
      const app = doc.data();
      if (!['scheduled', 'confirmed'].includes(app.interview_status)) continue;
      if (!['applied', 'under_review', 'approved'].includes(app.status)) continue;
      const when = whenText(parseAt(app.interview_at), ctx.now);
      const pet = app.pet_name || 'um pet';
      const id = `talk_${clubId}_${doc.id}_${app.interview_at}`;
      out.push({
        id,
        uids: [app.applicant_uid],
        title: 'Conversa com o abrigo',
        message: `Sua conversa sobre a adoção de ${pet} é ${when}.`,
        link: `/adocoes/${clubId}/${doc.id}`,
      }, {
        id: `${id}_staff`,
        uids: await ctx.staff(clubId, caresForAnimals),
        title: 'Conversa de adoção',
        message: `${app.applicant_form?.full_name || 'A família'} conversa com vocês ${when}, sobre ${pet}.`,
        link: `/organizacoes/${clubId}/admin?tab=operational:applications`,
      });
    }
  }
  return out;
}

/** Certidões e licenças a 30 dias, a 7 dias e no dia do vencimento. */
async function certificates(ctx) {
  const out = [];
  for (const clubId of await ctx.clubIds()) {
    const snap = await ctx.db.collection('clubs').doc(clubId).collection('certificates').get();
    // Só a mais nova de cada tipo: a renovada não avisa mais.
    const latest = new Map();
    snap.docs.map((d) => d.data()).forEach((c) => {
      const slot = c.kind === 'other' ? `other:${String(c.label).trim().toLowerCase()}` : c.kind;
      if (!(latest.get(slot) >= c.valid_until)) latest.set(slot, c.valid_until);
    });
    for (const days of CERT_WARN_DAYS) {
      const day = dayOf(new Date(ctx.now.getTime() + days * DAY));
      const count = [...latest.values()].filter((until) => until === day).length;
      if (!count) continue;
      const when = days ? `em ${days} dias (${shortDay(day)})` : 'hoje';
      out.push({
        id: `cert_${clubId}_${day}_${days}`,
        uids: await ctx.staff(clubId, caresForFinance),
        title: count === 1 ? 'Documento do abrigo vencendo' : 'Documentos do abrigo vencendo',
        message: count === 1 ? `Um documento vence ${when}. Renove a tempo.` : `${count} documentos vencem ${when}. Renove a tempo.`,
        link: `/organizacoes/${clubId}/admin?tab=settings:certificates`,
      });
    }
  }
  return out;
}

/** Eventos de abrigos e comunidades nas próximas 24 horas, para quem disse que vai. */
async function events(ctx) {
  const { db, now } = ctx;
  const found = new Map();
  const add = (kind, eventId, at) => {
    if (inNextDay(at, now)) found.set(`${kind}_${eventId}_${at.getTime()}`, { kind, eventId, at });
  };
  // `starts_at` é texto, com ou sem fuso: busca com folga e confere o horário exato depois.
  const window = (name) => db.collection(name)
    .where('starts_at', '>=', ctx.today)
    .where('starts_at', '<', dayOf(new Date(now.getTime() + 3 * DAY)))
    .get();
  // ponytail: lê as datas de todos os eventos uma vez por dia (evitar índice novo).
  const [club, community, dates] = await Promise.all([
    window('club_events'), window('community_events'), db.collectionGroup('dates').get(),
  ]);
  club.docs.forEach((d) => add('club', d.id, parseAt(d.data().starts_at)));
  community.docs.forEach((d) => add('community', d.id, parseAt(d.data().starts_at)));
  dates.docs.filter((d) => d.ref.path.startsWith('club_events/'))
    .forEach((d) => add('club', d.ref.path.split('/')[1], parseAt(d.data().date_time)));

  const out = [];
  for (const [id, { kind, eventId, at }] of found) {
    const isClub = kind === 'club';
    const event = (await db.collection(isClub ? 'club_events' : 'community_events').doc(eventId).get()).data();
    if (!event) continue;
    const answers = await db.collection(isClub ? 'event_invites' : 'community_event_rsvps')
      .where('event_id', '==', eventId).get();
    out.push({
      id: `event_${id}`,
      uids: answers.docs.map((d) => d.data()).filter((a) => a.status === 'going').map((a) => a.user_id),
      title: 'Seu evento está chegando',
      message: `${event.title || 'Evento'}, ${whenText(at, now)}.`,
      link: isClub ? `/organizacoes/${event.club_id}/eventos/${eventId}` : `/comunidade/${event.community_id}/eventos/${eventId}`,
    });
  }
  return out;
}

/** Turno de voluntário nas próximas 24 horas. */
async function shifts(ctx) {
  const out = [];
  for (const clubId of await ctx.clubIds()) {
    const snap = await ctx.db.collection('clubs').doc(clubId).collection('volunteer_participations')
      .where('event_date', '>=', ctx.now.toISOString())
      .where('event_date', '<', new Date(ctx.now.getTime() + DAY).toISOString())
      .get();
    snap.docs.map((d) => [d.id, d.data()]).filter(([, p]) => !p.check_in).forEach(([id, p]) => out.push({
      id: `shift_${id}_${p.event_date}`,
      uids: [p.volunteer_uid],
      title: 'Seu turno está chegando',
      message: `${p.event_label || 'Turno de voluntário'}, ${whenText(parseAt(p.event_date), ctx.now)}.`,
      link: '/perfil/voluntario',
    }));
  }
  return out;
}

const REMINDERS = {
  reminder_medication: medication,
  reminder_health: health,
  reminder_interview: interview,
  reminder_certificates: certificates,
  reminder_events: events,
  reminder_shifts: shifts,
};

/** Id fixo com `create`: rodar de novo no mesmo dia não repete o aviso. */
async function notify(db, reminder, now) {
  let sent = 0;
  for (const uid of new Set(reminder.uids.filter(Boolean))) {
    try {
      await db.collection('notifications').doc(`rem_${reminder.id}_${uid}`.replace(/\//g, '-')).create({
        user_id: uid,
        title: reminder.title,
        message: reminder.message.slice(0, 300),
        type: 'reminder',
        link: reminder.link,
        actor_id: null,
        actor_name: null,
        read: false,
        read_at: null,
        created_at: FieldValue.serverTimestamp(),
        created_at_ms: now.getTime(),
      });
      sent += 1;
    } catch (err) {
      if (err?.code !== 6) throw err; // 6 = já existe
    }
  }
  return sent;
}

async function runDailyReminders({ db, logger, now = new Date() }) {
  if (now.getUTCHours() !== REMINDER_HOUR_UTC) return {};
  const flags = await getServerFlags(db);
  const ctx = context(db, now);
  const result = {};
  for (const [flag, collect] of Object.entries(REMINDERS)) {
    if (flags[flag] !== true) continue;
    try {
      result[flag] = 0;
      for (const reminder of await collect(ctx)) result[flag] += await notify(db, reminder, now);
    } catch (err) {
      logger.error('dailyReminders', { flag, err: String(err) });
    }
  }
  logger.info('dailyReminders', result);
  return result;
}

module.exports = { runDailyReminders, parseAt, dueDay, whenText, REMINDERS };
