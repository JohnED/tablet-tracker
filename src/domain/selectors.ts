import type { Medication, PainCheckIn, TabletDoseLog } from './entries';
import { dateKeysEndingAt, toLocalDateKey } from '../utils/dateTime';

export type TabletTrackerCell = {
  medicationKey: string;
  medicationName: string;
  tablets: number;
};

export type TabletTrackerDay = {
  dateKey: string;
  cells: TabletTrackerCell[];
  total: number;
};

export type TabletTrackerMedication = {
  key: string;
  name: string;
};

export type PainDayStat = {
  dateKey: string;
  average: number | null;
  maximum: number | null;
  count: number;
};

export function medicationKeyForLog(log: TabletDoseLog): string {
  return log.medicationId
    ? `id:${log.medicationId}`
    : `name:${log.medicationName.trim().toLowerCase()}`;
}

export function doseLogsForDate(logs: TabletDoseLog[], dateKey: string): TabletDoseLog[] {
  return logs.filter((log) => toLocalDateKey(log.occurredAt) === dateKey);
}

export function painCheckInsForDate(checkIns: PainCheckIn[], dateKey: string): PainCheckIn[] {
  return checkIns.filter((checkIn) => toLocalDateKey(checkIn.startedAt) === dateKey);
}

export function findOpenCheckInsToClose(
  checkIns: PainCheckIn[],
  newStartedAt: string,
  maxHours = 6,
): PainCheckIn[] {
  const newStart = new Date(newStartedAt).getTime();
  if (Number.isNaN(newStart)) return [];
  const maxGap = maxHours * 60 * 60 * 1000;

  return checkIns.filter((checkIn) => {
    if (checkIn.endedAt) return false;
    const openStart = new Date(checkIn.startedAt).getTime();
    if (Number.isNaN(openStart)) return false;
    return openStart < newStart && newStart - openStart <= maxGap;
  });
}

export function sumTabletsInWindow(
  logs: TabletDoseLog[],
  medicationId: string,
  atIso: string,
  periodHours: number,
): number {
  const at = new Date(atIso).getTime();
  if (Number.isNaN(at) || !Number.isFinite(periodHours) || periodHours <= 0) return 0;
  const windowStart = at - periodHours * 60 * 60 * 1000;

  return logs.reduce((total, log) => {
    if (log.medicationId !== medicationId) return total;
    const logTime = new Date(log.occurredAt).getTime();
    if (Number.isNaN(logTime)) return total;
    return logTime > windowStart && logTime <= at ? total + log.tablets : total;
  }, 0);
}

export function projectedTabletTotal(
  logs: TabletDoseLog[],
  medication: Medication,
  atIso: string,
  additionalTablets: number,
): number {
  return sumTabletsInWindow(logs, medication.id, atIso, medication.periodHours) + additionalTablets;
}

export function dailyTabletTotals(
  logs: TabletDoseLog[],
  endDateKey: string,
  days = 30,
): TabletTrackerDay[] {
  const dateKeys = dateKeysEndingAt(endDateKey, days);
  const dateKeySet = new Set(dateKeys);
  const totals = new Map<string, Map<string, TabletTrackerCell>>();

  for (const log of logs) {
    const dateKey = toLocalDateKey(log.occurredAt);
    if (!dateKeySet.has(dateKey)) continue;

    const medicationKey = medicationKeyForLog(log);
    const day = totals.get(dateKey) ?? new Map<string, TabletTrackerCell>();
    const cell = day.get(medicationKey);

    if (cell) {
      cell.tablets += log.tablets;
    } else {
      day.set(medicationKey, {
        medicationKey,
        medicationName: log.medicationName,
        tablets: log.tablets,
      });
    }
    totals.set(dateKey, day);
  }

  return dateKeys.map((dateKey) => {
    const cells = [...(totals.get(dateKey)?.values() ?? [])].sort((a, b) =>
      a.medicationName.localeCompare(b.medicationName),
    );
    return {
      dateKey,
      cells,
      total: cells.reduce((sum, cell) => sum + cell.tablets, 0),
    };
  });
}

export function tabletTrackerMedications(rows: TabletTrackerDay[]): TabletTrackerMedication[] {
  const medications = new Map<string, string>();
  for (const row of rows) {
    for (const cell of row.cells) {
      medications.set(cell.medicationKey, cell.medicationName);
    }
  }
  return [...medications.entries()]
    .map(([key, name]) => ({
      key,
      name: key.startsWith('name:') ? `${name} (legacy)` : name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function dailyPainStats(
  checkIns: PainCheckIn[],
  endDateKey: string,
  days = 30,
): PainDayStat[] {
  const dateKeys = dateKeysEndingAt(endDateKey, days);
  const dateKeySet = new Set(dateKeys);
  const grouped = new Map<string, { sum: number; max: number; count: number }>();

  for (const checkIn of checkIns) {
    const dateKey = toLocalDateKey(checkIn.startedAt);
    if (!dateKeySet.has(dateKey)) continue;

    const current = grouped.get(dateKey) ?? { sum: 0, max: 0, count: 0 };
    current.sum += checkIn.painLevel;
    current.max = Math.max(current.max, checkIn.painLevel);
    current.count += 1;
    grouped.set(dateKey, current);
  }

  return dateKeys.map((dateKey) => {
    const group = grouped.get(dateKey);
    if (!group) {
      return { dateKey, average: null, maximum: null, count: 0 };
    }
    const average = Math.round((group.sum / group.count) * 10) / 10;
    return { dateKey, average, maximum: group.max, count: group.count };
  });
}
