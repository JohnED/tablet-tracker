export interface EntryRepository<T, TNew = Omit<T, 'id'>> {
  list(): T[];
  add(entry: TNew): T;
  update(id: string, changes: Partial<TNew>): T | undefined;
  remove(id: string): boolean;
  replaceAll(entries: T[]): void;
  importMany(entries: T[]): void;
}
