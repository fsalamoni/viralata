import { describe, expect, it } from 'vitest';
import {
  formatProtocol, newProtocolId, ombudSchema, parseProtocol, sortOmbud,
} from './ombud';

describe('ouvidoria', () => {
  it('protocolo vai e volta, mesmo digitado em minúsculas e com espaços', () => {
    const id = newProtocolId();
    expect(id).toHaveLength(16);
    expect(newProtocolId()).not.toBe(id);
    expect(parseProtocol(` ${formatProtocol(id).toLowerCase().replace('-', ' ')}`)).toBe(id);
    expect(parseProtocol('ABCD')).toBe('');
    expect(parseProtocol('../clubs/x')).toBe('');
  });

  it('identificação é opcional e campo de conta não passa', () => {
    const out = ombudSchema.parse({ kind: 'report', body: 'Portão aberto todas as noites.', user_uid: 'u1' });
    expect(out).toEqual({ kind: 'report', body: 'Portão aberto todas as noites.', contact_name: '', contact: '' });
    expect(ombudSchema.safeParse({ kind: 'report', body: 'curto' }).success).toBe(false);
  });

  it('abertas primeiro, a mais antiga no topo', () => {
    const r = (id, status, at) => ({ id, status, created_at_ms: at });
    expect(sortOmbud([r('c', 'closed', 9), r('b', 'new', 5), r('a', 'analyzing', 1)]).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
});
