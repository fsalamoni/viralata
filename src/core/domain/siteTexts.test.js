import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ORDER_STATUS } from '@/modules/shelter/domain/store/products';
import { NOTICE_TEXTS, SITE_TEXTS, SITE_TEXT_DEFAULT, noticeFields, unknownFields } from './siteTexts';

const ALL = [...SITE_TEXTS, ...NOTICE_TEXTS].flatMap(([, , items]) => items);

describe('catálogo de textos', () => {
  it('não repete chave e nenhum original passa do próprio limite', () => {
    expect(new Set(ALL.map(([key]) => key)).size).toBe(ALL.length);
    expect(ALL.filter(([, , text, max]) => text.length > max)).toEqual([]);
  });

  it('todo aviso enviado pelo site existe no catálogo', () => {
    const code = readdirSync('src', { recursive: true }).filter((f) => /Service\.js$/.test(f)).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');
    const used = [...code.matchAll(/'((?:adocao|conversa|interesse|depois|lar|feira|equipe|doacao|padrinho|loja|evento)\.[a-z_]+)'/g)].map((m) => m[1]);
    // As chaves montadas com a situação não aparecem por extenso.
    const built = [
      ...['under_review', 'approved', 'rejected', 'adoption_completed', 'cancelled'].map((s) => `adocao.${s}`),
      ...Object.values(ORDER_STATUS).filter((s) => s !== 'pending').map((s) => `loja.${s}`), 'loja.pickup',
      ...['paused', 'active', 'left'].map((s) => `voluntario.proprio_${s}`),
    ];
    expect(used.length).toBeGreaterThan(35);
    expect([...used, ...built].filter((k) => !SITE_TEXT_DEFAULT[`aviso.${k}.titulo`] || !SITE_TEXT_DEFAULT[`aviso.${k}.texto`])).toEqual([]);
  });

  it('diz quais palavras cada aviso troca e aponta as que não existem', () => {
    expect(noticeFields('aviso.lar.prazo.titulo')).toEqual(['pet', 'data', 'motivo']);
    expect(unknownFields('aviso.lar.prazo.texto', 'Até {data}, {nome}')).toEqual(['nome']);
  });
});
