import { describe, expect, it } from 'vitest';
import { buildCsvTables, escapeCsvCell, serializeCsv, UTF8_BOM } from './csvExport';
import type { Medication, PainCheckIn, TabletDoseLog } from './entries';
import { createDefaultExerciseMeta } from './exerciseTypes';
import type { Exercise, ExerciseLog } from './exerciseTypes';

describe('domain/csvExport', () => {
  it('escapes RFC 4180 quotes/delimiters, prepends UTF-8 BOM, and neutralizes formulas on strings only', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1')).toBe("'+1");
    expect(escapeCsvCell('-5')).toBe("'-5");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    expect(escapeCsvCell('\tbad')).toBe("'\tbad");
    expect(escapeCsvCell('He said "hi", ok')).toBe('"He said ""hi"", ok"');
    expect(escapeCsvCell(-5)).toBe('-5');
    expect(escapeCsvCell(3.7)).toBe('3.7');
    expect(escapeCsvCell(true)).toBe('true');
    expect(escapeCsvCell(null)).toBe('');

    const csv = serializeCsv(['name', 'val'], [['=1+1', -3]]);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).toBe(`${UTF8_BOM}name,val\r\n'=1+1,-3\r\n`);
  });

  it('produces headers-only CSV tables cleanly when no data exists', () => {
    const tables = buildCsvTables({
      medications: [],
      tabletDoseLogs: [],
      painCheckIns: [],
      exercises: [],
      exerciseLogs: [],
      exerciseMeta: createDefaultExerciseMeta(),
      timeZone: 'Europe/London',
      today: '2026-12-22',
    });

    expect(tables.map((t) => t.filename)).toEqual([
      'daily-summary.csv',
      'pain-check-ins.csv',
      'tablet-dose-logs.csv',
      'exercise-logs.csv',
      'medications.csv',
      'exercises.csv',
      'exercise-overrides.csv',
    ]);
    for (const table of tables) {
      expect(table.rows).toEqual([]);
      expect(table.csv.startsWith(UTF8_BOM)).toBe(true);
    }
  });

  it('exports joined daily summaries, pain durations, rolling-limit flags, retrospective exercise logs, and overrides', () => {
    const med: Medication = {
      id: 'med-1',
      name: 'Ibuprofen',
      dosage: '200 mg',
      schedule: 'Every 6h',
      tabletsPerDose: 2,
      maxTabletsPerPeriod: 3,
      periodHours: 24,
      createdAt: '2026-12-20T08:00:00.000Z',
      updatedAt: '2026-12-20T08:00:00.000Z',
    };

    const start1 = new Date(2026, 11, 21, 8, 0, 0).toISOString();
    const end1 = new Date(2026, 11, 21, 14, 0, 0).toISOString();
    const pain: PainCheckIn[] = [
      {
        id: 'p-1',
        startedAt: start1,
        endedAt: end1,
        painLevel: 4,
        startNote: '=note',
        createdAt: new Date(2026, 11, 21, 8, 5, 0).toISOString(),
        updatedAt: new Date(2026, 11, 21, 14, 1, 0).toISOString(),
      },
    ];

    const doses: TabletDoseLog[] = [
      {
        id: 'd-over',
        medicationId: med.id,
        medicationName: med.name,
        dosage: med.dosage,
        tablets: 4,
        occurredAt: new Date(2026, 11, 21, 9, 0, 0).toISOString(),
        createdAt: new Date(2026, 11, 21, 9, 0, 0).toISOString(),
        updatedAt: new Date(2026, 11, 21, 9, 0, 0).toISOString(),
      },
      {
        id: 'd-deleted',
        medicationId: 'missing-med',
        medicationName: 'RemovedMed',
        dosage: '50 mg',
        tablets: 1,
        occurredAt: new Date(2026, 11, 21, 10, 0, 0).toISOString(),
        createdAt: new Date(2026, 11, 21, 10, 0, 0).toISOString(),
        updatedAt: new Date(2026, 11, 21, 10, 0, 0).toISOString(),
      },
      {
        id: 'd-legacy',
        medicationName: 'OldMed',
        dosage: '10 mg',
        tablets: 1,
        occurredAt: new Date(2026, 11, 21, 11, 0, 0).toISOString(),
        createdAt: new Date(2026, 11, 21, 11, 0, 0).toISOString(),
        legacy: true,
      },
    ];

    const ex: Exercise = {
      id: 'ex-1',
      name: 'Knee Bends',
      targetPerDay: 1,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: '2026-12-21',
      createdAt: '2026-12-21T08:00:00.000Z',
      updatedAt: '2026-12-21T08:00:00.000Z',
    };
    const exLogs: ExerciseLog[] = [
      {
        id: 'l-1',
        exerciseId: ex.id,
        date: '2026-12-21',
        slotIndex: 0,
        completedAt: new Date(2026, 11, 22, 9, 0, 0).toISOString(),
        exerciseName: ex.name,
        createdAt: new Date(2026, 11, 22, 9, 0, 0).toISOString(),
        updatedAt: new Date(2026, 11, 22, 9, 0, 0).toISOString(),
      },
    ];

    const tables = buildCsvTables({
      medications: [med],
      tabletDoseLogs: doses,
      painCheckIns: pain,
      exercises: [ex],
      exerciseLogs: exLogs,
      exerciseMeta: {
        categories: ['Rehab / Physio'],
        overrides: {
          'ex-1:2026-12-22': {
            kind: 'skip',
            isUserSkip: true,
            createdAt: '2026-12-22T07:00:00.000Z',
          },
        },
        groupByCategory: false,
        updatedAt: '2026-12-22T07:00:00.000Z',
      },
      timeZone: 'Europe/London',
      today: '2026-12-22',
    });

    const byName = new Map(tables.map((t) => [t.filename, t]));

    const painRow = byName.get('pain-check-ins.csv')!.rows[0];
    expect(painRow[5]).toBe(360); // 6 hours = 360 minutes
    expect(painRow[7]).toBe('Distressing');
    expect(painRow[8]).toBe(false);
    expect(byName.get('pain-check-ins.csv')!.csv).toContain("'=note");

    const tabletRows = byName.get('tablet-dose-logs.csv')!.rows;
    const overRow = tabletRows.find((r) => r[0] === 'd-over')!;
    const deletedRow = tabletRows.find((r) => r[0] === 'd-deleted')!;
    const legacyRow = tabletRows.find((r) => r[0] === 'd-legacy')!;
    expect(overRow[7]).toBe(true);
    expect(deletedRow[7]).toBe('');
    expect(legacyRow[7]).toBe('');

    const exLogRow = byName.get('exercise-logs.csv')!.rows[0];
    expect(exLogRow[1]).toBe('2026-12-21');
    expect(exLogRow[2]).toBe('2026-12-22');
    expect(exLogRow[4]).toBe(true); // retrospective

    const overrideRow = byName.get('exercise-overrides.csv')!.rows[0];
    expect(overrideRow[9]).toBe('2026-12-22T07:00:00.000Z');
    expect(overrideRow[10]).toBe('2026-12-22T07:00:00.000Z');

    const summaryRows = byName.get('daily-summary.csv')!.rows;
    expect(summaryRows).toHaveLength(2);
    expect(summaryRows[0]).toMatchObject([
      '2026-12-21',
      1,
      4,
      4,
      3,
      6,
      1,
      1,
      100,
      1,
      'Europe/London',
    ]);
  });
});
