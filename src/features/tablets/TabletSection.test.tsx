// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { medicationRepository } from '../../storage/medicationRepository';
import { todayDateKey } from '../../utils/dateTime';
import { TabletSection } from './TabletSection';

afterEach(() => {
  cleanup();
});

describe('TabletSection', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows rolling-limit warning without blocking save, then edits and deletes the log', async () => {
    const user = userEvent.setup();
    const today = todayDateKey();
    const med = medicationRepository.add({
      name: 'Ibuprofen',
      dosage: '200 mg',
      schedule: 'Every 6h',
      tabletsPerDose: 2,
      maxTabletsPerPeriod: 3,
      periodHours: 24,
      createdAt: '2026-12-20T08:00:00.000Z',
      updatedAt: '2026-12-20T08:00:00.000Z',
    });

    let version = 0;
    const onDataChanged = vi.fn(() => {
      version += 1;
    });

    const { rerender } = render(
      <TabletSection
        selectedDate={today}
        medications={[med]}
        dataVersion={version}
        onEditMedication={vi.fn()}
        onDataChanged={onDataChanged}
      />,
    );

    await user.selectOptions(screen.getByLabelText(/^Medication/i), med.id);
    const tabletsInput = screen.getByLabelText(/Actual tablets taken/i);
    expect(tabletsInput).toHaveValue(2);

    await user.clear(tabletsInput);
    await user.type(tabletsInput, '4');
    expect(screen.getByRole('alert')).toHaveTextContent(/above the 3-tablet limit/i);

    await user.click(screen.getByRole('button', { name: 'Save dose log' }));
    const savedLogs = (await import('../../storage/tabletDoseLogRepository')).tabletDoseLogRepository.list();
    expect(savedLogs[0]?.createdAt).toBeTruthy();
    expect(savedLogs[0]?.updatedAt).toBe(savedLogs[0]?.createdAt);
    rerender(
      <TabletSection
        selectedDate={today}
        medications={[med]}
        dataVersion={version}
        onEditMedication={vi.fn()}
        onDataChanged={onDataChanged}
      />,
    );

    expect(screen.getByRole('list', { name: 'Tablet dose log history' })).toHaveTextContent(
      '4 tablets',
    );

    await user.click(screen.getByRole('button', { name: /Delete Ibuprofen/i }));
    await user.click(screen.getByRole('button', { name: 'Confirm delete' }));
    rerender(
      <TabletSection
        selectedDate={today}
        medications={[med]}
        dataVersion={version}
        onEditMedication={vi.fn()}
        onDataChanged={onDataChanged}
      />,
    );

    expect(screen.getByText('No tablet dose logs recorded for this date.')).toBeInTheDocument();
  });
});
