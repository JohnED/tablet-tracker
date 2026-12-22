import { describe, expect, it } from 'vitest';
import {
  addCategory,
  groupByCategory,
  mergeCategories,
  normalizeCategoryName,
  UNCATEGORIZED_LABEL,
} from './exerciseCategories';
import { DEFAULT_CATEGORIES } from './exerciseTypes';

describe('exerciseCategories', () => {
  it('provides the expected default categories', () => {
    expect(DEFAULT_CATEGORIES).toEqual([
      'Rehab / Physio',
      'Strength',
      'Mobility',
      'Cardio',
      'Stretching',
    ]);
  });

  it('normalizes whitespace and deduplicates case-insensitively on add', () => {
    expect(normalizeCategoryName('  Core   Stability  ')).toBe('Core Stability');

    const added = addCategory(DEFAULT_CATEGORIES, '  Balance ');
    expect(added.error).toBeUndefined();
    expect(added.added).toBe('Balance');
    expect(added.categories).toContain('Balance');

    const duplicate = addCategory(added.categories, 'balance');
    expect(duplicate.added).toBeUndefined();
    expect(duplicate.error).toMatch(/already exists/i);

    const empty = addCategory(DEFAULT_CATEGORIES, '   ');
    expect(empty.error).toBeDefined();
  });

  it('merges defaults with custom categories without duplicates', () => {
    expect(mergeCategories(['strength', 'Balance', '  ', 'balance'])).toEqual([
      ...DEFAULT_CATEGORIES,
      'Balance',
    ]);
  });

  it('groups items by category order with Uncategorized last and omits empty groups', () => {
    const items = [
      { id: '1', category: 'Strength' },
      { id: '2' },
      { id: '3', category: 'rehab / physio' },
      { id: '4', category: 'Balance' },
      { id: '5', category: 'Strength' },
    ];

    const groups = groupByCategory(items, [...DEFAULT_CATEGORIES, 'Balance']);
    expect(groups.map((group) => [group.category, group.items.map((item) => item.id)])).toEqual([
      ['Rehab / Physio', ['3']],
      ['Strength', ['1', '5']],
      ['Balance', ['4']],
      [UNCATEGORIZED_LABEL, ['2']],
    ]);
    expect(groups[3].isUncategorized).toBe(true);
  });
});
