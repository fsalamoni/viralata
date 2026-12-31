import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { metaForPath, injectMeta, buildSitemap, siteOf } from './pageMetaCore.cjs';
import { memoryDb } from './__mocks__/memoryDb.cjs';

const html = readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const db = memoryDb({
  'pets/p1': { name: 'Mel "$&" <b>', species: 'dog', city: 'Porto Alegre', status: 'available', description: 'Dócil.', photos: [{ url: 'https://fotos.example/mel.jpg' }] },
  'pets/p2': { name: 'Rex', status: 'adopted' },
  'clubs/c1': { name: 'Abrigo Sol', directory_status: 'active' },
  'clubs/c2': { name: 'Oculto', directory_status: 'suspended' },
});

describe('etiquetas de link por página', () => {
  it('pet: título, foto e endereço certos, sem quebrar o HTML nem perder o app', async () => {
    const out = injectMeta(html, await metaForPath(db, '/pet/p1'));
    expect(out).toContain('para adoção em Porto Alegre · Viralata</title>');
    expect(out).toContain('content="https://fotos.example/mel.jpg"');
    expect(out).toContain('href="https://viralata.web.app/pet/p1"');
    expect(out).not.toContain('<b>');
    expect(out).toContain('$&#38;');
    expect(out.match(/<title>/g)).toHaveLength(1);
    expect(out.match(/name="description"/g)).toHaveLength(1);
    expect(out).toContain('id="root"');
    expect(out).toContain('type="module"');
  });

  it('pet adotado não vai para o Google; abrigo usa o ícone quando não tem logo', async () => {
    expect(injectMeta(html, await metaForPath(db, '/pet/p2'))).toContain('noindex');
    expect(injectMeta(html, await metaForPath(db, '/organizacoes/c1'))).toContain('https://viralata.web.app/pwa-512.png');
  });

  it('página sem dados públicos sai igual ao site', async () => {
    for (const p of ['/pet/nada', '/organizacoes/c2', '/organizacoes/hub', '/constructor/x', '/pet/a/b']) {
      expect(injectMeta(html, await metaForPath(db, p))).toBe(html);
    }
  });

  it('mapa do site só com pets disponíveis e abrigos visíveis', async () => {
    const xml = await buildSitemap(db);
    expect(xml.match(/<loc>[^<]*/g)).toEqual(['<loc>https://viralata.web.app/pet/p1', '<loc>https://viralata.web.app/organizacoes/c1']);
  });

  it('só busca o HTML no próprio site', () => {
    expect(siteOf('viralata--pr270-abc.web.app')).toBe('https://viralata--pr270-abc.web.app');
    for (const h of ['golpe.example', 'viralata.web.app.golpe.example', undefined]) expect(siteOf(h)).toBe('https://viralata.web.app');
  });
});
