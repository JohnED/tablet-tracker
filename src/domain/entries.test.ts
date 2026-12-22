import { describe, expect, it } from 'vitest';
import {
  createId,
  getPainScaleEntry,
  isPainLevel,
  PAIN_SCALE,
  sortByOccurredAtDesc,
  sortByStartedAtDesc,
} from './entries';
import type { PainCheckIn } from './entries';

describe('domain/entries', () => {
  it('defines the 1-10 clinical pain scale with required anchor labels', () => {
    expect(PAIN_SCALE).toHaveLength(10);
    expect(PAIN_SCALE[0].level).toBe(1);
    expect(PAIN_SCALE[0].term).toBe('Very Mild');
    expect(PAIN_SCALE[9].level).toBe(10);
    expect(PAIN_SCALE[9].term).toBe('Unimaginable / Unspeakable');
    expect(getPainScaleEntry(6)?.term).toBe('Intense');
    expect(getPainScaleEntry(0)).toBeUndefined();
  });

  it('validates pain levels as integers between 1 and 10', () => {
    expect(isPainLevel(1)).toBe(true);
    expect(isPainLevel(10)).toBe(true);
    expect(isPainLevel(0)).toBe(false);
    expect(isPainLevel(11)).toBe(false);
    expect(isPainLevel(3.5)).toBe(false);
    expect(isPainLevel('4')).toBe(false);
  });

  it('creates unique non-empty IDs', () => {
    const a = createId();
    const b = createId();
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toBe(b);
  });

  it('sorts occurredAt and startedAt lists in reverse-chronological order without mutating input', () => {
    const items = [
      { id: '1', occurredAt: '2026-12-22T08:00:00.000Z' },
      { id: '2', occurredAt: '2026-12-22T12:00:00.000Z' },
      { id: '3', occurredAt: '2026-12-22T09:30:00.000Z' },
    ];
    expect(sortByOccurredAtDesc(items).map((item) => item.id)).toEqual(['2', '3', '1']);
    expect(items.map((item) => item.id)).toEqual(['1', '2', '3']);

    const checkIns: PainCheckIn[] = [
      {
        id: 'a',
        startedAt: '2026-12-22T07:00:00.000Z',
        painLevel: 3,
        createdAt: '2026-12-22T07:00:00.000Z',
      },
      {
        id: 'b',
        startedAt: '2026-12-22T14:00:00.000Z',
        painLevel: 5,
        createdAt: '2026-12-22T14:00:00.000Z',
      },
    ];
    expect(sortByStartedAtDesc(checkIns).map((item) => item.id)).toEqual(['b', 'a']);
  });
});
