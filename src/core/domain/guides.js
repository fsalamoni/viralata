/**
 * Guia de cada função (flag `role_guides_v1`): o que ela é e três passos para começar.
 * Aparece na Ajuda, separada por função, e uma vez na primeira visita (`RoleIntro`).
 *
 * `sections`: assuntos da Ajuda que interessam a quem tem a função.
 * `to` recebe `{ clubId, communityId }`. Sem o lugar, o passo fica só com o texto.
 */
const panel = (tab) => ({ clubId }) => clubId && `/organizacoes/${clubId}/admin?tab=${tab}`;
const community = (rest) => ({ communityId }) => communityId && `/comunidade/${communityId}${rest}`;

export const GUIDES = Object.freeze([
  {
    id: 'adotar', label: 'Adotar', about: 'Você vê os pets, guarda os que gostou e pede para adotar.', sections: ['comecar', 'adotar', 'conta'],
    steps: [
      { title: 'Procure com calma', text: 'Filtre por espécie, porte e cidade. O coração guarda o pet para depois.', to: () => '/feed', cta: 'Ver pets' },
      { title: 'Peça a adoção', text: 'Na página do pet, responda às perguntas. Quem cuida dele recebe na hora.' },
      { title: 'Acompanhe', text: 'Resposta, conversa e termo ficam em Minhas adoções.', to: () => '/meu-painel', cta: 'Minhas adoções' },
    ],
  },
  {
    id: 'doar', label: 'Anunciar um pet', about: 'Você procura um lar para um pet que está com você, sem ser um abrigo.', sections: ['comecar', 'doar', 'conta'],
    steps: [
      { title: 'Cadastre o pet', text: 'Foto, idade, porte e saúde. Leva poucos minutos.', to: () => '/pets/new', cta: 'Cadastrar pet' },
      { title: 'Converse com quem se interessou', text: 'Pergunte da casa e da rotina antes de decidir.', to: () => '/meus-pets', cta: 'Meus pets' },
      { title: 'Combine a entrega', text: 'Só quando tiver segurança. Nunca cobre pelo pet.' },
    ],
  },
  {
    id: 'voluntario', label: 'Ser voluntário', about: 'Você ajuda abrigos com passeios, transporte, feiras e na rotina.', sections: ['comecar', 'ajudar', 'conta'],
    steps: [
      { title: 'Conte como pode ajudar', text: 'O que sabe fazer e os horários livres. Uma vez só.', to: () => '/voluntarios/seja', cta: 'Quero ajudar' },
      { title: 'Escolha o abrigo', text: 'Dá para ajudar mais de um e pausar quando precisar.' },
      { title: 'Veja sua agenda', text: 'Escalas e tarefas aparecem em Meu voluntariado. O painel do abrigo é só da equipe.', to: () => '/perfil/voluntario', cta: 'Meu voluntariado' },
    ],
  },
  {
    id: 'equipe', label: 'Equipe de abrigo', about: 'Você cuida dos assuntos que a administração do abrigo liberou para você.', sections: ['equipe', 'conta'],
    steps: [
      { title: 'Veja só o que é seu', text: 'O menu mostra os assuntos liberados para você. O que não aparece está com outra pessoa.', to: panel('overview'), cta: 'Abrir o painel' },
      { title: 'Comece pelas tarefas', text: 'O que pedirem a você fica em Tarefas, com o prazo.', to: panel('tasks'), cta: 'Tarefas' },
      { title: 'Saia quando quiser', text: 'Ver página mostra o que o público vê. O seletor no alto leva à sua área.' },
    ],
  },
  {
    // Os passos são os do "Guia do abrigo", que a Ajuda já mostra logo abaixo.
    id: 'abrigo', label: 'Administrar um abrigo', about: 'Você pode tudo no abrigo, inclusive escolher a equipe e o que cada um faz.', sections: ['equipe', 'conta'], steps: [],
  },
  {
    id: 'comunidade', label: 'Participar de comunidade', about: 'Você conversa, responde e confirma presença nos encontros.', sections: ['comunidade', 'conta'],
    steps: [
      { title: 'Encontre a sua', text: 'Procure pela cidade ou use o código que recebeu.', to: () => '/comunidade', cta: 'Ver comunidades' },
      { title: 'Participe', text: 'Leia o mural, entre nas conversas e responda.' },
      { title: 'Confirme presença', text: 'Os encontros aparecem na comunidade e na Minha área.', to: () => '/eventos', cta: 'Ver eventos' },
    ],
  },
  {
    id: 'comunidade-gestao', label: 'Administrar uma comunidade', about: 'Você cuida das pessoas, dos convites, dos eventos e dos dados da comunidade.', sections: ['comunidade', 'conta'],
    steps: [
      { title: 'Chame gente', text: 'Compartilhe o código ou o link em Convites.', to: community('/gestao?tab=convites'), cta: 'Convites' },
      { title: 'Divida o trabalho', text: 'Em Pessoas, diga quem publica no mural e quem cuida dos eventos.', to: community('/gestao'), cta: 'Pessoas' },
      { title: 'Marque um encontro', text: 'Ele aparece na página da comunidade e na agenda de eventos.', to: community('/gestao?tab=eventos'), cta: 'Eventos' },
    ],
  },
]);

export const guideOf = (id) => GUIDES.find((g) => g.id === id);

/** As funções que a pessoa já tem, na ordem da lista. Sem conta, nenhuma. */
export function myGuides({ adopts, hasPets, volunteers, clubs = [], communities = [] } = {}) {
  const has = {
    adotar: adopts,
    doar: hasPets,
    voluntario: volunteers,
    equipe: clubs.some((c) => c.my_role !== 'admin'),
    abrigo: clubs.some((c) => c.my_role === 'admin'),
    comunidade: communities.some((c) => c.my_role !== 'admin'),
    'comunidade-gestao': communities.some((c) => c.my_role === 'admin'),
  };
  return GUIDES.filter((g) => has[g.id]);
}

/** Perguntas de quem trabalha em um lugar. Entram na Ajuda junto com os guias. */
export const ROLE_HELP_SECTIONS = Object.freeze([
  {
    id: 'equipe',
    title: 'Trabalhar em um abrigo',
    items: [
      {
        q: 'Não vejo uma parte do painel. É erro?',
        a: 'Não. Cada pessoa vê só o que foi liberado para ela. Peça a quem administra o abrigo, que muda isso em "Equipe", "Pessoas".',
      },
      {
        q: 'Entrei na equipe e o painel não abre. O que falta?',
        a: 'Falta a administração do abrigo dizer do que você vai cuidar. Até lá, as tarefas que derem a você aparecem na Minha área.',
        to: '/perfil', cta: 'Minha área',
      },
      {
        q: 'Como digo o que cada pessoa pode fazer?',
        a: 'No painel do abrigo, em "Equipe", "Pessoas", toque no nome. Só a administração do abrigo muda isso.',
      },
      {
        q: 'Qual a diferença entre equipe e voluntário?',
        a: 'A equipe usa o painel do abrigo. O voluntário ajuda nas escalas e tarefas, sem entrar no painel. A mesma pessoa pode ser os dois.',
      },
      {
        q: 'Cuido de um abrigo e não quero adotar. Dá para tirar os pets do meu menu?',
        a: 'Dá. Em Preferências, desligue "Quero ver e adotar pets". Seu trabalho no abrigo continua igual, e você liga de novo quando quiser.',
        to: '/preferencias#adocao', cta: 'Preferências',
      },
    ],
  },
  {
    id: 'comunidade',
    title: 'Comunidades',
    items: [
      {
        q: 'O que é uma comunidade?',
        a: 'Um grupo de pessoas que se ajudam, como vizinhos ou quem resgata em um bairro. Ela tem mural, conversas e encontros. Não é um abrigo e não cuida de pets em nome próprio.',
        to: '/comunidade', cta: 'Ver comunidades',
      },
      {
        q: 'Participo e não consigo publicar no mural. Por quê?',
        a: 'O mural é de quem a administração liberou. Em "Conversas", qualquer participante pode abrir um assunto e responder.',
      },
      {
        q: 'Como saio de uma comunidade?',
        a: 'Na página dela, toque em "Sair". Você pode voltar quando quiser.',
      },
    ],
  },
]);
