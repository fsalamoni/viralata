import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { notice, publishedTexts } from './noticeTexts';
import groups from './noticeTexts.json';

const dbWith = (data) => ({ collection: () => ({ doc: () => ({ get: async () => ({ exists: Boolean(data), data: () => data }) }) }) });
const TEXTS = { 'aviso.evento.lembrete.titulo': 'Hoje tem {evento}!' };

describe('avisos do servidor', () => {
  it('usa o original e troca as palavras entre chaves', () => {
    expect(notice({}, 'evento.lembrete', { evento: 'Feira', quando: 'hoje' })).toEqual({ title: 'Seu evento está chegando', message: 'Feira, hoje.' });
  });

  it('usa o texto da administração, sem deixar chave desconhecida no aviso', () => {
    expect(notice(TEXTS, 'evento.lembrete', { evento: 'Feira', quando: 'hoje' }).title).toBe('Hoje tem Feira!');
    expect(notice({ 'aviso.evento.lembrete.texto': 'Oi{nome}.' }, 'evento.lembrete').message).toBe('Oi.');
    expect(notice({ 'aviso.evento.lembrete.texto': ' ' }, 'evento.lembrete', { evento: 'Feira', quando: 'hoje' }).message).toBe('Feira, hoje.');
  });

  it('só lê os textos com o recurso ligado, e uma falha não impede o aviso', async () => {
    const appearance = { texts: TEXTS };
    expect(await publishedTexts(dbWith({ feature_flags: { admin_appearance_v1: true }, appearance }))).toEqual(TEXTS);
    expect(await publishedTexts(dbWith({ feature_flags: {}, appearance }))).toEqual({});
    expect(await publishedTexts(dbWith(null))).toEqual({});
    expect(await publishedTexts({ collection: () => { throw new Error('fora do ar'); } })).toEqual({});
  });

  it('todo aviso citado no servidor existe no catálogo', () => {
    const keys = groups.flatMap(([, items]) => items.map(([key]) => key));
    const code = readdirSync(__dirname).filter((f) => /\.c?js$/.test(f) && !f.includes('.test.'))
      .map((f) => readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
    const used = [...code.matchAll(/(?:text: \[|words = \[|notice\([^'\n]*)'([a-z_]+\.[a-z_]+)'/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(12);
    expect(used.filter((k) => !keys.includes(k))).toEqual([]);
  });
});
