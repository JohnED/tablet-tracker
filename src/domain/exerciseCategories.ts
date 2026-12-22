import { DEFAULT_CATEGORIES } from './exerciseTypes';

export const UNCATEGORIZED_LABEL = 'Uncategorized';

export type CategoryGroup<T> = {
  category: string;
  isUncategorized: boolean;
  items: T[];
};

export function normalizeCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function findCategoryCaseInsensitive(
  categories: readonly string[],
  name: string,
): string | undefined {
  const target = normalizeCategoryName(name).toLowerCase();
  if (!target) return undefined;
  return categories.find((category) => normalizeCategoryName(category).toLowerCase() === target);
}

export function addCategory(
  categories: readonly string[],
  rawName: string,
): { categories: string[]; added?: string; error?: string } {
  const normalized = normalizeCategoryName(rawName);
  if (!normalized) {
    return { categories: [...categories], error: 'Category name cannot be empty.' };
  }

  const existing = findCategoryCaseInsensitive(categories, normalized);
  if (existing) {
    return {
      categories: [...categories],
      error: `"${existing}" already exists.`,
    };
  }

  return {
    categories: [...categories, normalized],
    added: normalized,
  };
}

export function mergeCategories(
  custom: readonly string[],
  defaults: readonly string[] = DEFAULT_CATEGORIES,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const raw of [...defaults, ...custom]) {
    const normalized = normalizeCategoryName(raw);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }

  return result;
}

export function groupByCategory<T extends { category?: string }>(
  items: readonly T[],
  categoryOrder: readonly string[] = DEFAULT_CATEGORIES,
): CategoryGroup<T>[] {
  const orderedKeys: string[] = [];
  const displayNames = new Map<string, string>();
  const buckets = new Map<string, T[]>();

  for (const raw of categoryOrder) {
    const normalized = normalizeCategoryName(raw);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (!displayNames.has(key)) {
      displayNames.set(key, normalized);
      orderedKeys.push(key);
    }
  }

  const uncategorized: T[] = [];

  for (const item of items) {
    const normalized = item.category ? normalizeCategoryName(item.category) : '';
    if (!normalized) {
      uncategorized.push(item);
      continue;
    }

    const key = normalized.toLowerCase();
    if (!displayNames.has(key)) {
      displayNames.set(key, normalized);
      orderedKeys.push(key);
    }

    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }

  const groups: CategoryGroup<T>[] = [];
  for (const key of orderedKeys) {
    const groupItems = buckets.get(key);
    if (groupItems && groupItems.length > 0) {
      groups.push({
        category: displayNames.get(key) ?? key,
        isUncategorized: false,
        items: groupItems,
      });
    }
  }

  if (uncategorized.length > 0) {
    groups.push({
      category: UNCATEGORIZED_LABEL,
      isUncategorized: true,
      items: uncategorized,
    });
  }

  return groups;
}
