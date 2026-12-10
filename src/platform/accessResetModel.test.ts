import { describe, expect, it } from 'vitest';
import { accessResetUnavailableReason, studentHasPin } from './accessResetModel';

describe('accessResetModel', () => {
  it('сброс доступен активному и неактивированному', () => {
    expect(accessResetUnavailableReason('ACTIVE')).toBeNull();
    expect(accessResetUnavailableReason('NOT_ACTIVATED')).toBeNull();
  });

  it('заблокированному и архивному — нет, с причиной', () => {
    expect(accessResetUnavailableReason('BLOCKED')).toMatch(/разблокируйте/);
    expect(accessResetUnavailableReason('ARCHIVED')).toMatch(/архиве/);
  });

  it('PIN есть только у активированного ученика', () => {
    expect(studentHasPin('ACTIVE')).toBe(true);
    expect(studentHasPin('NOT_ACTIVATED')).toBe(false);
  });
});
