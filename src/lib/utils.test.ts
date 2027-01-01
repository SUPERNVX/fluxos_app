import { describe, it, expect } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('merges two class names', () => {
    expect(cn('a', 'b')).toBe('a b');
  });

  it('handles undefined and falsy values', () => {
    expect(cn('a', undefined, 'b')).toBe('a b');
    expect(cn('a', null, false, 'b')).toBe('a b');
  });

  it('deduplicates tailwind classes (last wins)', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
    expect(cn('text-sm text-red-500', 'text-lg')).toBe('text-red-500 text-lg');
  });

  it('returns empty string for no inputs', () => {
    expect(cn()).toBe('');
  });

  it('handles conditional classes', () => {
    const isActive = true;
    const isDisabled = false;
    expect(cn('base', isActive && 'active', isDisabled && 'disabled')).toBe('base active');
  });
});
