import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  dateKeysEndingAt,
  dateTimeInputToDmy,
  formatDateKey,
  formatDateTime,
  formatShortDateKey,
  formatTime,
  getBrowserTimeZone,
  isDateTimeInputValid,
  isFutureDateTime,
  isoToDateTimeInput,
  nowForDateTimeInput,
  parseDateKey,
  parseDmyDateTimeToInput,
  parseDmyToDateKey,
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
    expect(isDateTimeInputValid('2028-02-29T10:15')).toBe(true);
    expect(isDateTimeInputValid('')).toBe(false);
    expect(isDateTimeInputValid('invalid')).toBe(false);
    expect(isDateTimeInputValid('2026-02-31T10:00')).toBe(false);
    expect(isDateTimeInputValid('2026-02-29T10:00')).toBe(false);
    expect(isDateTimeInputValid('2026-12-22T24:00')).toBe(false);
    expect(isDateTimeInputValid('2026-12-22T12:60')).toBe(false);
    expect(isDateTimeInputValid('12/22/2026 09:05')).toBe(false);
    expect(isFutureDateTime('2026-12-22T09:05', sample)).toBe(false);
    expect(isFutureDateTime('2026-12-22T09:06', sample)).toBe(true);
  });

  it('formats user-facing dates and timestamps in locale-independent DD/MM/YYYY and 24-hour HH:MM', () => {
    expect(formatDateKey('2026-01-05')).toBe('05/01/2026');
    expect(formatShortDateKey('2026-07-04')).toBe('04/07/2026');
    expect(formatDateKey('2026-02-31')).toBe('2026-02-31');
    expect(formatDateKey('not-a-date')).toBe('not-a-date');

    const afternoon = new Date(2026, 11, 23, 14, 5, 0);
    const midnight = new Date(2026, 1, 1, 0, 9, 0);
    expect(formatDateTime(afternoon.toISOString())).toBe('23/12/2026 14:05');
    expect(formatDateTime(midnight.toISOString())).toBe('01/02/2026 00:09');
    expect(formatDateTime('not-a-date')).toBe('not-a-date');

    expect(formatTime(afternoon.toISOString())).toBe('14:05');
    expect(formatTime(midnight.toISOString())).toBe('00:09');
    expect(formatTime('not-a-date')).toBe('not-a-date');
  });

  it('converts and strictly parses DD/MM/YYYY and DD/MM/YYYY HH:MM values without rollover', () => {
    expect(dateTimeInputToDmy('')).toBe('');
    expect(dateTimeInputToDmy('2026-12-22T08:30')).toBe('22/12/2026 08:30');
    expect(dateTimeInputToDmy('2026-02-31T08:30')).toBe('2026-02-31T08:30');

    expect(parseDmyToDateKey('09/12/2026')).toBe('2026-12-09');
    expect(parseDmyToDateKey(' 29/02/2028 ')).toBe('2028-02-29');
    expect(parseDmyToDateKey('31/02/2026')).toBeNull();
    expect(parseDmyToDateKey('29/02/2026')).toBeNull();
    expect(parseDmyToDateKey('2026-12-09')).toBeNull();
    expect(parseDmyToDateKey('9/12/2026')).toBeNull();

    expect(parseDmyDateTimeToInput('22/12/2026 08:30')).toBe('2026-12-22T08:30');
    expect(parseDmyDateTimeToInput('29/02/2028 00:05')).toBe('2028-02-29T00:05');
    expect(parseDmyDateTimeToInput('31/02/2026 09:00')).toBeNull();
    expect(parseDmyDateTimeToInput('29/02/2026 09:00')).toBeNull();
    expect(parseDmyDateTimeToInput('23/12/2026 24:00')).toBeNull();
    expect(parseDmyDateTimeToInput('23/12/2026 25:00')).toBeNull();
    expect(parseDmyDateTimeToInput('23/12/2026 12:60')).toBeNull();
    expect(parseDmyDateTimeToInput('2026-12-23 10:00')).toBeNull();
  });
});
