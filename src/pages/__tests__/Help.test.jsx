import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HELP_SECTIONS, searchHelp } from '../Help';

describe('Ajuda', () => {
  it('acha a resposta mesmo sem acento e com maiúscula', () => {
    const found = searchHelp('LAR temporario').flatMap((s) => s.items.map((i) => i.q));
    expect(found).toContain('O que é lar temporário?');
    expect(searchHelp('xyzxyz')).toEqual([]);
    expect(searchHelp('  ')).toBe(HELP_SECTIONS);
  });

  it('todo atalho leva a uma página que existe', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    const links = HELP_SECTIONS.flatMap((s) => s.items).filter((i) => i.to).map((i) => i.to.split('#')[0]);
    links.forEach((to) => expect(app).toContain(`path="${to}"`));
  });
});
