import { describe, it, expect } from 'vitest';
import { alphanumericSort } from './DatabaseService';

describe('alphanumericSort', () => {
  it('sorts letters alphabetically', () => {
    expect(alphanumericSort('apple', 'banana')).toBeLessThan(0);
    expect(alphanumericSort('banana', 'apple')).toBeGreaterThan(0);
  });

  it('sorts numbers before letters', () => {
    expect(alphanumericSort('1track', 'apple')).toBeLessThan(0);
    expect(alphanumericSort('apple', '1track')).toBeGreaterThan(0);
  });

  it('sorts numbers numerically (natural sort)', () => {
    expect(alphanumericSort('2track', '10track')).toBeLessThan(0);
    expect(alphanumericSort('10track', '2track')).toBeGreaterThan(0);
  });

  it('is case insensitive', () => {
    expect(alphanumericSort('abc', 'ABD')).toBeLessThan(0);
    expect(alphanumericSort('abd', 'ABC')).toBeGreaterThan(0);
  });

  it('returns 0 for equal strings', () => {
    expect(alphanumericSort('same', 'same')).toBe(0);
  });

  it('handles mixed numeric and alpha', () => {
    const items = ['10track', '2track', 'apple', '1track', 'banana'];
    const sorted = [...items].sort(alphanumericSort);
    expect(sorted).toEqual(['1track', '2track', '10track', 'apple', 'banana']);
  });
});
