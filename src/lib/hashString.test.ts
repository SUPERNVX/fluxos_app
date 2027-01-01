import { describe, it, expect } from 'vitest';
import { hashString } from './hashString';

describe('hashString', () => {
  it('is deterministic for the same input', () => {
    expect(hashString('file:///music/song.mp3')).toBe(hashString('file:///music/song.mp3'));
  });

  it('produces different hashes for different inputs', () => {
    expect(hashString('file:///a.mp3')).not.toBe(hashString('file:///b.mp3'));
  });

  it('handles empty strings', () => {
    // FNV-1a offset basis (0x811c9dc5) in base36
    expect(hashString('')).toBe('ztntfp');
  });

  it('handles unicode input without throwing', () => {
    const a = hashString('música 🎵 ção');
    expect(typeof a).toBe('string');
    expect(a.length).toBeGreaterThan(0);
    expect(hashString('música 🎵 ção')).toBe(a);
  });

  it('returns base36 output', () => {
    expect(hashString('test')).toMatch(/^[0-9a-z]+$/);
  });
});
