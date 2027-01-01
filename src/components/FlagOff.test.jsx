import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import FlagOff from './FlagOff';

const flags = vi.hoisted(() => ({ isLoading: true }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlags: () => flags }));

const open = () => render(
  <MemoryRouter initialEntries={['/ajuda']}>
    <Routes><Route path="/" element={<p>início</p>} /><Route path="/ajuda" element={<FlagOff to="/" />} /></Routes>
  </MemoryRouter>,
);

it('só leva a outra página depois de saber que o recurso está desligado', () => {
  const view = open();
  expect(screen.queryByText('início')).toBeNull();
  view.unmount();
  flags.isLoading = false;
  open();
  expect(screen.getByText('início')).toBeTruthy();
});
