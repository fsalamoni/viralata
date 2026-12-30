/**
 * TASK-982: o banco da Viralata é o nomeado `viralata`. `getFirestore()` ou
 * `admin.firestore()` sem id apontam para `(default)` sem dar erro.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const SEM_ID = /getFirestore\(\s*\)|admin\.firestore\(\s*\)|databases\/\(default\)/;

function arquivos(dir) {
  return readdirSync(path.join(ROOT, dir), { recursive: true })
    .map((f) => path.join(dir, String(f)))
    .filter((f) => /\.(js|jsx|cjs|mjs)$/.test(f) && !/node_modules|\.test\.|__mocks__/.test(f));
}

describe('id do banco Firestore', () => {
  it('nenhuma chamada usa o banco (default)', () => {
    const errados = ['functions', 'src', 'scripts']
      .flatMap(arquivos)
      .filter((f) => SEM_ID.test(readFileSync(path.join(ROOT, f), 'utf8')));
    expect(errados).toEqual([]);
  });
});
