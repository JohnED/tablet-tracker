// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModalDrawer } from './ModalDrawer';

afterEach(() => {
  cleanup();
});

describe('ModalDrawer', () => {
  it('traps keyboard Tab focus inside the dialog and closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <div>
        <button type="button">Outside button</button>
        <ModalDrawer titleId="test-title" title="Test Drawer" onClose={onClose}>
          <button type="button">First inside</button>
          <button type="button">Last inside</button>
        </ModalDrawer>
      </div>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Test Drawer' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const closeBtn = screen.getByRole('button', { name: 'Close' });
    const lastBtn = screen.getByRole('button', { name: 'Last inside' });

    lastBtn.focus();
    await user.tab();
    expect(closeBtn).toHaveFocus();

    await user.tab({ shift: true });
    expect(lastBtn).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
