import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

let records;
vi.mock('../hooks/usePetHealthRecords', () => ({ usePetHealthRecords: () => ({ data: records }) }));
vi.mock('../services/petHealthRecordsService', () => ({ HEALTH_RECORD_TYPE_LABELS: { vaccine: 'Vacina' } }));

import PublicHealthRecord from './PublicHealthRecord';

it('mostra o que o abrigo registrou, com a data do dia certo', () => {
  // Os mesmos campos que PetHealthRecordForm grava.
  records = [{ id: '1', type: 'vaccine', name: 'V10', dose: '1ª dose', application_date: '2026-05-15', vet_name: 'Fulana', notes: 'uso interno' }];
  const { container } = render(<PublicHealthRecord petId="p" />);
  expect(container.textContent).toContain('V10');
  expect(container.textContent).toContain('15/05/2026');
  expect(container.textContent).not.toMatch(/Fulana|uso interno/);
});

it('não ocupa lugar sem registro, nem com dose só agendada', () => {
  records = [{ id: '1', type: 'vaccine', name: 'V10', application_date: '2027-05-15', scheduled_for: '2027-05-15' }];
  const { container } = render(<PublicHealthRecord petId="p" />);
  expect(container.innerHTML).toBe('');
});
