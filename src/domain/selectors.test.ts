import { describe, expect, it } from 'vitest';
import { toLocalDateKey } from '../utils/dateTime';
import type { Medication, PainCheckIn, TabletDoseLog } from './entries';
import {
  dailyPainStats,
  dailyTabletTotals,
  doseLogsForDate,
  findOpenCheckInsToClose,
  medicationKeyForLog,
  painCheckInsForDate,
  projectedTabletTotal,
  sumTabletsInWindow,
  tabletTrackerMedications,
} from './selectors';

const ibuprofen: Medication = {
  id: 'med-ibu',
  name: 'Ibuprofen',
  dosage: '200 mg',
  schedule: 'Every 6 hours',
  tabletsPerDose: 2,
  maxTabletsPerPeriod: 6,
  periodHours: 24,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function makeDose(
  id: string,
  occurredAt: string,
  tablets: number,
  overrides: Partial<TabletDoseLog> = {},
): TabletDoseLog {
  return {
    id,
    medicationId: ibuprofen.id,
    medicationName: ibuprofen.name,
    dosage: ibuprofen.dosage,
    tablets,
    occurredAt,
    createdAt: occurredAt,
    ...overrides,
  };
}

function makeCheckIn(
  id: string,
  startedAt: string,
  painLevel: PainCheckIn['painLevel'],
  endedAt?: string,
): PainCheckIn {
  return {
    id,
    startedAt,
    endedAt,
    painLevel,
    createdAt: startedAt,
  };
}

describe('domain/selectors', () => {
  it('builds stable keys for linked and legacy medications', () => {
    expect(medicationKeyForLog(makeDose('1', '2026-12-22T09:00:00.000Z', 1))).toBe('id:med-ibu');
    expect(
      medicationKeyForLog(
        makeDose('2', '2026-12-22T09:00:00.000Z', 1, {
          medicationId: undefined,
          medicationName: '  Aspirin  ',
          legacy: true,
        }),
      ),
    ).toBe('name:aspirin');
  });

  it('closes qualifying open pain check-ins within the 6-hour boundary', () => {
    const base = new Date(2026, 11, 22, 12, 0, 0).toISOString();
    const threeHoursEarlier = new Date(2026, 11, 22, 9, 0, 0).toISOString();
    const exactlySixEarlier = new Date(2026, 11, 22, 6, 0, 0).toISOString();
    const overSixEarlier = new Date(2026, 11, 22, 5, 59, 0).toISOString();
    const laterOpen = new Date(2026, 11, 22, 13, 0, 0).toISOString();
    const closedRecent = new Date(2026, 11, 22, 10, 0, 0).toISOString();
    const closedEnd = new Date(2026, 11, 22, 11, 0, 0).toISOString();

    const checkIns = [
      makeCheckIn('3h', threeHoursEarlier, 4),
      makeCheckIn('6h', exactlySixEarlier, 5),
      makeCheckIn('old', overSixEarlier, 6),
      makeCheckIn('later', laterOpen, 3),
      makeCheckIn('closed', closedRecent, 2, closedEnd),
      makeCheckIn('same', base, 4),
    ];

    const toClose = findOpenCheckInsToClose(checkIns, base);
    expect(toClose.map((item) => item.id).sort()).toEqual(['3h', '6h']);
    expect(findOpenCheckInsToClose(checkIns, 'not-a-date')).toEqual([]);
  });

  it('calculates rolling tablet window totals accurately and ignores other or legacy medications', () => {
    const at = new Date(2026, 11, 22, 12, 0, 0).toISOString();
    const exactly24hAgo = new Date(2026, 11, 21, 12, 0, 0).toISOString();
    const insideWindow = new Date(2026, 11, 21, 12, 1, 0).toISOString();
    const logs = [
      makeDose('boundary', exactly24hAgo, 2),
      makeDose('inside-1', insideWindow, 2),
      makeDose('inside-2', at, 2),
      makeDose('other-med', at, 10, { medicationId: 'med-other', medicationName: 'Paracetamol' }),
      makeDose('legacy', at, 5, { medicationId: undefined, legacy: true }),
    ];

    expect(sumTabletsInWindow(logs, ibuprofen.id, at, 24)).toBe(4);
    expect(projectedTabletTotal(logs, ibuprofen, at, 2)).toBe(6);
    expect(projectedTabletTotal(logs, ibuprofen, at, 3)).toBe(7);
    expect(sumTabletsInWindow(logs, ibuprofen.id, 'bad-iso', 24)).toBe(0);
    expect(sumTabletsInWindow(logs, ibuprofen.id, at, 0)).toBe(0);
  });

  it('filters dose logs and pain check-ins by local date key', () => {
    const targetIso = new Date(2026, 11, 22, 23, 30, 0).toISOString();
    const targetKey = toLocalDateKey(targetIso);
    const otherIso = new Date(2026, 11, 21, 10, 0, 0).toISOString();

    expect(
      doseLogsForDate([makeDose('a', targetIso, 1), makeDose('b', otherIso, 1)], targetKey).map(
        (d) => d.id,
      ),
    ).toEqual(['a']);

    expect(
      painCheckInsForDate([makeCheckIn('p1', targetIso, 4), makeCheckIn('p2', otherIso, 2)], targetKey).map(
        (p) => p.id,
      ),
    ).toEqual(['p1']);
  });

  it('aggregates 30-day tablet totals including legacy medications', () => {
    const day = new Date(2026, 11, 22, 10, 0, 0).toISOString();
    const dayKey = toLocalDateKey(day);
    const logs = [
      makeDose('d1', day, 2),
      makeDose('d2', day, 1),
      makeDose('leg', day, 1, {
        medicationId: undefined,
        medicationName: 'OldMed',
        legacy: true,
      }),
    ];

    const rows = dailyTabletTotals(logs, dayKey, 30);
    expect(rows).toHaveLength(30);
    expect(rows[29]).toMatchObject({ dateKey: dayKey, total: 4 });
    expect(rows[0].total).toBe(0);

    const meds = tabletTrackerMedications(rows);
    expect(meds.map((m) => m.name)).toEqual(['Ibuprofen', 'OldMed (legacy)']);
  });

  it('computes 30-day pain averages rounded to one decimal and distinct maximums', () => {
    const day = new Date(2026, 11, 22, 10, 0, 0).toISOString();
    const dayKey = toLocalDateKey(day);
    const stats = dailyPainStats(
      [makeCheckIn('1', day, 2), makeCheckIn('2', day, 4), makeCheckIn('3', day, 5)],
      dayKey,
      30,
    );

    expect(stats).toHaveLength(30);
    expect(stats[29]).toEqual({
      dateKey: dayKey,
      average: 3.7,
      maximum: 5,
      count: 3,
    });
    expect(stats[0]).toEqual({
      dateKey: stats[0].dateKey,
      average: null,
      maximum: null,
      count: 0,
    });
  });
});
