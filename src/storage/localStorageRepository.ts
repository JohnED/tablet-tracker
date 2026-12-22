import { createId } from '../domain/entries';
import type { EntryRepository } from './entryRepository';

type WithId = { id: string };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

export function isIsoDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(new Date(value).getTime());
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

function safeParseArray(raw: string | null): unknown[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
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

  list(): T[] {
    if (typeof localStorage === 'undefined') return [];
    const items = safeParseArray(localStorage.getItem(this.storageKey));
    return items.filter(this.validate);
  }

  add(entry: TNew): T {
    const next = { ...(entry as object), id: createId() } as T;
    const updated = [...this.list(), next];
    this.write(updated);
    return next;
  }

  update(id: string, changes: Partial<TNew>): T | undefined {
    const current = this.list();
    const index = current.findIndex((entry) => entry.id === id);
    if (index === -1) return undefined;

    const updated = { ...current[index], ...(changes as object), id } as T;
    const next = [...current];
    next[index] = updated;
    this.write(next);
    return updated;
  }

  remove(id: string): boolean {
    const current = this.list();
    const next = current.filter((entry) => entry.id !== id);
    if (next.length === current.length) return false;
    this.write(next);
    return true;
  }

  replaceAll(entries: T[]): void {
    const valid = entries.filter(this.validate);
    this.write(valid);
  }

  importMany(entries: T[]): void {
    const merged = new Map(this.list().map((entry) => [entry.id, entry]));
    for (const entry of entries) {
      if (this.validate(entry) && !merged.has(entry.id)) {
        merged.set(entry.id, entry);
      }
    }
    this.write([...merged.values()]);
  }

  private write(entries: T[]): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.storageKey, JSON.stringify(entries));
    }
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

  read(): T {
    if (typeof localStorage === 'undefined') return this.fallback;
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) return this.fallback;
    try {
      const parsed: unknown = JSON.parse(raw);
      return this.validate(parsed) ? parsed : this.fallback;
    } catch {
      return this.fallback;
    }
  }

  write(value: T): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.storageKey, JSON.stringify(value));
    }
  }
}
