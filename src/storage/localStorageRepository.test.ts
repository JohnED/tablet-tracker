import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/memoryStorage';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  LocalStorageEntryRepository,
  LocalStorageJsonStore,
} from './localStorageRepository';
import { getStorageIssues, resetStorageIssues } from './storageDiagnostics';

type Item = {
  id: string;
  label: string;
};

function isItem(value: unknown): value is Item {
  return hasStringId(value) && isNonEmptyString(value.label);
}

describe('LocalStorageEntryRepository and LocalStorageJsonStore', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    resetStorageIssues();
  });

  it('removes items by id and returns whether removal occurred', () => {
    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);
    const first = repo.add({ label: 'First' });
    const second = repo.add({ label: 'Second' });

    expect(repo.remove('missing')).toBe(false);
    expect(repo.remove(first.id)).toBe(true);
    expect(repo.list()).toEqual([second]);
  });

  it('replaces all items in exact order while dropping invalid entries passed in', () => {
    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);
    const a = repo.add({ label: 'A' });
    const b = repo.add({ label: 'B' });

    repo.replaceAll([b, { id: 'bad', label: '' }, a]);
    expect(repo.list()).toEqual([b, a]);
  });

  it('updates multiple records atomically in a single write', () => {
    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);
    const a = repo.add({ label: 'A' });
    const b = repo.add({ label: 'B' });
    const updated = repo.updateMany([
      { id: a.id, changes: { label: 'A2' } },
      { id: b.id, changes: { label: 'B2' } },
    ]);

    expect(updated.map((item) => item.label)).toEqual(['A2', 'B2']);
    expect(repo.list().map((item) => item.label)).toEqual(['A2', 'B2']);
  });

  it('preserves pre-existing unknown records on write and reports a corrupt diagnostic', () => {
    const unknown = { id: 'future-1', futureField: true };
    localStorage.setItem(
      'test.items',
      JSON.stringify([{ id: 'ok-1', label: 'Keep' }, unknown]),
    );

    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);
    expect(repo.list()).toEqual([{ id: 'ok-1', label: 'Keep' }]);
    expect(getStorageIssues().some((issue) => issue.kind === 'corrupt')).toBe(true);

    repo.add({ label: 'New' });
    const raw = JSON.parse(localStorage.getItem('test.items') ?? '[]') as unknown[];
    expect(raw).toHaveLength(3);
    expect(raw[2]).toEqual(unknown);
  });

  it('backs up unparseable raw data before writing valid records', () => {
    localStorage.setItem('test.items', '{broken-json');
    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);

    expect(repo.list()).toEqual([]);
    repo.add({ label: 'Fresh' });
    expect(localStorage.getItem('test.items.corruptBackup')).toBe('{broken-json');
    expect(repo.list().map((item) => item.label)).toEqual(['Fresh']);
  });

  it('reports storage quota errors cleanly instead of crashing', () => {
    const failing = createMemoryStorage();
    failing.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
    vi.stubGlobal('localStorage', failing);

    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);
    expect(() => repo.add({ label: 'Blocked' })).not.toThrow();
    expect(getStorageIssues().some((issue) => issue.kind === 'write')).toBe(true);
  });

  it('enforces strict ISO date strings and clones JSON store fallbacks', () => {
    expect(isIsoDateString('2026-12-22T12:00:00.000Z')).toBe(true);
    expect(isIsoDateString('2026-12-22T12:00:00+02:00')).toBe(true);
    expect(isIsoDateString('2026-12-22')).toBe(false);
    expect(isIsoDateString('12/22/2026')).toBe(false);

    const store = new LocalStorageJsonStore<{ tags: string[] }>(
      'test.json',
      (v): v is { tags: string[] } => typeof v === 'object' && v !== null && Array.isArray((v as { tags?: unknown }).tags),
      { tags: ['a'] },
    );
    const first = store.read();
    first.tags.push('mutated');
    expect(store.read()).toEqual({ tags: ['a'] });
  });
});
