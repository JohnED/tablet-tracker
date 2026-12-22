import { beforeEach, describe, expect, it, vi } from 'vitest';
import { medicationRepository } from '../../storage/medicationRepository';
import { createMemoryStorage } from '../../test/memoryStorage';
import { buildCsvFiles } from './csvExportService';

describe('csvExportService', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('builds all 7 CSV files from stored repositories', () => {
    medicationRepository.add({
      name: 'Ibuprofen',
      dosage: '200 mg',
      schedule: 'Every 6h',
      tabletsPerDose: 2,
      maxTabletsPerPeriod: 8,
      periodHours: 24,
      createdAt: '2026-12-22T08:00:00.000Z',
      updatedAt: '2026-12-22T08:00:00.000Z',
    });

    const files = buildCsvFiles(undefined, { timeZone: 'Europe/London', today: '2026-12-22' });
    expect(files).toHaveLength(7);
    const medsFile = files.find((file) => file.filename === 'medications.csv');
    expect(medsFile?.rows).toHaveLength(1);
    expect(medsFile?.csv).toContain('Ibuprofen');
    expect(medsFile?.csv).toContain('Europe/London');
  });
});
