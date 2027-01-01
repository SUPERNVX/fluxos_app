import { describe, it, expect } from 'vitest';
import { computeMetadata } from './computeMetadata';
import type { Track } from '../mobile/types';

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: `track_${Math.random()}`,
    title: 'Test Track',
    artist: 'Test Artist',
    album: 'Test Album',
    duration: 180,
    fileUrl: 'file:///music/test.mp3',
    coverUrl: null,
    trackNumber: null,
    folderPath: '/music',
    ...overrides,
  };
}

describe('computeMetadata', () => {
  it('returns empty arrays for empty input', () => {
    const result = computeMetadata([]);
    expect(result.computedArtists).toEqual([]);
    expect(result.computedAlbums).toEqual([]);
  });

  it('computes a single artist from one track', () => {
    const result = computeMetadata([makeTrack({ artist: 'Pink Floyd' })]);
    expect(result.computedArtists).toHaveLength(1);
    expect(result.computedArtists[0].name).toBe('Pink Floyd');
    expect(result.computedArtists[0].trackCount).toBe(1);
  });

  it('groups tracks by artist', () => {
    const result = computeMetadata([
      makeTrack({ artist: 'Pink Floyd', title: 'Song 1' }),
      makeTrack({ artist: 'Pink Floyd', title: 'Song 2' }),
      makeTrack({ artist: 'Beatles', title: 'Song 3' }),
    ]);
    expect(result.computedArtists).toHaveLength(2);
    const floyd = result.computedArtists.find(a => a.name === 'Pink Floyd');
    expect(floyd?.trackCount).toBe(2);
  });

  it('computes albums from tracks', () => {
    const result = computeMetadata([
      makeTrack({ artist: 'Pink Floyd', album: 'DSOTM', title: 'Song 1' }),
      makeTrack({ artist: 'Pink Floyd', album: 'DSOTM', title: 'Song 2' }),
    ]);
    expect(result.computedAlbums).toHaveLength(1);
    expect(result.computedAlbums[0].name).toBe('DSOTM');
    expect(result.computedAlbums[0].trackCount).toBe(2);
  });

  it('skips tracks without album', () => {
    const result = computeMetadata([
      makeTrack({ album: '' }),
      makeTrack({ album: '' }),
    ]);
    expect(result.computedAlbums).toHaveLength(0);
  });

  it('groups albums by album+artist key', () => {
    const result = computeMetadata([
      makeTrack({ artist: 'A', album: 'Album1', title: 'S1' }),
      makeTrack({ artist: 'B', album: 'Album1', title: 'S2' }),
    ]);
    expect(result.computedAlbums).toHaveLength(2);
  });

  it('parses album names with underscores correctly', () => {
    const result = computeMetadata([
      makeTrack({ artist: 'Artist', album: 'My_Album_Name', title: 'S1' }),
    ]);
    expect(result.computedAlbums[0].name).toBe('My_Album_Name');
  });

  it('propagates cover art from first track that has it', () => {
    const result = computeMetadata([
      makeTrack({ artist: 'A', coverUrl: 'cover1.jpg' }),
      makeTrack({ artist: 'A', coverUrl: null }),
    ]);
    expect(result.computedArtists[0].coverUrl).toBe('cover1.jpg');
  });

  it('generates correct IDs', () => {
    const result = computeMetadata([
      makeTrack({ artist: 'Pink Floyd', album: 'Wish You Were Here' }),
    ]);
    expect(result.computedArtists[0].id).toBe('artist_Pink Floyd');
    expect(result.computedAlbums[0].id).toBe('album_Wish You Were Here_Pink Floyd');
  });
});
