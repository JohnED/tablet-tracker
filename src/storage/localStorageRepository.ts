import { createId } from '../domain/entries';
import type { EntryRepository } from './entryRepository';
import { clearStorageIssue, reportStorageIssue } from './storageDiagnostics';

type WithId = { id: string };

const ISO_DATE_TIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

export function isIsoDateString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ISO_DATE_TIME_PATTERN.test(value) &&
    !Number.isNaN(new Date(value).getTime())
  );
}

export function isOptionalIsoDateString(value: unknown): value is string | undefined {
  return value === undefined || isIsoDateString(value);
}

export function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function isPositiveInteger(value: unknown): value is number {
  return isPositiveNumber(value) && Number.isInteger(value);
}

export function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function isNonNegativeInteger(value: unknown): value is number {
  return isNonNegativeNumber(value) && Number.isInteger(value);
}

export function hasStringId(value: unknown): value is Record<string, unknown> & { id: string } {
  return isRecord(value) && isNonEmptyString(value.id);
}

function cloneFallback<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function describeStorageError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'Browser storage is full. Export a backup and clear old entries before saving.';
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Browser storage could not be accessed.';
}

function safeReadRaw(storageKey: string): { raw: string | null; failed: boolean } {
  if (typeof localStorage === 'undefined') return { raw: null, failed: false };
  try {
    const raw = localStorage.getItem(storageKey);
    clearStorageIssue(storageKey, 'read');
    return { raw, failed: false };
  } catch (error) {
    reportStorageIssue({
      key: storageKey,
      kind: 'read',
      message: `Could not read ${storageKey}: ${describeStorageError(error)}`,
    });
    return { raw: null, failed: true };
  }
}

function safeWriteRaw(storageKey: string, serialized: string): boolean {
  if (typeof localStorage === 'undefined') return true;
  try {
    localStorage.setItem(storageKey, serialized);
    clearStorageIssue(storageKey, 'write');
    return true;
  } catch (error) {
    reportStorageIssue({
      key: storageKey,
      kind: 'write',
      message: `Could not save ${storageKey}: ${describeStorageError(error)}`,
    });
    return false;
  }
}

function parseRawArray(
  storageKey: string,
  raw: string | null,
): { items: unknown[]; rawUnparseable: boolean } {
  if (!raw) {
    clearStorageIssue(storageKey, 'corrupt');
    return { items: [], rawUnparseable: false };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      reportStorageIssue({
        key: storageKey,
        kind: 'corrupt',
        message: `Stored data in ${storageKey} is not a list; original data was preserved for safety.`,
      });
      return { items: [], rawUnparseable: true };
    }
    return { items: parsed, rawUnparseable: false };
  } catch {
    reportStorageIssue({
      key: storageKey,
      kind: 'corrupt',
      message: `Stored data in ${storageKey} could not be parsed; original data was preserved for safety.`,
    });
    return { items: [], rawUnparseable: true };
  }
}

export class LocalStorageEntryRepository<T extends WithId, TNew = Omit<T, 'id'>>
  implements EntryRepository<T, TNew>
{
  private readonly storageKey: string;
  private readonly validate: (value: unknown) => value is T;

  constructor(storageKey: string, validate: (value: unknown) => value is T) {
    this.storageKey = storageKey;
    this.validate = validate;
  }

  isValid(value: unknown): value is T {
    return this.validate(value);
  }

  list(): T[] {
    return this.readPartitioned().valid;
  }

  add(entry: TNew): T {
    const next = { ...(entry as object), id: createId() } as T;
    const { valid, unknown, rawUnparseable, raw } = this.readPartitioned();
    if (rawUnparseable && raw) {
      this.preserveCorruptRaw(raw);
    }
    this.writeEntries([...valid, next], unknown);
    return next;
  }

  update(id: string, changes: Partial<TNew>): T | undefined {
    const { valid, unknown, rawUnparseable, raw } = this.readPartitioned();
    const index = valid.findIndex((entry) => entry.id === id);
    if (index === -1) return undefined;

    const updated = { ...valid[index], ...(changes as object), id } as T;
    const next = [...valid];
    next[index] = updated;
    if (rawUnparseable && raw) {
      this.preserveCorruptRaw(raw);
    }
    this.writeEntries(next, unknown);
    return updated;
  }

  updateMany(updates: Array<{ id: string; changes: Partial<TNew> }>): T[] {
    if (updates.length === 0) return [];
    const { valid, unknown, rawUnparseable, raw } = this.readPartitioned();
    const patchById = new Map(updates.map((item) => [item.id, item.changes]));
    const updatedRecords: T[] = [];

    const next = valid.map((entry) => {
      const changes = patchById.get(entry.id);
      if (!changes) return entry;
      const updated = { ...entry, ...(changes as object), id: entry.id } as T;
      updatedRecords.push(updated);
      return updated;
    });

    if (updatedRecords.length === 0) return [];
    if (rawUnparseable && raw) {
      this.preserveCorruptRaw(raw);
    }
    this.writeEntries(next, unknown);
    return updatedRecords;
  }

  remove(id: string): boolean {
    const { valid, unknown, rawUnparseable, raw } = this.readPartitioned();
    const next = valid.filter((entry) => entry.id !== id);
    if (next.length === valid.length) return false;
    if (rawUnparseable && raw) {
      this.preserveCorruptRaw(raw);
    }
    this.writeEntries(next, unknown);
    return true;
  }

  replaceAll(entries: T[], options?: { preserveUnknown?: boolean }): void {
    const preserveUnknown = options?.preserveUnknown ?? true;
    const validNext = entries.filter(this.validate);
    if (preserveUnknown) {
      const { unknown, rawUnparseable, raw } = this.readPartitioned();
      if (rawUnparseable && raw) {
        this.preserveCorruptRaw(raw);
      }
      this.writeEntries(validNext, unknown);
      return;
    }
    clearStorageIssue(this.storageKey, 'corrupt');
    safeWriteRaw(this.storageKey, JSON.stringify(validNext));
  }

  importMany(entries: T[]): void {
    const { valid, unknown, rawUnparseable, raw } = this.readPartitioned();
    const merged = new Map(valid.map((entry) => [entry.id, entry]));
    for (const entry of entries) {
      if (this.validate(entry) && !merged.has(entry.id)) {
        merged.set(entry.id, entry);
      }
    }
    if (rawUnparseable && raw) {
      this.preserveCorruptRaw(raw);
    }
    this.writeEntries([...merged.values()], unknown);
  }

  private readPartitioned(): {
    valid: T[];
    unknown: unknown[];
    rawUnparseable: boolean;
    raw: string | null;
  } {
    const { raw, failed } = safeReadRaw(this.storageKey);
    if (failed) {
      return { valid: [], unknown: [], rawUnparseable: false, raw: null };
    }
    const { items, rawUnparseable } = parseRawArray(this.storageKey, raw);
    if (rawUnparseable) {
      return { valid: [], unknown: [], rawUnparseable: true, raw };
    }

    const valid: T[] = [];
    const unknown: unknown[] = [];
    for (const item of items) {
      if (this.validate(item)) {
        valid.push(item);
      } else {
        unknown.push(item);
      }
    }

    if (unknown.length > 0) {
      reportStorageIssue({
        key: this.storageKey,
        kind: 'corrupt',
        skippedCount: unknown.length,
        message: `${unknown.length} unrecognised ${
          unknown.length === 1 ? 'record was' : 'records were'
        } skipped in ${this.storageKey} and kept safely untouched.`,
      });
    } else {
      clearStorageIssue(this.storageKey, 'corrupt');
    }

    return { valid, unknown, rawUnparseable: false, raw };
  }

  private preserveCorruptRaw(raw: string): void {
    safeWriteRaw(`${this.storageKey}.corruptBackup`, raw);
  }

  private writeEntries(validEntries: T[], unknownEntries: unknown[]): boolean {
    const combined = unknownEntries.length > 0 ? [...validEntries, ...unknownEntries] : validEntries;
    return safeWriteRaw(this.storageKey, JSON.stringify(combined));
  }
}

export class LocalStorageJsonStore<T> {
  private readonly storageKey: string;
  private readonly validate: (value: unknown) => value is T;
  private readonly fallback: T;

  constructor(storageKey: string, validate: (value: unknown) => value is T, fallback: T) {
    this.storageKey = storageKey;
    this.validate = validate;
    this.fallback = fallback;
  }

  isValid(value: unknown): value is T {
    return this.validate(value);
  }

  read(): T {
    const { raw, failed } = safeReadRaw(this.storageKey);
    if (failed || !raw) {
      return cloneFallback(this.fallback);
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (this.validate(parsed)) {
        clearStorageIssue(this.storageKey, 'corrupt');
        return parsed;
      }
      reportStorageIssue({
        key: this.storageKey,
        kind: 'corrupt',
        message: `Stored data in ${this.storageKey} did not match expected format; defaults were shown instead.`,
      });
      return cloneFallback(this.fallback);
    } catch {
      reportStorageIssue({
        key: this.storageKey,
        kind: 'corrupt',
        message: `Stored data in ${this.storageKey} could not be parsed; defaults were shown instead.`,
      });
      return cloneFallback(this.fallback);
    }
  }

  write(value: T): boolean {
    clearStorageIssue(this.storageKey, 'corrupt');
    return safeWriteRaw(this.storageKey, JSON.stringify(value));
  }
}
