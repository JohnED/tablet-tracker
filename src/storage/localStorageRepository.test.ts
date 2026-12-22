import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isNonEmptyString, hasStringId, LocalStorageEntryRepository } from './localStorageRepository';

type Item = {
  id: string;
  label: string;
};

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

function isItem(value: unknown): value is Item {
  return hasStringId(value) && isNonEmptyString((value as Record<string, unknown>).label);
}

describe('LocalStorageEntryRepository', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('removes items by id and returns whether removal occurred', () => {
    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);
    const first = repo.add({ label: 'First' });
    const second = repo.add({ label: 'Second' });

    expect(repo.remove('missing')).toBe(false);
    expect(repo.remove(first.id)).toBe(true);
    expect(repo.list()).toEqual([second]);
  });

  it('replaces all items in exact order while dropping invalid entries', () => {
    const repo = new LocalStorageEntryRepository<Item>('test.items', isItem);
    const a = repo.add({ label: 'A' });
    const b = repo.add({ label: 'B' });

    repo.replaceAll([b, { id: 'bad', label: '' }, a]);
    expect(repo.list()).toEqual([b, a]);
  });
});
