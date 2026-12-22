// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExportCsvDrawer } from './ExportCsvDrawer';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ExportCsvDrawer', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('lists all 7 tables and triggers both ZIP and daily summary downloads', async () => {
    const user = userEvent.setup();
    const onExported = vi.fn();
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<ExportCsvDrawer onClose={vi.fn()} onExported={onExported} />);

    expect(screen.getByText('daily-summary.csv')).toBeInTheDocument();
    expect(screen.getByText('pain-check-ins.csv')).toBeInTheDocument();
    expect(screen.getByText('exercise-overrides.csv')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Download all CSVs (.zip)' }));
    expect(onExported).toHaveBeenCalledWith(expect.stringMatching(/tablet-tracker-csv-.*\.zip/));

    await user.click(screen.getByRole('button', { name: 'Download daily summary (.csv)' }));
    expect(onExported).toHaveBeenCalledWith(
      expect.stringMatching(/tablet-tracker-daily-summary-.*\.csv/),
    );
    expect(createObjectURL).toHaveBeenCalledTimes(2);
  });
});
