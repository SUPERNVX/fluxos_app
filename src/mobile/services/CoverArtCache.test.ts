import { describe, it, expect } from 'vitest';
import { CoverArtCache } from './CoverArtCache';

describe('CoverArtCache.generateKey', () => {
  it('generates key from artist and album', () => {
    const key = CoverArtCache.generateKey('Artist', 'Album');
    expect(key).toBe('artist_album_');
  });

  it('includes title when provided', () => {
    const key = CoverArtCache.generateKey('Artist', 'Album', 'Title');
    expect(key).toBe('artist_album_title');
  });

  it('replaces spaces with underscores', () => {
    const key = CoverArtCache.generateKey('A B', 'C D');
    expect(key).toBe('a_b_c_d_');
  });

  it('lowercases all values', () => {
    const key = CoverArtCache.generateKey('PINK FLOYD', 'DSOTM');
    expect(key).toBe('pink_floyd_dsotm_');
  });

  it('handles empty strings with default', () => {
    const key = CoverArtCache.generateKey('', '');
    expect(key).toBe('unknown_unknown_');
  });

  it('handles special characters', () => {
    const key = CoverArtCache.generateKey('AC/DC', 'Highway to Hell');
    expect(key).toBe('ac_dc_highway_to_hell_');
  });

  it('trims whitespace', () => {
    const key = CoverArtCache.generateKey(' Artist ', ' Album ');
    expect(key).toBe('artist_album_');
  });
});
