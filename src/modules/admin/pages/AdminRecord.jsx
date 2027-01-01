/**
 * Ficha de uma pessoa, de um abrigo ou de uma comunidade (flag `admin_hub_v1`):
 * tudo o que está ligado a ela em uma tela, com as ações da administração.
 * O contato, os pedidos e o voluntariado só aparecem com acesso aberto e
 * justificado (flag `admin_entry_v1`); conversas e ouvidoria, nunca.
 */
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { AuditLogTable } from '@/components/AuditLogTable';
import { Button } from '@/components/ui/button';
import { communityRole, shelterRole } from '@/core/domain/myArea';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAdminEntry, useAdminEntryEnabled } from '@/core/hooks/useAdminEntry';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { formatAuditDate } from '@/core/services/auditService';
import { plural } from '@/core/utils/plural';
import { communityPeople } from '@/modules/communities/domain/permissions';
import { useAdminCommunities, useCommunityMembers } from '@/modules/communities/hooks/useCommunities';
import { sortTeam } from '@/modules/organizations/domain/memberPermissions';
import { useClubMembers } from '@/modules/organizations/hooks/useClubs';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { reportTitle } from '@/modules/reports/domain/report';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { APPLICATION_STATUS_LABELS } from '@/modules/shelter/domain/operational/adoption';
import { useMyApplications } from '@/modules/shelter/hooks/useAdoptionApplications';
import { useUserVolunteerRosters } from '@/modules/shelter/hooks/useVolunteerProfile';
import AdminPage from '../components/AdminPage';
import ClubControls from '../components/ClubControls';
import CommunityControls from '../components/CommunityControls';
import EntryControl from '../components/EntryControl';
import { EntryLogList } from './AdminEntries';
import UserActions, { UserBadges } from '../components/UserActions';
import { maskEmail, personName } from '../domain/adminMap';
import { useAdminClubs, useAdminReports, useAdminUsers, useUserClubs, useUserCommunities } from '../hooks/useAdmin';

const SHOWN = 10;
const PET_STATUS = { available: 'Disponível', reserved: 'Reservado', adopted: 'Adotado', unavailable: 'Fora da busca' };
const REPORT_STATUS = { pending: 'Para analisar', resolved: 'Resolvida', dismissed: 'Arquivada' };
const placeOf = (x) => [x.city, x.state].filter(Boolean).join(' / ');

/** Um assunto da ficha: lista com link, ou a frase de quando não há nada. */
function Related({ title, about, query, queries = [query], items, empty }) {
  const [all, setAll] = useState(false);
  return (
    <section className="space-y-2">
      <div>
        <h2 className="font-bold text-foreground">{title}</h2>
        {about && <p className="text-sm text-muted-foreground">{about}</p>}
      </div>
      <QueryState queries={queries} what={title.toLowerCase()}>
        {() => {
          const rows = items();
          if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
          return (
            <>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {(all ? rows : rows.slice(0, SHOWN)).map(({ key, to, label, hint }) => {
                  const Tag = to ? Link : 'div';
                  return (
                    <li key={key}>
                      <Tag {...(to && { to })} className={`flex min-h-14 items-center gap-3 px-4 py-2.5 ${to ? 'hover:bg-secondary/40' : ''}`}>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-semibold text-foreground">{label}</span>
                          {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
                        </span>
                        {to && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                      </Tag>
                    </li>
                  );
                })}
              </ul>
              {rows.length > SHOWN && !all && <Button variant="outline" size="sm" onClick={() => setAll(true)}>Mostrar todos ({rows.length})</Button>}
            </>
          );
        }}
      </QueryState>
    </section>
  );
}

function Panel({ children }) {
  return <section className="space-y-3 rounded-xl border border-border bg-card p-4">{children}</section>;
}

function PublicLink({ to }) {
  return <Button asChild variant="outline"><Link to={to}><ExternalLink className="mr-1.5 h-4 w-4" aria-hidden="true" /> Ver página pública</Link></Button>;
}

function Entries({ kind, id }) {
  if (!useAdminEntryEnabled()) return null;
  return (
    <section className="space-y-2">
      <h2 className="font-bold text-foreground">Acessos da administração</h2>
      <EntryLogList kind={kind} id={id} />
    </section>
  );
}

const petRows = (pets) => pets.map((p) => ({ key: p.id, to: `/pet/${p.id}`, label: p.name || 'Sem nome', hint: PET_STATUS[p.status] || p.status }));
const reportRows = (reports) => reports.map((r) => (
  { key: r.id, to: '/admin/denuncias', label: reportTitle(r), hint: [REPORT_STATUS[r.status], formatAuditDate(r.created_at)].filter(Boolean).join(' · ') }));

function Person({ person }) {
  const { user } = useAuth();
  const { id } = person;
  const clubs = useUserClubs(id);
  const communities = useUserCommunities(id);
  const { entry } = useAdminEntry('user', id);
  const entryOn = useAdminEntryEnabled();
  const seen = entry ? id : null; // sem acesso aberto as rules recusam a leitura
  const rosters = useUserVolunteerRosters(seen);
  const allClubs = useAdminClubs();
  const pets = useMyPets(id);
  const applications = useMyApplications(seen);
  const reports = useAdminReports();
  return (
    <>
      <Panel>
        <UserBadges user={person} />
        <p className="text-sm text-muted-foreground">
          {[entry ? person.email : maskEmail(person.email), entry && person.phone, placeOf(person)].filter(Boolean).join(' · ')}.
          {!entry && (entryOn ? ' O contato completo, os pedidos de adoção e o voluntariado aparecem quando você entra com justificativa.' : ' O contato completo fica escondido nesta ficha.')}
        </p>
        <p className="text-sm text-foreground">
          {person.adoption_enabled === false ? 'Usa a conta sem adoção: não tem lista de pets nem pedidos.' : 'Pode adotar e anunciar pets.'}
        </p>
        <EntryControl kind="user" id={id} name={personName(person)} own={id === user?.uid} />
      </Panel>
      <Related
        title="Abrigos em que trabalha" query={clubs} empty="Não faz parte da equipe de nenhum abrigo."
        items={() => clubs.data.map((c) => shelterRole(c, id)).map((r) => ({ key: r.id, to: `/admin/organizacoes/${r.id}`, label: r.name, hint: r.manages ? r.summary : 'Na equipe, sem acesso ao painel' }))}
      />
      <Related
        title="Comunidades" query={communities} empty="Não participa de nenhuma comunidade."
        items={() => communities.data.map((c) => ({ key: c.id, to: `/admin/comunidades/${c.id}`, label: c.name || 'Comunidade', hint: communityRole(c, id).summary.replace(/^Você /, '').replace(/^./, (l) => l.toUpperCase()) }))}
      />
      {entry && <Related
        title="Voluntariado" queries={[rosters, allClubs]} empty="Não é voluntário em nenhum abrigo."
        items={() => rosters.data.filter((r) => r.status !== 'left').map((r) => (
          { key: r.id || r.shelter_club_id, to: `/admin/organizacoes/${r.shelter_club_id}`, label: allClubs.data.find((c) => c.id === r.shelter_club_id)?.name || 'Abrigo' }))}
      />}
      <Related title="Pets que anunciou" query={pets} empty="Nenhum pet em nome próprio." items={() => petRows(pets.data)} />
      {entry && <Related
        title="Pedidos de adoção" about="Só o andamento. As respostas ficam com o abrigo." query={applications} empty="Nenhum pedido."
        items={() => applications.data.map((a) => ({ key: a.id, to: a.pet_id ? `/pet/${a.pet_id}` : undefined, label: a.pet_name || 'Pet', hint: APPLICATION_STATUS_LABELS[a.status] || a.status }))}
      />}
      <Related title="Denúncias que enviou" query={reports} empty="Nenhuma." items={() => reportRows(reports.data.filter((r) => r.reporter_uid === id))} />
      <section className="space-y-2">
        <h2 className="font-bold text-foreground">Histórico</h2>
        <AuditLogTable userId={id} />
      </section>
      <Entries kind="user" id={id} />
    </>
  );
}

function Shelter({ club }) {
  const { user } = useAuth();
  const members = useClubMembers(club.id);
  const pets = useMyPets(club.id);
  const users = useAdminUsers();
  const communities = useAdminCommunities();
  const nameOf = (uid) => { const u = users.data.find((x) => x.id === uid); return u && personName(u); };
  const owner = club.created_by;
  return (
    <>
      <Panel>
        <p className="text-sm text-muted-foreground">{[placeOf(club), plural(club.member_count || 1, 'pessoa na equipe', 'pessoas na equipe')].filter(Boolean).join(' · ')}</p>
        <ClubControls club={club} communities={communities.data} />
        <div className="flex flex-wrap gap-2">
          <EntryControl kind="club" id={club.id} name={club.name} manageTo={`/organizacoes/${club.id}/admin`} own={owner === user?.uid} />
          <PublicLink to={`/organizacoes/${club.id}`} />
        </div>
      </Panel>
      <Related
        title="Equipe" about="O que cada pessoa pode fazer é definido por quem administra o abrigo." queries={[members, users]} empty="Ninguém na equipe."
        items={() => {
          // Dono de abrigo antigo pode não ter documento de equipe: entra assim mesmo.
          const team = members.data.some((m) => m.user_id === owner) || !owner ? members.data : [{ user_id: owner, role: 'admin' }, ...members.data];
          return sortTeam(club, team).map((m) => {
            const role = shelterRole({ ...club, my_role: m.role, my_permissions: m.permissions }, m.user_id);
            return { key: m.user_id, to: `/admin/usuarios/${m.user_id}`, label: nameOf(m.user_id) || m.user_name || 'Pessoa', hint: role.manages ? role.summary : 'Na equipe, sem acesso ao painel' };
          });
        }}
      />
      <Related title="Pets" query={pets} empty="Nenhum pet cadastrado." items={() => petRows(pets.data)} />
      <Entries kind="club" id={club.id} />
    </>
  );
}

function Group({ community }) {
  const { user } = useAuth();
  const members = useCommunityMembers(community.id);
  const users = useAdminUsers();
  const clubs = useAdminClubs();
  return (
    <>
      <Panel>
        <p className="text-sm text-muted-foreground">{[placeOf(community), plural(community.member_count || 0, 'participante')].filter(Boolean).join(' · ')}</p>
        <CommunityControls community={community} />
        <EntryControl kind="community" id={community.id} name={community.name} manageTo={`/comunidade/${community.id}/gestao`} own={community.owner_id === user?.uid} />
      </Panel>
      <Related
        title="Pessoas" about="Quem cuida vem primeiro." queries={[members, users]} empty="Ninguém participa."
        items={() => {
          const { team, participants } = communityPeople(community, members.data);
          const row = (m, hint) => {
            const user = users.data.find((u) => u.id === m.user_id);
            return { key: m.user_id, to: `/admin/usuarios/${m.user_id}`, label: user ? personName(user) : m.user_name || 'Pessoa', hint };
          };
          return [...team.map((m) => row(m, m.user_id === community.owner_id ? 'Criou a comunidade' : 'Administra')), ...participants.map((m) => row(m, 'Participa'))];
        }}
      />
      <Related
        title="Abrigos ligados" query={clubs} empty="Nenhum abrigo ligado a esta comunidade."
        items={() => clubs.data.filter((c) => c.community_id === community.id).map((c) => ({ key: c.id, to: `/admin/organizacoes/${c.id}`, label: c.name || 'Abrigo', hint: placeOf(c) }))}
      />
      <Entries kind="community" id={community.id} />
    </>
  );
}

const KINDS = {
  usuarios: { back: 'Pessoas', about: 'Ficha da pessoa: tudo o que está ligado a esta conta.', useList: useAdminUsers, name: personName, actions: (u) => <UserActions user={u} labelled />, body: (u) => <Person person={u} /> },
  organizacoes: { back: 'Abrigos', about: 'Ficha do abrigo: situação, equipe e pets.', useList: useAdminClubs, name: (c) => c.name || 'Abrigo', body: (c) => <Shelter club={c} /> },
  comunidades: { back: 'Comunidades', about: 'Ficha da comunidade: dados, pessoas e abrigos ligados.', useList: useAdminCommunities, name: (c) => c.name || 'Comunidade', body: (c) => <Group community={c} /> },
};

export default function AdminRecord() {
  const { id } = useParams();
  const kind = useLocation().pathname.split('/')[2];
  const on = useFeatureFlag(FEATURE_FLAG.ADMIN_HUB_V1);
  // A chave remonta a tela ao passar da ficha de um tipo para a de outro.
  return on ? <Record key={`${kind}:${id}`} id={id} list={`/admin/${kind}`} {...KINDS[kind]} /> : <FlagOff to={`/admin/${kind}`} />;
}

function Record({ id, list, back, about, useList, name, actions, body }) {
  const query = useList();
  const item = query.data?.find((x) => x.id === id);
  return (
    <AdminPage title={item ? name(item) : back} description={about} back={{ to: list, label: back }} actions={item && actions?.(item)}>
      <QueryState queries={[query]} what="a ficha">
        {() => (item ? body(item) : <p className="py-8 text-center text-sm text-muted-foreground">Não encontramos esta ficha. Ela pode ter sido excluída.</p>)}
      </QueryState>
    </AdminPage>
  );
}
