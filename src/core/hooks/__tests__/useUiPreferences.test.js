/**
 * @fileoverview Tests for useUiPreferences (TASK-401).
 */
import { describe, it, expect } from 'vitest';

import { FOOTER_MODES, BOTTOM_TAB_MODES } from '@/core/hooks/useUiPreferences.js';

describe('useUiPreferences constants (TASK-401)', () => {
  it('FOOTER_MODES exporta fixed/autohide/hidden', () => {
    expect(FOOTER_MODES.FIXED).toBe('fixed');
    expect(FOOTER_MODES.AUTOHIDE).toBe('autohide');
    expect(FOOTER_MODES.HIDDEN).toBe('hidden');
  });

  it('BOTTOM_TAB_MODES exporta fixed/autohide/hidden', () => {
    expect(BOTTOM_TAB_MODES.FIXED).toBe('fixed');
    expect(BOTTOM_TAB_MODES.AUTOHIDE).toBe('autohide');
    expect(BOTTOM_TAB_MODES.HIDDEN).toBe('hidden');
  });
});
