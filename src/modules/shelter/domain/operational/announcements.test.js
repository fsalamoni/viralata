import { describe, expect, it } from 'vitest';
import { announcementSchema, recipientsOf } from './announcements';

describe('comunicado por público', () => {
  const people = { members: ['a', 'b', null], volunteers: ['b', 'c'] };

  it('junta os públicos sem repetir pessoa nem incluir quem envia', () => {
    expect(recipientsOf(people, ['members', 'volunteers'], 'a')).toEqual(['b', 'c']);
    expect(recipientsOf(people, ['adopters'], 'a')).toEqual([]);
  });

  it('exige público e texto', () => {
    const base = { title: 'Mutirão', message: 'Sábado às 9h.', audiences: ['members'] };
    expect(announcementSchema.safeParse(base).success).toBe(true);
    expect(announcementSchema.safeParse({ ...base, audiences: [] }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, audiences: ['todos'] }).success).toBe(false);
    expect(announcementSchema.safeParse({ ...base, message: 'x'.repeat(301) }).success).toBe(false);
  });
});
