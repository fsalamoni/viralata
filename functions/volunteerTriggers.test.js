import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

describe('volunteerTriggers: chave de repetição', () => {
  it('dedupId gera IDs determinísticos', () => {
    const vt = require('./volunteerTriggers');
    const id1 = vt.dedupId('prefix', 'a', 'b');
    const id2 = vt.dedupId('prefix', 'a', 'b');
    expect(id1).toBe(id2);
    expect(id1.startsWith('prefix:')).toBe(true);
  });

  it('dedupId gera IDs diferentes para entradas diferentes', () => {
    const vt = require('./volunteerTriggers');
    const id1 = vt.dedupId('prefix', 'a', 'b');
    const id2 = vt.dedupId('prefix', 'a', 'c');
    expect(id1).not.toBe(id2);
  });

  it('DEDUP_COLLECTION e DLQ_COLLECTION exportados', () => {
    const vt = require('./volunteerTriggers');
    expect(vt.DEDUP_COLLECTION).toBe('notification_dedup');
    expect(vt.DLQ_COLLECTION).toBe('dlq_volunteer_notifications');
  });
});

describe('volunteerTriggers: aviso de status', () => {
  const { shouldTellStatus } = require('./volunteerTriggers');

  it('avisa quando foi o abrigo que mudou', () => {
    expect(shouldTellStatus({ status: 'active' }, { status: 'paused', status_changed_by: 'admin' }, 'ana')).toBe(true);
    expect(shouldTellStatus({ status: 'active' }, { status: 'blocked' }, 'ana')).toBe(true);
  });

  it('não avisa a pessoa do que ela mesma fez, nem quando o status não mudou', () => {
    expect(shouldTellStatus({ status: 'active' }, { status: 'left', status_changed_by: 'ana' }, 'ana')).toBe(false);
    expect(shouldTellStatus({ status: 'active' }, { status: 'active' }, 'ana')).toBe(false);
    expect(shouldTellStatus({ status: 'active' }, {}, 'ana')).toBe(false);
    expect(shouldTellStatus({ status: 'active' }, { status: 'left', deleted_at: 'x' }, 'ana')).toBe(false);
  });
});
