import { describe, expect, it } from 'vitest';
import { DOCUMENT_TEMPLATES, EMPTY_DOCUMENT, shelterDocumentSchema, sortDocuments } from './shelterDocuments';

const parse = (doc) => shelterDocumentSchema.safeParse({ ...EMPTY_DOCUMENT, ...doc });

describe('documentos do abrigo', () => {
  it('não publica modelo com trecho por preencher, mas guarda como rascunho', () => {
    const visits = DOCUMENT_TEMPLATES.find((t) => t.title === 'Visitas ao abrigo');
    const published = parse(visits);
    expect(published.success).toBe(false);
    expect(published.error.issues[0].message).toContain('[preencha: dias e horários]');
    expect(parse({ ...visits, published: false }).success).toBe(true);
  });

  it('o modelo de regras para adotar já sai pronto', () => {
    const [rules] = DOCUMENT_TEMPLATES;
    expect(parse(rules).success).toBe(true);
    expect(rules.for_adopters).toBe(true);
  });

  it('exige título e texto', () => {
    expect(parse({ title: '  ', body: 'Um texto com mais de vinte letras.' }).success).toBe(false);
    expect(parse({ title: 'Visitas', body: 'curto' }).success).toBe(false);
  });

  it('ordena pelo título, com acento no lugar certo', () => {
    expect(sortDocuments([{ title: 'Visitas' }, { title: 'Água' }, { title: 'Doações' }]).map((d) => d.title))
      .toEqual(['Água', 'Doações', 'Visitas']);
  });
});
