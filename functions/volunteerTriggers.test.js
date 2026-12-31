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
