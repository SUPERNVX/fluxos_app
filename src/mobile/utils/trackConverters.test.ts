import { describe, it, expect } from 'vitest';
import { convertToPlayerTrack } from './trackConverters';
import type { Track as LibraryTrack } from '../types';

describe('convertToPlayerTrack', () => {
  it('converts a library track to player track format', () => {
    const input: LibraryTrack = {
      id: '1',
      title: 'My Song',
      artist: 'My Artist',
      album: 'My Album',
      duration: 240,
      fileUrl: 'file:///music/song.mp3',
      coverUrl: 'cover.jpg',
      trackNumber: 1,
      folderPath: '/music',
    };

    const result = convertToPlayerTrack(input);

    expect(result).toEqual({
      id: '1',
      title: 'My Song',
      artist: 'My Artist',
      duration: 240,
      fileUrl: 'file:///music/song.mp3',
      coverUrl: 'cover.jpg',
    });
  });

  it('maps null coverUrl to undefined', () => {
    const input: LibraryTrack = {
      id: '2',
      title: 'Song',
      artist: 'Artist',
      album: 'Album',
      duration: 180,
      fileUrl: 'file:///song.mp3',
      coverUrl: null,
      trackNumber: null,
      folderPath: '/music',
    };

    const result = convertToPlayerTrack(input);
    expect(result.coverUrl).toBeUndefined();
  });

  it('preserves coverUrl when provided', () => {
    const input: LibraryTrack = {
      id: '3',
      title: 'Song',
      artist: 'Artist',
      album: 'Album',
      duration: 180,
      fileUrl: 'file:///song.mp3',
      coverUrl: 'https://example.com/cover.jpg',
      trackNumber: null,
      folderPath: '/music',
    };

    const result = convertToPlayerTrack(input);
    expect(result.coverUrl).toBe('https://example.com/cover.jpg');
  });

  it('does not include album or trackNumber fields', () => {
    const input: LibraryTrack = {
      id: '4',
      title: 'Song',
      artist: 'Artist',
      album: 'Album',
      duration: 180,
      fileUrl: 'file:///song.mp3',
      coverUrl: null,
      trackNumber: 5,
      folderPath: '/music',
    };

    const result = convertToPlayerTrack(input);
    expect(result).not.toHaveProperty('album');
    expect(result).not.toHaveProperty('trackNumber');
    expect(result).not.toHaveProperty('folderPath');
  });
});
