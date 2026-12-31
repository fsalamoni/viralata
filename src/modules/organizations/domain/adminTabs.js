/**
 * O menu do painel do abrigo: grupos, abas e, em algumas abas, visões.
 *
 * Cada aba diz de que permissão precisa (`needs`) e que flags a ligam. Quem não
 * pode usar a aba não a vê, então nenhuma aba abre só para mostrar erro.
 *
 * No endereço vai só a chave da aba ou da visão (`?tab=applications`). A forma
 * antiga `?tab=grupo:aba` continua valendo: avisos já enviados usam os dois.
 */
import {
  BarChart2, CalendarDays, ClipboardCheck, Eye, FileCheck, FileText, Handshake, HandCoins, Heart, HeartHandshake,
  Home, Info, LayoutGrid, ListTodo, Megaphone, MessageCircle, MessageSquare, MessageSquareWarning, PawPrint, Receipt,
  Settings, Stethoscope, Store, Users, Users2, Wallet,
} from 'lucide-react';
import { SHELTER_FEATURE_FLAG as F } from '@/modules/shelter/domain/constants';
import { PET_OPS_CONFIGS } from '@/modules/shelter/domain/operational/petOpsConfigs';

const petOps = (...variants) => variants.map((variant) => {
  const { tabKey, title } = PET_OPS_CONFIGS[variant];
  return { key: tabKey, label: title, variant };
});

export const ADMIN_MENU = [
  { key: 'home', label: 'Início', icon: LayoutGrid, tabs: [{ key: 'overview', label: 'Início', icon: LayoutGrid }] },
  {
    key: 'pets',
    label: 'Animais',
    icon: PawPrint,
    tabs: [
      { key: 'animals', label: 'Pets', icon: PawPrint, needs: 'animals' },
      { key: 'applications', label: 'Pedidos de adoção', icon: Heart, needs: 'animals', flags: [F.SHELTER_ADOPTION_WORKFLOW] },
      {
        key: 'health',
        label: 'Saúde',
        icon: Stethoscope,
        needs: 'animals',
        flags: [F.SHELTER_HEALTH_RECORDS],
        views: petOps('medications', 'vet_visits', 'treatments', 'health_records', 'care_log'),
      },
      {
        key: 'adoptions',
        label: 'Adoções e devoluções',
        icon: HeartHandshake,
        needs: 'animals',
        flags: [F.SHELTER_ADOPTION_WORKFLOW],
        views: petOps('adopters_history', 'devolutions'),
      },
      {
        key: 'numbers',
        label: 'Relatórios',
        icon: BarChart2,
        needs: 'animals',
        flags: [F.SHELTER_REPORTS],
        views: [{ key: 'reports', label: 'Relatórios' }, { key: 'indicators', label: 'Indicadores' }],
      },
    ],
  },
  {
    key: 'staff',
    label: 'Equipe',
    icon: Users2,
    tabs: [
      { key: 'tasks', label: 'Tarefas', icon: ListTodo, flags: [F.SHELTER_FOUNDATION] },
      { key: 'team', label: 'Pessoas', icon: Users, needs: 'team' },
      {
        key: 'volunteers',
        label: 'Voluntários',
        icon: Heart,
        needs: 'volunteers',
        flags: [F.SHELTER_VOLUNTEERS, F.SHELTER_VOLUNTEER_PROFILE_V1],
        views: [{ key: 'roster', label: 'Quem ajuda' }, { key: 'participations', label: 'Participações' }],
      },
      { key: 'foster', label: 'Lares temporários', icon: Home, needs: 'animals', flags: [F.SHELTER_FOSTER] },
      { key: 'operations', label: 'Rotina e estoque', icon: ClipboardCheck, needs: 'animals', flags: [F.SHELTER_OPERATIONS_V1] },
    ],
  },
  {
    key: 'talk',
    label: 'Comunicação',
    icon: Megaphone,
    tabs: [
      { key: 'feed', label: 'Mural', icon: MessageSquare, needs: 'feed' },
      { key: 'chat', label: 'Conversas', icon: MessageCircle, needs: 'chat' },
      { key: 'exhibitions', label: 'Vitrines', icon: Eye, needs: 'animals', flags: [F.SHELTER_EXHIBITIONS] },
      { key: 'events', label: 'Eventos', icon: CalendarDays },
      { key: 'announcements', label: 'Comunicados', icon: Megaphone, needs: 'admin', flags: [F.SHELTER_ANNOUNCEMENTS_V1] },
      { key: 'ombud', label: 'Ouvidoria', icon: MessageSquareWarning, needs: 'admin', flags: [F.SHELTER_OMBUD_V1] },
    ],
  },
  {
    key: 'shop',
    label: 'Loja',
    icon: Store,
    tabs: [{ key: 'store', label: 'Loja', icon: Store, needs: 'animals', flags: [F.SHELTER_STORE_V1] }],
  },
  {
    key: 'money',
    label: 'Financeiro',
    icon: Receipt,
    tabs: [
      { key: 'donations', label: 'Doações', icon: HandCoins, needs: 'donations' },
      { key: 'finance', label: 'Prestação de contas', icon: Wallet, needs: 'finance', flags: [F.SHELTER_FINANCE] },
      { key: 'godparents', label: 'Padrinhos', icon: HeartHandshake, needs: 'finance', flags: [F.SHELTER_GODPARENTS_V1] },
      { key: 'sponsors', label: 'Parceiros', icon: Handshake, needs: 'finance', flags: [F.SHELTER_SPONSORS_V1] },
    ],
  },
  {
    key: 'setup',
    label: 'Ajustes',
    icon: Settings,
    tabs: [
      { key: 'general', label: 'Dados do abrigo', icon: Info, needs: 'admin' },
      { key: 'documents', label: 'Documentos', icon: FileText, needs: 'admin', flags: [F.SHELTER_DOCUMENTS_V1] },
      { key: 'certificates', label: 'Certidões', icon: FileCheck, needs: 'finance', flags: [F.SHELTER_CERTIFICATES_V1] },
    ],
  },
];

/** Nomes antigos de abas e grupos que ainda aparecem em avisos e atalhos salvos. */
const RENAMED = {
  settings: 'general',
  shelter_finance: 'finance',
  shelter_donations: 'donations',
  medical_records: 'ops_vet_visits',
  medications: 'ops_medications',
  timeline: 'animals',
  kanban: 'tasks',
  operational: 'animals',
  people: 'team',
  engagement: 'feed',
};

/**
 * O menu de quem está olhando.
 * @param {Record<string, boolean>} can permissões da pessoa (`animals`, `feed`, `admin`...)
 * @param {(flag: string) => boolean} isOn se a flag está ligada
 */
export function visibleMenu(can, isOn) {
  const base = isOn(F.SHELTER_FOUNDATION);
  return ADMIN_MENU
    .map((group) => ({
      ...group,
      tabs: group.tabs.filter((tab) => (!tab.needs || can[tab.needs]) && (!tab.flags || (base && tab.flags.every(isOn)))),
    }))
    .filter((group) => group.tabs.length > 0);
}

/** Acha a aba de `?tab=`. Aba que não existe ou que a pessoa não pode ver cai no Início. */
export function resolveTab(raw, menu) {
  const asked = String(raw || '').split(':').pop();
  const key = RENAMED[asked] || asked;
  for (const group of menu) {
    for (const tab of group.tabs) {
      const view = tab.views?.find((v) => v.key === key);
      if (view || tab.key === key) return { group, tab, view: view || tab.views?.[0] };
    }
  }
  return { group: menu[0], tab: menu[0].tabs[0], view: undefined };
}
