/**
 * O deploy envia só a pasta `functions/`. Um require que saia dela funciona no
 * repositório, mas derruba TODAS as funções ao iniciar em produção
 * (foi o caso de `require('../package.json')` no healthCheck).
 */
import { it, expect } from 'vitest';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

it('index.js carrega com a pasta functions isolada do repositório', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'viralata-fn-'));
  try {
    cpSync(__dirname, dir, {
      recursive: true,
      filter: (src) => path.basename(src) !== 'node_modules',
    });
    symlinkSync(path.join(__dirname, 'node_modules'), path.join(dir, 'node_modules'), 'dir');
    const r = spawnSync(process.execPath, ['-e', "require('./index.js')"], {
      cwd: dir,
      encoding: 'utf8',
    });
    expect(r.stderr).not.toMatch(/Cannot find module/);
    expect(r.status).toBe(0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 60000);
