/**
 * Ajuda: perguntas frequentes e guia do abrigo por passos.
 * Flag HELP_CENTER_V1. Cada resposta leva à tela onde a coisa é feita.
 * Mudou um caminho no app? Atualizar aqui também.
 */
import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, LifeBuoy, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Seo from '@/components/Seo';
import InstallAppButton from '@/components/InstallAppButton';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useRoles } from '@/core/hooks/useRoles';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useMyClubs } from '@/modules/organizations/hooks/useClubs';
import { useSiteText } from '@/core/lib/appearanceStore';

const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Pergunta, resposta e, quando existe, a tela que resolve. */
export const HELP_SECTIONS = [
  {
    id: 'comecar',
    title: 'Começar',
    items: [
      {
        q: 'Preciso de conta para usar a Viralata?',
        a: 'Para ver animais, abrigos, feiras de adoção e o mercado, não. Para pedir uma adoção, conversar ou comprar, entre com a sua conta Google.',
        to: '/login', cta: 'Entrar',
      },
      {
        q: 'Quero adotar e também cuido de um abrigo. Preciso de duas contas?',
        a: 'Não. A mesma conta serve para tudo. Troque de acesso no alto da tela, à esquerda do sino.',
        to: '/acesso', cta: 'Escolher acesso',
      },
      {
        q: 'Dá para ter a Viralata como aplicativo no celular?',
        a: 'Dá, sem passar por loja de aplicativos. O ícone vai para a tela inicial e o site abre em tela cheia.',
        install: true,
      },
    ],
  },
  {
    id: 'adotar',
    title: 'Adotar',
    items: [
      {
        q: 'Como peço a adoção de um animal?',
        a: 'Abra a página do animal, toque em "Quero adotar" e responda às perguntas. O abrigo recebe o pedido na hora e entra em contato por ali mesmo.',
        to: '/feed', cta: 'Ver animais',
      },
      {
        q: 'Onde acompanho meu pedido?',
        a: 'Em "Minhas adoções", no menu da sua conta. Você recebe um aviso a cada resposta do abrigo, e a conversa, o termo e o acompanhamento ficam no mesmo lugar.',
        to: '/meu-painel', cta: 'Minhas adoções',
      },
      {
        q: 'Quanto tempo o abrigo leva para responder?',
        a: 'Cada abrigo tem seu ritmo, e muitos são tocados por voluntários. Se demorar, escreva para o abrigo pela conversa do pedido.',
      },
      {
        q: 'Não achei o animal que procuro. E agora?',
        a: 'Ligue o radar. Ele compara cada animal novo do seu estado com a sua casa, rotina e família e avisa quando combina.',
        to: '/radar', cta: 'Ligar o radar',
      },
      {
        q: 'Adotei e não deu certo. O que eu faço?',
        a: 'Fale com o abrigo pela conversa da adoção. É ele quem recebe o animal de volta e registra a devolução. Nunca abandone nem repasse o animal por conta própria.',
        to: '/meu-painel', cta: 'Minhas adoções',
      },
    ],
  },
  {
    id: 'doar',
    title: 'Encontrar um lar para um animal',
    items: [
      {
        q: 'Resgatei um animal e não sou abrigo. Posso anunciar?',
        a: 'Pode. Cadastre com foto, idade, porte e saúde. Os interessados aparecem em "Meus pets" e você escolhe com quem conversar.',
        to: '/pets/new', cta: 'Cadastrar animal',
      },
      {
        q: 'Anunciei por conta própria e depois cadastrei meu abrigo. Preciso anunciar de novo?',
        a: 'Não. Abra o animal em "Meus pets" e toque em "Passar para o abrigo". Os interessados e o histórico vão junto.',
        to: '/meus-pets', cta: 'Meus pets',
      },
      {
        q: 'Como sei se a pessoa vai cuidar bem?',
        a: 'Converse antes, pergunte sobre a casa e a rotina e, se puder, leve o animal até lá. Combine a entrega só quando tiver segurança.',
        to: '/meus-pets', cta: 'Meus pets',
      },
    ],
  },
  {
    id: 'ajudar',
    title: 'Ajudar',
    items: [
      {
        q: 'O que é lar temporário?',
        a: 'Você cuida de um animal na sua casa até ele ser adotado, com o apoio do abrigo. Inscreva-se, escolha o abrigo e ele propõe um animal e as datas.',
        to: '/lares-temporarios', cta: 'Como funciona',
      },
      {
        q: 'Já sou lar temporário. Onde registro como o animal está?',
        a: 'No seu perfil, em "Lares temporários". Ali você também pede ajuda e combina a devolução.',
        to: '/perfil#lares-temporarios', cta: 'Meus lares temporários',
      },
      {
        q: 'Como viro voluntário?',
        a: 'Faça seu cadastro uma vez, com o que sabe fazer e os horários livres. Os abrigos da sua região podem chamar você.',
        to: '/voluntarios/seja', cta: 'Quero ser voluntário',
      },
      {
        q: 'Comprei na loja de um abrigo. Como pago?',
        a: 'Primeiro o abrigo confirma o pedido e você recebe um aviso. A chave Pix e o contato dele aparecem em "Minhas compras", e o dinheiro vai direto para ele.',
        to: '/meus-pedidos', cta: 'Minhas compras',
      },
      {
        q: 'Doei para um abrigo. Como ele fica sabendo?',
        a: 'Na página do abrigo, em "Doações", toque em "Já doei, enviar comprovante". Você recebe um aviso quando o abrigo confirmar que chegou.',
        to: '/organizacoes', cta: 'Ver abrigos',
      },
      {
        q: 'Entrei na equipe de um abrigo. Como saio?',
        a: 'Na página do abrigo, em "Equipe", toque em "Sair da equipe". Quem é a única pessoa na administração precisa passar a função a alguém antes.',
        to: '/organizacoes', cta: 'Meus abrigos',
      },
    ],
  },
  {
    id: 'conta',
    title: 'Conta e segurança',
    items: [
      {
        q: 'Quem vê meu telefone e meu e-mail?',
        a: 'Só quem precisa: o abrigo que recebeu o seu pedido e a administração da Viralata. Para as outras pessoas aparecem nome, foto e cidade.',
        to: '/perfil', cta: 'Ver meu perfil',
      },
      {
        q: 'Como falo com um abrigo ou com quem cuida do animal?',
        a: 'Na página do abrigo ou do animal, toque em "Conversar". Todas as conversas ficam juntas em "Conversas", no menu.',
        to: '/chat', cta: 'Minhas conversas',
      },
      {
        q: 'Como escolho os avisos que recebo?',
        a: 'O sino mostra tudo. Em "Preferências e conta" você escolhe o que também chega por e-mail e no celular.',
        to: '/preferencias#avisos', cta: 'Escolher avisos',
      },
      {
        q: 'Como baixo meus dados ou excluo a conta?',
        a: 'Os dois botões ficam no fim de "Preferências e conta". A exclusão não pode ser desfeita.',
        to: '/preferencias#excluir-conta', cta: 'Abrir',
      },
      {
        q: 'Vi maus-tratos, golpe ou um anúncio falso. Como aviso?',
        a: 'Em anúncios e publicações, toque em "Denunciar" (a bandeirinha). Para maus-tratos, envie uma denúncia com o máximo de detalhes. Se houver animal em risco agora, ligue também para a polícia, no 190. Desconfie de quem pede dinheiro adiantado para entregar um animal.',
        to: '/denuncias/nova', cta: 'Fazer denúncia',
      },
    ],
  },
];

/** Passos do abrigo. `tab` abre a aba certa no painel de quem já tem abrigo. */
export const SHELTER_STEPS = [
  { title: 'Cadastre o abrigo', text: 'Nome, cidade e uma foto bastam para começar. O resto pode vir depois.' },
  { title: 'Complete a página pública', text: 'Descrição, contato e chave Pix. É o que as pessoas veem antes de adotar ou doar.', tab: 'general', cta: 'Dados do abrigo' },
  { title: 'Cadastre os animais', text: 'Boas fotos e informação de saúde fazem a adoção andar mais rápido.', tab: 'animals', cta: 'Animais' },
  { title: 'Chame a equipe', text: 'Envie o código de convite e escolha o que cada pessoa pode fazer.', tab: 'team', cta: 'Equipe' },
  { title: 'Responda aos pedidos de adoção', text: 'Leia as respostas, converse, faça o termo e acompanhe depois da entrega, tudo no pedido.', tab: 'applications', cta: 'Pedidos' },
  { title: 'Organize o dia a dia', text: 'Tarefas da equipe, lares temporários e voluntários ficam ligados a cada animal.', tab: 'tasks', cta: 'Tarefas' },
  { title: 'Divulgue', text: 'Publique no mural, marque feiras de adoção e abra campanhas de doação.', tab: 'feed', cta: 'Mural' },
  { title: 'Preste contas', text: 'Registre entradas e saídas. Transparência traz mais doações.', tab: 'finance', cta: 'Prestação de contas' },
];

export function searchHelp(term) {
  const words = normalize(term).split(/\s+/).filter(Boolean);
  if (words.length === 0) return HELP_SECTIONS;
  return HELP_SECTIONS
    .map((s) => ({ ...s, items: s.items.filter((i) => words.every((w) => normalize(`${s.title} ${i.q} ${i.a}`).includes(w))) }))
    .filter((s) => s.items.length > 0);
}

export default function Help() {
  const t = useSiteText();
  const { canCreate } = useRoles();
  const enabled = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const { data: clubs = [] } = useMyClubs();
  const [term, setTerm] = useState('');
  const pageClass = useArenaPageClasses('arena-page mx-auto max-w-3xl space-y-8 px-5 py-6 pb-12');
  if (!enabled) return <Navigate to="/" replace />;

  const sections = searchHelp(term);
  const searching = term.trim() !== '';
  const clubId = clubs[0]?.id;

  return (
    <div className={pageClass}>
      <Seo title="Ajuda — Viralata" description="Como adotar, ser lar temporário, ajudar um abrigo e cuidar da sua conta na Viralata." />
      <header className="space-y-4">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-foreground">
          <LifeBuoy className="h-6 w-6 text-primary" aria-hidden="true" /> {t('ajuda.titulo')}
        </h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Escreva sua dúvida, como lar temporário"
            aria-label="Buscar na ajuda"
            className="pl-9"
          />
        </div>
        {!searching && (
          <nav className="flex flex-wrap gap-2" aria-label="Assuntos">
            {[...HELP_SECTIONS, { id: 'abrigo', title: 'Guia do abrigo' }].map((s) => (
              <Button key={s.id} asChild size="sm" variant="outline"><a href={`#${s.id}`}>{s.title}</a></Button>
            ))}
          </nav>
        )}
      </header>

      {sections.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground" role="status">
          Nada encontrado. Tente com outras palavras.
        </p>
      )}

      {sections.map((section) => (
        <section key={section.id} id={section.id} className="scroll-mt-24 space-y-3">
          <h2 className="text-lg font-bold text-foreground">{section.title}</h2>
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {section.items.map((item) => (
              <details key={item.q} className="group px-4" open={searching}>
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 font-medium text-foreground [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="space-y-3 pb-4 text-sm leading-relaxed text-muted-foreground">
                  <p>{item.a}</p>
                  {item.to && <GoTo to={item.to}>{item.cta}</GoTo>}
                  {item.install && <InstallAppButton size="sm" />}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}

      {!searching && (
        <section id="abrigo" className="scroll-mt-24 space-y-3">
          <h2 className="text-lg font-bold text-foreground">Guia do abrigo</h2>
          <p className="text-sm text-muted-foreground">Do cadastro à primeira adoção, nesta ordem.</p>
          <ol className="space-y-3">
            {SHELTER_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-3 rounded-xl border border-border bg-card p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary" aria-hidden="true">{index + 1}</span>
                <div className="min-w-0 space-y-2">
                  <h3 className="font-semibold text-foreground">{step.title}</h3>
                  <p className="text-sm text-muted-foreground">{step.text}</p>
                  {!step.tab && !clubId && canCreate.clubs && <GoTo to="/organizacoes/criar">Cadastrar abrigo</GoTo>}
                  {step.tab && clubId && <GoTo to={`/organizacoes/${clubId}/admin?tab=${step.tab}`}>{step.cta}</GoTo>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function GoTo({ to, children }) {
  return (
    <Button asChild size="sm" variant="outline">
      <Link to={to}>{children} <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" /></Link>
    </Button>
  );
}
