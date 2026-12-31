/**
 * Documentos do abrigo (flag SHELTER_DOCUMENTS_V1): textos que a administração
 * escreve e o público lê, como as regras para adotar e os horários de visita.
 * Os limites são conferidos também em firestore.rules.
 */
import { z } from 'zod';

const BLANK = /\[preencha[^\]]*\]/i;

export const shelterDocumentSchema = z.object({
  title: z.string().trim().min(3, 'Dê um título ao documento.').max(80, 'O título pode ter até 80 letras.'),
  body: z.string().trim().min(20, 'Escreva o texto do documento.').max(10000, 'O texto pode ter até 10 mil letras.'),
  published: z.boolean(),
  for_adopters: z.boolean(),
}).superRefine((doc, ctx) => {
  const blank = doc.published && doc.body.match(BLANK);
  if (blank) ctx.addIssue({ code: 'custom', path: ['body'], message: `Antes de publicar, complete o trecho ${blank[0]}.` });
});

export const EMPTY_DOCUMENT = Object.freeze({ title: '', body: '', published: true, for_adopters: false });

/** Pontos de partida: o abrigo ajusta o texto antes de publicar. */
export const DOCUMENT_TEMPLATES = Object.freeze([
  {
    title: 'Regras para adotar',
    for_adopters: true,
    body: `Para adotar um animal do nosso abrigo, pedimos:

1. Ter 18 anos ou mais.
2. Todas as pessoas da casa estarem de acordo.
3. Casa segura: telas nas janelas para gatos, muro e portão fechados para cachorros.
4. Levar o animal ao veterinário e manter as vacinas em dia.
5. Nunca abandonar nem repassar o animal. Se não puder mais cuidar, fale com a gente.

Depois do pedido, conversamos com você e combinamos os próximos passos.`,
  },
  {
    title: 'Visitas ao abrigo',
    for_adopters: false,
    body: `Recebemos visitas em [preencha: dias e horários].

Antes de vir, mande uma mensagem para combinarmos.

- Crianças entram acompanhadas de uma pessoa adulta.
- Não traga outros animais, para proteger os que ainda estão se vacinando.
- Peça à equipe antes de abrir uma baia ou dar comida.`,
  },
  {
    title: 'Como recebemos doações',
    for_adopters: false,
    body: `O que mais ajuda agora: [preencha: ração, produtos de limpeza, cobertores].

Onde entregar: [preencha: endereço e horário].

- Ração aberta: mande na embalagem original, com a validade visível.
- Remédios: só dentro da validade e com a caixa.
- Cobertores e toalhas: limpos.

Obrigado por ajudar!`,
  },
]);

export const documentPath = (clubId, docId) => `/organizacoes/${clubId}/documentos/${docId}`;

export const sortDocuments = (docs) => [...docs].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
