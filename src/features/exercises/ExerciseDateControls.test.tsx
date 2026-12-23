// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../domain/exerciseTypes';
import { addDaysToDateKey, formatDateKey, todayDateKey } from '../../utils/dateTime';
import { ExerciseLogPopover } from './ExerciseLogPopover';
import { ExerciseMovePopover } from './ExerciseMovePopover';
import { LifecycleControls } from './LifecycleControls';

afterEach(() => {
  cleanup();
});

const baseExercise: Exercise = {
  id: 'ex-1',
  name: 'Knee Bends',
  targetPerDay: 1,
  weekdays: [1, 3, 5],
  startDate: '2026-12-01',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

describe('Exercise DD/MM/YYYY date controls', () => {
  it('validates pause resume dates in DD/MM/YYYY format', async () => {
    const user = userEvent.setup();
    const today = todayDateKey();
    const tomorrow = addDaysToDateKey(today, 1);
    const onPause = vi.fn(() => undefined);

    render(
      <LifecycleControls
        exercise={baseExercise}
        today={today}
        onPause={onPause}
        onEnd={vi.fn()}
        onRestart={vi.fn()}
      />,
    );

    const resumeInput = screen.getByLabelText('Resume on (optional)');
    expect(resumeInput).toHaveAttribute('placeholder', 'DD/MM/YYYY');

    await user.type(resumeInput, '31/02/2026');
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid resume date.');
    expect(onPause).not.toHaveBeenCalled();

    await user.clear(resumeInput);
    await user.type(resumeInput, formatDateKey(tomorrow));
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(onPause).toHaveBeenCalledWith(tomorrow);
  });

  it('parses DD/MM/YYYY target dates in ExerciseMovePopover and forwards invalid strings for validation', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn((targetDate: string) =>
      targetDate === '31/02/2026' ? 'Select a valid target date.' : undefined,
    );
    const onClose = vi.fn();

    render(
      <ExerciseMovePopover
        exerciseId="ex-1"
        initialDate="2026-12-21"
        onMove={onMove}
        onClose={onClose}
      />,
    );

    const moveInput = screen.getByLabelText('Target date');
    expect(moveInput).toHaveValue('21/12/2026');

    await user.clear(moveInput);
    await user.type(moveInput, '31/02/2026');
    await user.click(screen.getByRole('button', { name: 'Move' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Select a valid target date.');
    expect(onClose).not.toHaveBeenCalled();

    await user.clear(moveInput);
    await user.type(moveInput, '28/12/2026');
    await user.click(screen.getByRole('button', { name: 'Move' }));
    expect(onMove).toHaveBeenLastCalledWith('2026-12-28');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('accepts retrospective DD/MM/YYYY HH:MM completion times and rejects invalid dates in ExerciseLogPopover', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(
      <ExerciseLogPopover
        exercise={baseExercise}
        targetForDate={1}
        slotLogs={[undefined]}
        onSave={onSave}
        onClose={onClose}
      />,
    );

    const completedInput = screen.getByLabelText('Completed date and time');
    expect(completedInput).toHaveAttribute('placeholder', 'DD/MM/YYYY HH:MM');

    await user.clear(completedInput);
    await user.type(completedInput, '31/02/2026 07:30');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    expect(screen.getByText('Enter a valid completion date and time.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.clear(completedInput);
    await user.type(completedInput, '20/12/2026 07:30');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]?.[1]?.completedAt).toBe(
      new Date('2026-12-20T07:30').toISOString(),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
