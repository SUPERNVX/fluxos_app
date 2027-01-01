import { describe, it, expect } from 'vitest';
import { mapWithConcurrency } from './mapWithConcurrency';

describe('mapWithConcurrency', () => {
  it('maps all items and preserves input order', async () => {
    const input = [1, 2, 3, 4, 5];
    const result = await mapWithConcurrency(input, 2, async (n) => n * 2);
    expect(result).toEqual([2, 4, 6, 8, 10]);
  });

  it('respects the concurrency limit', async () => {
    let active = 0;
    let maxActive = 0;

    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    await mapWithConcurrency(input, 3, async (n) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 10));
      active -= 1;
      return n;
    });

    expect(maxActive).toBeLessThanOrEqual(3);
    expect(maxActive).toBe(3);
  });

  it('handles an empty array', async () => {
    const result = await mapWithConcurrency([], 4, async (n: number) => n);
    expect(result).toEqual([]);
  });

  it('handles limit larger than the array length', async () => {
    const input = [1, 2];
    const result = await mapWithConcurrency(input, 10, async (n) => n + 1);
    expect(result).toEqual([2, 3]);
  });

  it('clamps a limit of zero or negative to one', async () => {
    const input = [1, 2, 3];
    const result = await mapWithConcurrency(input, 0, async (n) => n * 10);
    expect(result).toEqual([10, 20, 30]);
  });

  it('propagates rejections', async () => {
    await expect(
      mapWithConcurrency([1, 2, 3], 2, async (n) => {
        if (n === 2) throw new Error('boom');
        return n;
      }),
    ).rejects.toThrow('boom');
  });
});
