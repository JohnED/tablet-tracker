const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const DATE_TIME_INPUT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DMY_DATE_TIME_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function pad4(value: number): string {
  return String(value).padStart(4, '0');
}

function isValidCalendarParts(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const candidate = new Date(0);
  candidate.setFullYear(year, month - 1, day);
  candidate.setHours(12, 0, 0, 0);
  return (
    candidate.getFullYear() === year &&
    candidate.getMonth() === month - 1 &&
    candidate.getDate() === day
  );
}

function isValidTimeParts(hours: number, minutes: number): boolean {
  return (
    Number.isInteger(hours) &&
    Number.isInteger(minutes) &&
    hours >= 0 &&
    hours <= 23 &&
    minutes >= 0 &&
    minutes <= 59
  );
}

function formatDmy(year: number, month: number, day: number): string {
  return `${pad2(day)}/${pad2(month)}/${pad4(year)}`;
}

export function toIsoString(localDateTimeValue: string): string {
  return new Date(localDateTimeValue).toISOString();
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return `${formatDmy(date.getFullYear(), date.getMonth() + 1, date.getDate())} ${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}`;
}

export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function nowForDateTimeInput(now = new Date()): string {
  const year = now.getFullYear();
  const month = pad2(now.getMonth() + 1);
  const day = pad2(now.getDate());
  const hours = pad2(now.getHours());
  const minutes = pad2(now.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function isoToDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return nowForDateTimeInput();
  return nowForDateTimeInput(date);
}

export function toLocalDateKey(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toLocalTimeKey(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function getBrowserTimeZone(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof zone === 'string' && zone.trim().length > 0 ? zone : null;
  } catch {
    return null;
  }
}

export function todayDateKey(): string {
  return toLocalDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  if (Number.isNaN(date.getTime())) return dateKey;
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

export function dateKeysEndingAt(endDateKey: string, days: number): string[] {
  const keys: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    keys.push(addDaysToDateKey(endDateKey, -offset));
  }
  return keys;
}

export function formatDateKey(dateKey: string): string {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) return dateKey;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarParts(year, month, day)) return dateKey;
  return formatDmy(year, month, day);
}

export function formatShortDateKey(dateKey: string): string {
  return formatDateKey(dateKey);
}

export function dateTimeInputToDmy(value: string): string {
  if (!value) return '';
  const match = DATE_TIME_INPUT_PATTERN.exec(value);
  if (!match) return value;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  if (!isValidCalendarParts(year, month, day) || !isValidTimeParts(hours, minutes)) return value;
  return `${formatDmy(year, month, day)} ${pad2(hours)}:${pad2(minutes)}`;
}

export function parseDmyToDateKey(input: string): string | null {
  const match = DMY_DATE_PATTERN.exec(input.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (!isValidCalendarParts(year, month, day)) return null;
  return `${pad4(year)}-${pad2(month)}-${pad2(day)}`;
}

export function parseDmyDateTimeToInput(input: string): string | null {
  const match = DMY_DATE_TIME_PATTERN.exec(input.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  if (!isValidCalendarParts(year, month, day) || !isValidTimeParts(hours, minutes)) return null;
  return `${pad4(year)}-${pad2(month)}-${pad2(day)}T${pad2(hours)}:${pad2(minutes)}`;
}

export function isDateTimeInputValid(value: string): boolean {
  const match = DATE_TIME_INPUT_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  return isValidCalendarParts(year, month, day) && isValidTimeParts(hours, minutes);
}

export function isFutureDateTime(value: string, now = new Date()): boolean {
  if (!isDateTimeInputValid(value)) return false;
  return new Date(value).getTime() > now.getTime();
}
