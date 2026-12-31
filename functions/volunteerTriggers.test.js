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
  const { statusChangeText } = require('./volunteerTriggers');

  it('fala em português e diz de qual abrigo é', () => {
    const text = statusChangeText({ status: 'active' }, { status: 'paused', status_changed_by: 'admin' }, 'ana', 'Lar Feliz');
    expect(text).toBe('Lar Feliz pausou sua participação como voluntário.');
    expect(statusChangeText({ status: 'active' }, { status: 'blocked' }, 'ana')).toBe('O abrigo suspendeu sua participação como voluntário.');
  });

  it('não avisa a pessoa do que ela mesma fez, nem quando o status não mudou', () => {
    expect(statusChangeText({ status: 'active' }, { status: 'left', status_changed_by: 'ana' }, 'ana')).toBeNull();
    expect(statusChangeText({ status: 'active' }, { status: 'active' }, 'ana')).toBeNull();
    expect(statusChangeText({ status: 'active' }, {}, 'ana')).toBeNull();
    expect(statusChangeText({ status: 'active' }, { status: 'left', deleted_at: 'x' }, 'ana')).toBeNull();
  });
});
