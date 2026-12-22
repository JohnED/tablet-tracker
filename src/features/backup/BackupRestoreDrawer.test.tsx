// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { medicationRepository } from '../../storage/medicationRepository';
import { resetStorageIssues } from '../../storage/storageDiagnostics';
import { BackupRestoreDrawer } from './BackupRestoreDrawer';

afterEach(() => {
  cleanup();
});

describe('BackupRestoreDrawer', () => {
  beforeEach(() => {
    localStorage.clear();
    resetStorageIssues();
  });

  it('rejects invalid JSON files without modifying existing data', async () => {
    const user = userEvent.setup();
    const onRestored = vi.fn();

    render(<BackupRestoreDrawer onClose={vi.fn()} onRestored={onRestored} />);
    const input = screen.getByLabelText('Backup JSON file');
    const badFile = new File(['{not-json'], 'broken.json', { type: 'application/json' });

    await user.upload(input, badFile);
    expect(await screen.findByRole('alert')).toHaveTextContent(/not valid JSON/i);
    expect(screen.getByRole('button', { name: 'Restore backup' })).toBeDisabled();
    expect(onRestored).not.toHaveBeenCalled();
  });

  it('previews and restores a valid v3 backup in replace mode only after confirmation', async () => {
    const user = userEvent.setup();
    const onRestored = vi.fn();

    const payload = JSON.stringify({
      schemaVersion: 4,
      exportedAt: '2026-12-22T12:00:00.000Z',
      timeZone: 'Europe/London',
      lastBackupAt: null,
      medications: [
        {
          id: 'med-1',
          name: 'Ibuprofen',
          dosage: '200 mg',
          schedule: 'Every 6h',
          tabletsPerDose: 2,
          maxTabletsPerPeriod: 8,
          periodHours: 24,
          createdAt: '2026-12-22T08:00:00.000Z',
          updatedAt: '2026-12-22T08:00:00.000Z',
        },
      ],
      tabletDoseLogs: [],
      painCheckIns: [],
      exercises: [],
      exerciseLogs: [],
      exerciseMeta: { categories: ['Strength'], overrides: {}, groupByCategory: false },
    });

    render(<BackupRestoreDrawer onClose={vi.fn()} onRestored={onRestored} />);
    await user.upload(
      screen.getByLabelText('Backup JSON file'),
      new File([payload], 'backup.json', { type: 'application/json' }),
    );

    expect(await screen.findByText('Ready to restore')).toBeInTheDocument();
    await user.click(screen.getByLabelText(/Replace all data/i));

    const restoreBtn = screen.getByRole('button', { name: 'Restore backup' });
    expect(restoreBtn).toBeDisabled();

    await user.click(screen.getByLabelText(/I understand this will replace/i));
    expect(restoreBtn).toBeEnabled();

    await user.click(restoreBtn);
    expect(onRestored).toHaveBeenCalledTimes(1);
    expect(medicationRepository.list().map((m) => m.name)).toEqual(['Ibuprofen']);
  });
});
