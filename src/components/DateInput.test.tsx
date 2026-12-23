// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateInput } from './DateInput';
import { DateTimeInput } from './DateTimeInput';

afterEach(() => {
  cleanup();
});

function ControlledDate({
  initial,
  commitMode = 'immediate',
  capMax,
  onEmit,
}: {
  initial: string;
  commitMode?: 'immediate' | 'on-valid';
  capMax?: string;
  onEmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <label htmlFor="date-field">Target date</label>
      <DateInput
        id="date-field"
        value={value}
        max={capMax}
        commitMode={commitMode}
        onChange={(next) => {
          onEmit(next);
          setValue(capMax && next > capMax ? capMax : next);
        }}
      />
      <button type="button" onClick={() => setValue('2026-12-01')}>
        Reset external
      </button>
    </div>
  );
}

function ControlledDateTime({
  initial,
  onEmit,
}: {
  initial: string;
  onEmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <label htmlFor="datetime-field">Event time</label>
      <DateTimeInput
        id="datetime-field"
        value={value}
        onChange={(next) => {
          onEmit(next);
          setValue(next);
        }}
      />
      <button type="button" onClick={() => setValue('2026-12-05T09:07')}>
        Reset external
      </button>
    </div>
  );
}

describe('DateInput', () => {
  it('displays DD/MM/YYYY, emits canonical keys or raw invalid drafts, handles leap days, and syncs external resets', async () => {
    const user = userEvent.setup();
    const onEmit = vi.fn();
    render(<ControlledDate initial="2026-12-23" onEmit={onEmit} />);

    const input = screen.getByLabelText('Target date');
    expect(input).toHaveValue('23/12/2026');
    expect(input).toHaveAttribute('placeholder', 'DD/MM/YYYY');

    await user.clear(input);
    expect(onEmit).toHaveBeenLastCalledWith('');

    await user.type(input, '31/02/2026');
    expect(onEmit).toHaveBeenLastCalledWith('31/02/2026');

    await user.clear(input);
    await user.type(input, '29/02/2028');
    expect(onEmit).toHaveBeenLastCalledWith('2028-02-29');

    await user.click(screen.getByRole('button', { name: 'Reset external' }));
    expect(input).toHaveValue('01/12/2026');
  });

  it('in on-valid mode ignores partial/invalid drafts and reverts on blur including capped future dates', async () => {
    const user = userEvent.setup();
    const onEmit = vi.fn();
    render(
      <ControlledDate
        initial="2026-12-23"
        commitMode="on-valid"
        capMax="2026-12-23"
        onEmit={onEmit}
      />,
    );

    const input = screen.getByLabelText('Target date');
    await user.clear(input);
    await user.type(input, '31/02/2026');
    expect(onEmit).not.toHaveBeenCalled();

    await user.tab();
    expect(input).toHaveValue('23/12/2026');

    await user.clear(input);
    await user.type(input, '25/12/2026');
    expect(onEmit).toHaveBeenLastCalledWith('2026-12-25');
    await user.tab();
    expect(input).toHaveValue('23/12/2026');

    await user.clear(input);
    await user.type(input, '09/12/2026');
    expect(onEmit).toHaveBeenLastCalledWith('2026-12-09');
    expect(input).toHaveValue('09/12/2026');
  });

  it('updates visible text from the hidden native calendar picker and falls back to focus when showPicker is unavailable', async () => {
    const user = userEvent.setup();
    const onEmit = vi.fn();
    const { container } = render(<ControlledDate initial="2026-12-23" onEmit={onEmit} />);

    const hiddenPicker = container.querySelector('input[type="date"]') as HTMLInputElement;
    expect(hiddenPicker).toHaveAttribute('aria-hidden', 'true');
    expect(hiddenPicker).toHaveAttribute('tabindex', '-1');

    fireEvent.change(hiddenPicker, { target: { value: '2026-03-14' } });
    expect(onEmit).toHaveBeenLastCalledWith('2026-03-14');
    expect(screen.getByLabelText('Target date')).toHaveValue('14/03/2026');

    await user.click(screen.getByRole('button', { name: 'Open calendar picker' }));
    expect(screen.getByLabelText('Target date')).toHaveFocus();
  });
});

describe('DateTimeInput', () => {
  it('displays and parses DD/MM/YYYY HH:MM, forwards invalid drafts, syncs resets, and accepts picker updates', async () => {
    const user = userEvent.setup();
    const onEmit = vi.fn();
    const { container } = render(<ControlledDateTime initial="2026-12-23T14:05" onEmit={onEmit} />);

    const input = screen.getByLabelText('Event time');
    expect(input).toHaveValue('23/12/2026 14:05');
    expect(input).toHaveAttribute('placeholder', 'DD/MM/YYYY HH:MM');

    await user.clear(input);
    await user.type(input, '23/12/2026 25:00');
    expect(onEmit).toHaveBeenLastCalledWith('23/12/2026 25:00');

    await user.clear(input);
    await user.type(input, '22/12/2026 08:30');
    expect(onEmit).toHaveBeenLastCalledWith('2026-12-22T08:30');

    const hiddenPicker = container.querySelector('input[type="datetime-local"]') as HTMLInputElement;
    expect(hiddenPicker).toHaveAttribute('aria-hidden', 'true');
    fireEvent.change(hiddenPicker, { target: { value: '2026-02-01T00:09' } });
    expect(onEmit).toHaveBeenLastCalledWith('2026-02-01T00:09');
    expect(input).toHaveValue('01/02/2026 00:09');

    await user.click(screen.getByRole('button', { name: 'Reset external' }));
    expect(input).toHaveValue('05/12/2026 09:07');
  });
});
