import { afterEach, describe, expect, it, vi } from 'vitest';

import { captureError } from './errorTracker.js';

describe('captureError sem Sentry', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([new Error('falhou'), 'texto solto'])('registra no console e não quebra: %s', (error) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    captureError(error, { source: 'teste' });
    expect(log).toHaveBeenCalledWith('[errorTracker]', error, { source: 'teste' });
  });
});
