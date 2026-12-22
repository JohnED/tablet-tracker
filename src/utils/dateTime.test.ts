import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  dateKeysEndingAt,
  getBrowserTimeZone,
  isDateTimeInputValid,
  isFutureDateTime,
  isoToDateTimeInput,
  nowForDateTimeInput,
  parseDateKey,
  toLocalDateKey,
  toLocalTimeKey,
} from './dateTime';

describe('utils/dateTime', () => {
  it('formats local date keys and handles month/year and DST boundaries safely', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toLocalTimeKey(new Date(2026, 0, 5, 7, 4))).toBe('07:04');
    expect(toLocalTimeKey('not-a-date')).toBe('');
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateKey('2026-03-08', 1)).toBe('2026-03-09'); // US spring-forward DST
    expect(addDaysToDateKey('2026-10-25', 1)).toBe('2026-10-26'); // UK fall-back DST
    expect(parseDateKey('2026-12-22').getHours()).toBe(12);
  });

  it('resolves browser IANA timezone or returns null when unavailable', () => {
    const zone = getBrowserTimeZone();
    expect(zone === null || (typeof zone === 'string' && zone.length > 0)).toBe(true);
  });

  it('generates inclusive date ranges ending on endDateKey', () => {
    const keys = dateKeysEndingAt('2026-12-22', 3);
    expect(keys).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
  });

  it('formats datetime-local strings and validates past vs future values', () => {
    const sample = new Date(2026, 11, 22, 9, 5, 30);
    expect(nowForDateTimeInput(sample)).toBe('2026-12-22T09:05');
    expect(isoToDateTimeInput(sample.toISOString())).toBe('2026-12-22T09:05');
    expect(isDateTimeInputValid('2026-12-22T09:05')).toBe(true);
    expect(isDateTimeInputValid('')).toBe(false);
    expect(isDateTimeInputValid('invalid')).toBe(false);
    expect(isFutureDateTime('2026-12-22T09:05', sample)).toBe(false);
    expect(isFutureDateTime('2026-12-22T09:06', sample)).toBe(true);
  });
});
