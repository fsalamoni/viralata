import noticeTexts from '../../../functions/noticeTexts.json';

/**
 * Textos que a administração pode trocar em Aparência e textos, por página.
 * Cada item: [chave, o que é, texto padrão, tamanho máximo]. Com mais de 90
 * caracteres, o campo abre em várias linhas. A tela usa `useSiteText`.
 */
export const SITE_TEXTS = Object.freeze([
  ['Página inicial', '/?previa=1', [
    ['home.titulo', 'Frase de abertura', 'Adoção responsável começa aqui.', 80],
    ['home.frase', 'Explicação', 'Conheça pets que precisam de uma família, peça para adotar e converse com quem cuida deles. É gratuito.', 220],
    ['home.botao_pets', 'Botão principal', 'Ver pets para adoção', 40],
    ['home.botao_abrigos', 'Segundo botão', 'Conhecer abrigos', 40],
    ['home.pets', 'Título dos pets', 'Esperando por um lar', 60],
    ['home.funcoes', 'Título das outras funções', 'O que mais você quer fazer?', 60],
    ['home.feiras', 'Título das feiras', 'Próximas feiras de adoção', 60],
    ['home.passos', 'Título dos passos', 'Como funciona a adoção', 60],
    ['home.passo1', 'Passo 1', 'Encontre', 40],
    ['home.passo1_frase', 'Passo 1, explicação', 'Veja os pets disponíveis e filtre por espécie, porte, idade e cidade.', 160],
    ['home.passo2', 'Passo 2', 'Peça para adotar', 40],
    ['home.passo2_frase', 'Passo 2, explicação', 'Preencha o pedido e assine o termo pelo próprio site.', 160],
    ['home.passo3', 'Passo 3', 'Converse', 40],
    ['home.passo3_frase', 'Passo 3, explicação', 'O abrigo ou responsável analisa, conversa com você e combina a entrega.', 160],
    ['home.passo4', 'Passo 4', 'Leve para casa', 40],
    ['home.passo4_frase', 'Passo 4, explicação', 'Depois da entrega, você conta ao abrigo como está a adaptação.', 160],
  ]],
  ['Entrada', '/login?previa=1', [
    ['entrar.titulo', 'Título', 'Entrar no Viralata', 60],
    ['entrar.frase', 'Explicação', 'Use sua conta Google. Se for a primeira vez, a conta é criada na hora, sem custo.', 200],
    ['acesso.titulo', 'Pergunta de quem acabou de entrar', 'O que você quer fazer?', 60],
    ['acesso.frase', 'Explicação da pergunta', 'Dá para mudar ou somar outros acessos depois.', 160],
  ]],
  ['Funções', '/acesso', [
    ['funcao.adopter', 'Adotar / Ajudar', 'Adotar / Ajudar', 40],
    ['funcao.adopter_frase', 'Adotar / Ajudar, explicação', 'Encontre seu novo melhor amigo ou apoie a causa animal', 120],
    ['funcao.donor', 'Doar um pet', 'Doar um pet', 40],
    ['funcao.donor_frase', 'Doar um pet, explicação', 'Encontre um lar amoroso para o pet que você cuida', 120],
    ['funcao.shelter_staff', 'Meu abrigo', 'Meu abrigo', 40],
    ['funcao.shelter_staff_frase', 'Meu abrigo, explicação', 'Gerencie seu abrigo, equipe, pets, finanças e mais', 120],
    ['funcao.community_staff', 'Minha comunidade', 'Minha comunidade', 40],
    ['funcao.community_staff_frase', 'Minha comunidade, explicação', 'Gerencie sua comunidade, mural, fórum e eventos', 120],
    ['funcao.volunteer', 'Ser voluntário', 'Ser voluntário', 40],
    ['funcao.volunteer_frase', 'Ser voluntário, explicação', 'Ajude abrigos com seu tempo e suas habilidades', 120],
  ]],
  ['Pets', '/feed', [
    ['pets.titulo', 'Título (o primeiro nome da pessoa entra depois)', 'Encontre seu novo melhor amigo', 60],
    ['pets.frase', 'Explicação', 'Conheça um pet de cada vez ou veja a lista completa logo abaixo.', 320],
    ['pets.botao_topo', 'Botão de cadastrar pet, no alto do site', '+ Cadastrar Pet', 48],
    ['pets.botao_celular', 'Botão de cadastrar pet, na barra do celular', 'Cadastrar', 24],
    ['pets.cadastrar', 'Título do cadastro', 'Cadastrar pet para adoção', 60],
    ['pets.cadastrar_frase', 'Explicação do cadastro', 'Leva menos de 2 minutos. Capriche nas fotos e na descrição: elas ajudam a encontrar o lar certo.', 200],
    ['radar.titulo', 'Título do radar', 'Radar de pets', 60],
    ['radar.frase', 'Explicação do radar', 'Um aviso no sino quando entrar, no seu estado, um pet que combina com você.', 200],
  ]],
  ['Abrigos', '/organizacoes', [
    ['abrigos.titulo', 'Título', 'Abrigos', 60],
    ['abrigos.frase', 'Explicação', 'Conheça quem cuida dos animais, adote, doe ou seja voluntário.', 200],
    ['abrigos.cadastrar', 'Título do cadastro', 'Cadastrar abrigo', 60],
    ['abrigos.cadastrar_frase', 'Explicação do cadastro', 'Você será o administrador do abrigo e poderá convidar sua equipe por meio de um código exclusivo.', 220],
  ]],
  ['Comunidades', '/comunidade', [
    ['comunidades.titulo', 'Título', 'Comunidades', 60],
    ['comunidades.frase', 'Explicação', 'Grupos por cidade ou por causa, com avisos, conversas e eventos.', 200],
    ['comunidades.criar', 'Título da criação', 'Criar comunidade', 60],
    ['comunidades.criar_frase', 'Explicação da criação', 'Um lugar para avisos, conversas e eventos de uma cidade, um bairro ou uma causa. Dá para mudar tudo depois.', 220],
  ]],
  ['Eventos e mural', '/eventos', [
    ['eventos.titulo', 'Título dos eventos', 'Eventos', 60],
    ['eventos.frase', 'Explicação dos eventos', 'Feiras de adoção e encontros de quem cuida de animais.', 200],
    ['mural.titulo', 'Título do mural', 'Mural', 60],
    ['mural.frase', 'Explicação do mural', 'Novidades dos abrigos e das comunidades.', 200],
  ]],
  ['Voluntariado', '/voluntarios', [
    ['voluntarios.titulo', 'Título', 'Seja voluntário', 60],
    ['voluntarios.frase', 'Explicação', 'Ajude um abrigo de animais perto de você, no dia e do jeito que puder.', 200],
    ['lares.titulo', 'Título dos lares temporários', 'Seja lar temporário', 60],
    ['lares.frase', 'Explicação dos lares temporários', 'Acolha um pet por um tempo, até ele encontrar uma família.', 200],
  ]],
  ['Mercado, denúncia e ajuda', '/mercado', [
    ['mercado.titulo', 'Título do mercado', 'Mercado', 60],
    ['mercado.frase', 'Explicação do mercado', 'Produtos das lojas dos abrigos. O dinheiro vai direto para quem cuida dos animais.', 200],
    ['denuncia.titulo', 'Título da denúncia', 'Denunciar maus-tratos', 60],
    ['denuncia.frase', 'Explicação da denúncia', 'Conte o que viu. No fim, você recebe um documento pronto para levar à delegacia.', 200],
    ['ajuda.titulo', 'Título da ajuda', 'Como podemos ajudar?', 60],
  ]],
]);

/**
 * Avisos automáticos do sino, no mesmo formato. O catálogo mora em `functions/`
 * porque os lembretes saem do servidor e o deploy das functions só leva essa pasta.
 * As palavras entre chaves são trocadas na hora do envio.
 */
export const NOTICE_TEXTS = Object.freeze(noticeTexts.map(([group, items]) => [group, null, items.flatMap(([key, label, title, message]) => [
  [`aviso.${key}.titulo`, label, title, 140],
  [`aviso.${key}.texto`, `${label}, texto`, message, 300],
])]));

const FIELD = /\{(\w+)\}/g;
/** O que dá para usar em cada aviso: os campos do título e do texto originais. */
const NOTICE_FIELDS = Object.fromEntries(noticeTexts.flatMap(([, items]) => items.map(([key, , title, message]) => (
  [key, [...new Set([...`${title} ${message}`.matchAll(FIELD)].map((m) => m[1]))]]
))));
export const noticeFields = (textKey) => NOTICE_FIELDS[textKey.replace(/^aviso\.|\.(titulo|texto)$/g, '')] || [];
/** Palavras entre chaves que não existem nesse aviso: sumiriam no envio. */
export const unknownFields = (textKey, text) => (
  [...text.matchAll(FIELD)].map((m) => m[1]).filter((f) => !noticeFields(textKey).includes(f))
);
export const fillFields = (text, values) => text.replace(FIELD, (_, field) => values[field] ?? '');

const ALL = [...SITE_TEXTS, ...NOTICE_TEXTS].flatMap(([, , items]) => items);
export const SITE_TEXT_DEFAULT = Object.freeze(Object.fromEntries(ALL.map(([key, , text]) => [key, text])));
export const SITE_TEXT_LIMIT = Object.freeze(Object.fromEntries(ALL.map(([key, , , max]) => [key, max])));
