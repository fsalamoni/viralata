import { expect, it } from 'vitest';
import { certificateText } from './eventCertificates';

it('o certificado diz quem, o quê, quando e onde', () => {
  const base = { clubName: 'Patinhas', title: 'Mutirão', name: 'Ana', date: new Date(2027, 0, 9, 14).toISOString() };
  expect(certificateText({ ...base, location: 'Praça Central' }))
    .toBe('Patinhas certifica que Ana participou de "Mutirão", em 9 de janeiro de 2027, em Praça Central.');
  expect(certificateText(base)).toMatch(/2027\.$/);
});
