// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../domain/exerciseTypes';
import { ExerciseTrendStrip } from './ExerciseTrendStrip';

afterEach(() => {
  cleanup();
});

const ex1: Exercise = {
  id: 'ex-1',
  name: 'Knee Bends',
  targetPerDay: 1,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  startDate: '2026-12-01',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

describe('ExerciseTrendStrip', () => {
  it('resets the filter dropdown to All exercises when the selected exercise is deleted', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ExerciseTrendStrip
        exercises={[ex1]}
        logs={[]}
        overrides={{}}
        selectedDate="2026-12-22"
        today="2026-12-22"
        onSelectDate={vi.fn()}
      />,
    );

    const select = screen.getByLabelText('Filter 30-day exercise trend');
    await user.selectOptions(select, 'ex-1');
    expect(select).toHaveValue('ex-1');

    rerender(
      <ExerciseTrendStrip
        exercises={[]}
        logs={[]}
        overrides={{}}
        selectedDate="2026-12-22"
        today="2026-12-22"
        onSelectDate={vi.fn()}
      />,
    );

    expect(select).toHaveValue('all');
    expect(screen.getByText('22/12/2026: No exercise entries')).toBeInTheDocument();
  });
});
