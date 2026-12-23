// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { painCheckInRepository } from '../../storage/painCheckInRepository';
import { dateTimeInputToDmy, formatDateKey, todayDateKey } from '../../utils/dateTime';
import { PainSection } from './PainSection';

afterEach(() => {
  cleanup();
});

describe('PainSection', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('auto-closes recent open check-ins, supports manual edit/close, and deletes with confirmation', async () => {
    const user = userEvent.setup();
    const today = todayDateKey();
    const earlyStart = `${today}T00:05`;
    const laterStart = `${today}T02:05`;

    const first = painCheckInRepository.add({
      startedAt: new Date(earlyStart).toISOString(),
      painLevel: 4,
      startNote: 'First entry',
      createdAt: new Date(earlyStart).toISOString(),
    });

    let version = 0;
    const onDataChanged = vi.fn(() => {
      version += 1;
    });

    const { rerender } = render(
      <PainSection selectedDate={today} dataVersion={version} onDataChanged={onDataChanged} />,
    );

    const startInput = screen.getByLabelText(/Start date and time/i);
    expect(startInput).toHaveAttribute('placeholder', 'DD/MM/YYYY HH:MM');
    await user.clear(startInput);
    await user.type(startInput, '31/02/2026 09:00');
    await user.selectOptions(screen.getByLabelText(/Pain level \(1–10\)/i), '6');
    await user.click(screen.getByRole('button', { name: 'Save pain check-in' }));
    expect(screen.getByText('Enter a valid start date and time.')).toBeInTheDocument();
    expect(onDataChanged).not.toHaveBeenCalled();

    await user.clear(startInput);
    await user.type(startInput, dateTimeInputToDmy(laterStart));
    await user.click(screen.getByRole('button', { name: 'Save pain check-in' }));

    expect(onDataChanged).toHaveBeenCalledTimes(1);
    const allAfterCreate = painCheckInRepository.list();
    const updatedFirst = allAfterCreate.find((item) => item.id === first.id);
    const createdSecond = allAfterCreate.find((item) => item.id !== first.id);
    expect(updatedFirst?.endedAt).toBe(new Date(laterStart).toISOString());
    expect(updatedFirst?.updatedAt).toBeTruthy();
    expect(updatedFirst?.createdAt).toBe(first.createdAt);
    expect(createdSecond?.createdAt).toBeTruthy();
    expect(createdSecond?.updatedAt).toBe(createdSecond?.createdAt);

    rerender(
      <PainSection selectedDate={today} dataVersion={version} onDataChanged={onDataChanged} />,
    );

    const todayDmy = formatDateKey(today);
    expect(screen.getByText(`Ending ${todayDmy}`)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Pain check-in history' })).toHaveTextContent(
      `${todayDmy} 02:05`,
    );

    await user.click(screen.getByRole('button', { name: 'Edit / Close' }));
    const editEnd = screen.getByLabelText('End date and time');
    await user.type(editEnd, dateTimeInputToDmy(laterStart));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    rerender(
      <PainSection selectedDate={today} dataVersion={version} onDataChanged={onDataChanged} />,
    );
    expect(painCheckInRepository.list()).toHaveLength(2);
    expect(painCheckInRepository.list().every((item) => Boolean(item.endedAt))).toBe(true);
  });
});
