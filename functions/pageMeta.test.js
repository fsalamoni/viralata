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
  'clubs/c1/store_products/s1': { name: 'Caneca', status: 'active', images: [{ type: 'video', url: 'https://f.example/v.mp4' }, { type: 'image', url: 'https://f.example/caneca.jpg' }] },
  'clubs/c1/store_products/s2': { name: 'Pausado', status: 'paused' },
  'clubs/c1/documents/d1': { title: 'Regras de adoção', body: 'Leia antes de adotar um pet.', published: true },
  'clubs/c1/documents/d2': { title: 'Rascunho', body: 'Ainda não.', published: false },
  'clubs/c2/documents/d3': { title: 'Oculto', body: 'Abrigo suspenso.', published: true },
  'exhibitions_public/f1': { title: 'Feira da Praça', status: 'scheduled', datetime_start: '2027-01-09T12:00:00.000Z', location: 'Praça XV', shelter_name: 'Abrigo Sol', cover_url: 'https://f.example/feira.jpg' },
  'communities/m1': { name: 'Protetores', visibility: 'public' },
  'communities/m2': { name: 'Fechada', visibility: 'hidden' },
  'community_events/e1': { community_id: 'm1', title: 'Mutirão', starts_at: '2027-01-10T13:00:00.000Z', location: 'Centro' },
  'community_events/e2': { community_id: 'm2', title: 'Reunião fechada' },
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

  it('feira, evento, comunidade, documento, produto e doação têm prévia própria', async () => {
    const page = async (p, query) => injectMeta(html, await metaForPath(db, p, query));
    const fair = await page('/vitrines/f1');
    expect(fair).toContain('<title>Feira da Praça · Viralata</title>');
    expect(fair).toMatch(/09\/01, 09:00, Praça XV\. Organizada por Abrigo Sol\./);
    expect(fair).toContain('content="https://f.example/feira.jpg"');
    expect(await page('/comunidade/m1')).toContain('<title>Protetores · Viralata</title>');
    expect(await page('/comunidade/m1/eventos/e1')).toContain('<title>Mutirão · Viralata</title>');
    expect(await page('/organizacoes/c1/documentos/d1')).toContain('<title>Regras de adoção · Abrigo Sol</title>');
    const product = await page('/organizacoes/c1', { tab: 'store', produto: 's1' });
    expect(product).toContain('<title>Caneca · Abrigo Sol</title>');
    expect(product).toContain('content="https://f.example/caneca.jpg"');
    expect(product).toContain('/organizacoes/c1?tab=store&#38;produto=s1');
    expect(await page('/organizacoes/c1', { tab: 'donations' })).toContain('<title>Ajude Abrigo Sol · Viralata</title>');
    for (const produto of ['s2', 'nada', '../x', ['s1']]) {
      expect(await page('/organizacoes/c1', { tab: 'store', produto })).toContain('<title>Abrigo Sol · Viralata</title>');
    }
  });

  it('página sem dados públicos sai igual ao site', async () => {
    for (const p of ['/pet/nada', '/organizacoes/c2', '/organizacoes/hub', '/constructor/x', '/pet/a/b', '/comunidade/criar', '/comunidade/m2', '/comunidade/m2/eventos/e2',
      '/comunidade/m1/eventos/e2', '/organizacoes/c1/documentos/d2', '/organizacoes/c2/documentos/d3', '/vitrines/nada']) {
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
