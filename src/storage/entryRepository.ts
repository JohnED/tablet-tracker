export interface EntryRepository<T, TNew = Omit<T, 'id'>> {
  list(): T[];
  add(entry: TNew): T;
  update(id: string, changes: Partial<TNew>): T | undefined;
  updateMany(updates: Array<{ id: string; changes: Partial<TNew> }>): T[];
  remove(id: string): boolean;
  replaceAll(entries: T[], options?: { preserveUnknown?: boolean }): void;
  importMany(entries: T[]): void;
}
