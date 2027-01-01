/**
 * Prepara os emuladores antes dos testes no celular: contas, um abrigo, um pet
 * e todas as flags ligadas, como em produção. Nunca fala com o projeto real.
 */
import { createServer } from 'vite';
import { initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, doc, initializeFirestore, serverTimestamp, setDoc, setLogLevel, terminate, updateDoc } from 'firebase/firestore';
import { API_KEY, PEOPLE, PROJECT } from './people.mjs';

async function signUp({ email, name }) {
  const res = await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, displayName: name, password: 'senha-de-teste', returnSecureToken: true }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`emulador de contas: ${JSON.stringify(body)}`);
  return body;
}

/** Os nomes das flags e a conta que administra a plataforma vêm do próprio app. */
async function appFacts() {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  const { DEFAULT_FEATURE_FLAGS } = await vite.ssrLoadModule('/src/core/featureFlags.js');
  const { PLATFORM_OWNER_EMAIL } = await vite.ssrLoadModule('/src/modules/admin/services/adminUsersService.js');
  const { CURRENT_TERMS_VERSION, MANDATORY_TERMS_FOR_SIGNUP } = await vite.ssrLoadModule('/src/modules/shelter/domain/legal/terms.js');
  const terms = MANDATORY_TERMS_FOR_SIGNUP.map((type) => ({ terms_type: type, terms_version: CURRENT_TERMS_VERSION[type] }));
  await vite.close();
  const flags = Object.fromEntries(Object.keys(DEFAULT_FEATURE_FLAGS).map((key) => [key, true]));
  return { flags, ownerEmail: PLATFORM_OWNER_EMAIL, terms };
}

export default async function setup() {
  setLogLevel('silent');
  const db = initializeFirestore(initializeApp({ projectId: PROJECT, apiKey: API_KEY }), {}, 'viralata');
  connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: 'owner' });
  const put = (path, data) => setDoc(doc(db, path), data);
  const now = serverTimestamp();

  const { flags, ownerEmail, terms } = await appFacts();
  PEOPLE.zoe.email = ownerEmail;
  await put('platform_settings/global', { feature_flags: flags, feature_flags_version: 999 });
  for (const person of Object.values(PEOPLE)) {
    const account = await signUp(person);
    person.session = account;
    if (person.fresh) {
      await put(`users/${account.localId}`, { uid: account.localId, email: person.email, role: 'user', created_at: now });
      continue;
    }
    await put(`users/${account.localId}`, {
      uid: account.localId, email: person.email, full_name: person.name, platform_name: person.name, role: person.role || 'user',
      city: 'Porto Alegre', state: 'RS', housing_type: 'house_with_yard', daily_walks: 'long', budget_level: 'moderate',
      lgpd_consent: true, lgpd_consent_at: now, profile_completed: true, created_at: now,
    });
  }
  // Mais de um roteiro usa a conta da administração ao mesmo tempo, e quem só olha as páginas não para nos termos.
  for (const who of ['zoe', 'alba', 'saulo', 'rosa']) {
    const uid = PEOPLE[who].session.localId;
    for (const term of terms) await put(`users/${uid}/terms_acceptances/${term.terms_type}`, { ...term, user_uid: uid, accepted_at: now });
  }
  const dona = PEOPLE.dona.session.localId;
  await put('clubs/abrigo-sol', {
    id: 'abrigo-sol', name: 'Abrigo Sol', description: 'Cuidamos de cães e gatos em Porto Alegre.', city: 'Porto Alegre', state: 'RS',
    created_by: dona, directory_status: 'active', member_count: 4, created_at: now,
  });
  await put(`club_members/abrigo-sol_${dona}`, {
    club_id: 'abrigo-sol', user_id: dona, user_name: PEOPLE.dona.name, role: 'admin', joined_at: now,
  });
  for (const who of ['caio', 'rui', 'gabi', 'nara', 'lena']) {
    const uid = PEOPLE[who].session.localId;
    await put(`club_members/abrigo-sol_${uid}`, {
      club_id: 'abrigo-sol', user_id: uid, user_name: PEOPLE[who].name, role: 'admin', joined_at: now,
    });
  }
  const iva = PEOPLE.iva.session.localId;
  await put(`club_members/abrigo-sol_${iva}`, {
    club_id: 'abrigo-sol', user_id: iva, user_name: PEOPLE.iva.name, role: 'member', permissions: { finance: true }, joined_at: now,
  });
  for (const [who, permissions] of [['duda', { feed: true }], ['noa', {}], ['bel', {}], ['mia', { animals: true }], ['pia', { animals: true }], ['hugo', { team: true }], ['otto', {}]]) {
    const uid = PEOPLE[who].session.localId;
    await put(`club_members/abrigo-sol_${uid}`, {
      club_id: 'abrigo-sol', user_id: uid, user_name: PEOPLE[who].name, role: 'member', permissions, joined_at: now,
    });
  }
  // As doações somam na prestação de contas: um abrigo só para elas, para não mudar o total do Abrigo Sol.
  const ugo = PEOPLE.ugo.session.localId;
  await put('clubs/casa-lua', {
    id: 'casa-lua', name: 'Casa Lua', description: 'Lar de gatos resgatados.', city: 'Porto Alegre', state: 'RS',
    created_by: dona, directory_status: 'active', member_count: 1, created_at: now,
  });
  await put(`club_members/casa-lua_${ugo}`, {
    club_id: 'casa-lua', user_id: ugo, user_name: PEOPLE.ugo.name, role: 'member', permissions: { donations: true, finance: true }, joined_at: now,
  });
  // Cores que, sem ajuste, deixariam o texto ilegível: botão amarelo claro e fundo escuro.
  const cida = PEOPLE.cida.session.localId;
  await put('clubs/ninho-azul', {
    id: 'ninho-azul', name: 'Ninho Azul', description: 'Resgate de aves e gatos.', city: 'Canoas', state: 'RS',
    theme: { primary: '50 100% 70%', accent: '190 80% 75%', background: '220 60% 20%', card: '220 40% 40%' },
    created_by: cida, directory_status: 'active', member_count: 1, created_at: now,
  });
  await put(`club_members/ninho-azul_${cida}`, {
    club_id: 'ninho-azul', user_id: cida, user_name: PEOPLE.cida.name, role: 'admin', joined_at: now,
  });
  const olga = PEOPLE.olga.session.localId;
  await put('clubs/vila-pata', {
    id: 'vila-pata', name: 'Vila Pata', description: 'Abrigo de bairro.', city: 'Canoas', state: 'RS',
    created_by: olga, directory_status: 'active', member_count: 1, created_at: now,
  });
  await put(`club_members/vila-pata_${olga}`, {
    club_id: 'vila-pata', user_id: olga, user_name: PEOPLE.olga.name, role: 'admin', joined_at: now,
  });
  // Um abrigo com uma pessoa ainda sem cargo.
  const cleo = PEOPLE.cleo.session.localId;
  const beto = PEOPLE.beto.session.localId;
  await put('clubs/lar-verde', {
    id: 'lar-verde', name: 'Lar Verde', description: 'Abrigo de coelhos.', city: 'Canoas', state: 'RS',
    created_by: cleo, directory_status: 'active', member_count: 2, created_at: now,
  });
  await put(`club_members/lar-verde_${cleo}`, { club_id: 'lar-verde', user_id: cleo, user_name: PEOPLE.cleo.name, role: 'admin', joined_at: now });
  await put(`club_members/lar-verde_${beto}`, { club_id: 'lar-verde', user_id: beto, user_name: PEOPLE.beto.name, role: 'member', joined_at: now });
  // Rosa cuida de um abrigo e de uma comunidade e é voluntária; Saulo só cuida das contas e não adota.
  const rosa = PEOPLE.rosa.session.localId;
  const saulo = PEOPLE.saulo.session.localId;
  await updateDoc(doc(db, `users/${saulo}`), { adoption_enabled: false });
  await put('clubs/casa-ipe', {
    id: 'casa-ipe', name: 'Casa Ipê', description: 'Abrigo de cães idosos.', city: 'Canoas', state: 'RS',
    created_by: rosa, directory_status: 'active', member_count: 2, created_at: now,
  });
  await put(`club_members/casa-ipe_${rosa}`, { club_id: 'casa-ipe', user_id: rosa, user_name: PEOPLE.rosa.name, role: 'admin', joined_at: now });
  await put(`club_members/casa-ipe_${saulo}`, {
    club_id: 'casa-ipe', user_id: saulo, user_name: PEOPLE.saulo.name, role: 'member', permissions: { finance: true }, joined_at: now,
  });
  await put('communities/roda-ipe', {
    id: 'roda-ipe', name: 'Roda do Ipê', description: 'Quem leva os idosos para passear.', city: 'Canoas', state: 'RS',
    kind: 'community', visibility: 'public', owner_id: rosa, member_count: 1, created_at: now, updated_at: now,
  });
  // Cuida de um abrigo e de uma comunidade: troca de lugar pelo seletor.
  const ravi = PEOPLE.ravi.session.localId;
  await put('clubs/patas-rio', {
    id: 'patas-rio', name: 'Patas do Rio', description: 'Resgate na beira do rio.', city: 'Canoas', state: 'RS',
    created_by: ravi, directory_status: 'active', member_count: 1, created_at: now,
  });
  await put(`club_members/patas-rio_${ravi}`, {
    club_id: 'patas-rio', user_id: ravi, user_name: PEOPLE.ravi.name, role: 'admin', joined_at: now,
  });
  await put('communities/vizinhos-rio', {
    id: 'vizinhos-rio', name: 'Vizinhos do Rio', description: 'Quem ajuda no bairro.', city: 'Canoas', state: 'RS',
    kind: 'community', visibility: 'public', owner_id: ravi, member_count: 1, created_at: now, updated_at: now,
  });
  await put('communities/turma-sol', {
    id: 'turma-sol', name: 'Turma do Sol', description: 'Quem passeia com os cães do abrigo.', city: 'Porto Alegre', state: 'RS',
    kind: 'community', visibility: 'public', owner_id: PEOPLE.gil.session.localId, member_count: 0, created_at: now, updated_at: now,
  });
  const lia = PEOPLE.lia.session.localId;
  const help = { skills: ['dog_walking'], availability: [{ day_of_week: 'sat', start_time: '08:00', end_time: '12:00' }] };
  const term = { terms_accepted_at: '2026-12-01T12:00:00.000Z', terms_version: '2026-07-10-v2', signature_text: PEOPLE.lia.name };
  await put(`users/${lia}/volunteer_profile/main`, { ...help, ...term });
  await put(`clubs/abrigo-sol/volunteers/${lia}`, {
    shelter_club_id: 'abrigo-sol', volunteer_uid: lia, volunteer_name: PEOPLE.lia.name, status: 'active',
    background_check_status: 'not_required', joined_at: '2026-12-01T12:00:00.000Z', ...help, ...term,
  });
  await put(`users/${rosa}/volunteer_profile/main`, { ...help, ...term, signature_text: PEOPLE.rosa.name });
  await put(`clubs/casa-ipe/volunteers/${rosa}`, {
    shelter_club_id: 'casa-ipe', volunteer_uid: rosa, volunteer_name: PEOPLE.rosa.name, status: 'active',
    background_check_status: 'not_required', joined_at: '2026-12-01T12:00:00.000Z', ...help, ...term, signature_text: PEOPLE.rosa.name,
  });
  const pet = (name, more) => ({
    name, title: name, species: 'dog', size: 'medium', age_group: 'adult', gender: 'female', status: 'available', vaccinated: 'yes',
    description: 'Dócil e brincalhona.', city: 'Porto Alegre', state: 'RS', photos: [], owner_type: 'organization', owner_id: 'abrigo-sol',
    created_by: dona, created_at: now, updated_at: now, ...more,
  });
  await put('pets/mel', pet('Mel', { pet_seq: 1 }));
  await put('pets/nina', pet('Nina', { pet_seq: 2, photos: ['/pwa-192.png'] }));
  await put('pets/tufao', pet('Tufão', { pet_seq: 3, owner_id: 'vila-pata', created_by: olga }));
  await terminate(db);
  // Os testes rodam em outro processo: as sessões seguem por variável de ambiente.
  process.env.MOBILE_SESSIONS = JSON.stringify(Object.fromEntries(
    Object.entries(PEOPLE).map(([key, p]) => [key, p.session]),
  ));
}
