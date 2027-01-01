// src/mobile/services/MediaStoreService.test.ts
import { describe, it, expect } from 'vitest';
import { MediaStoreService, sniffImageMime } from './MediaStoreService';
import type { MediaStoreTrack } from './MediaStoreService';

const row: MediaStoreTrack = {
  mediaId: 42,
  title: 'Bohemian Rhapsody',
  artist: 'Queen',
  album: 'A Night at the Opera',
  albumId: 7,
  duration: 354.5,
  trackNumber: 11,
  year: 1975,
  displayName: 'Bohemian Rhapsody.mp3',
  relativePath: 'Music/Queen/A Night at the Opera/',
  contentUri: 'content://media/external/audio/media/42',
  albumArtUri: 'content://media/external/audio/albumart/7',
};

describe('MediaStoreService.toTrack', () => {
  it('maps MediaStore fields to a Track with a stable id', () => {
    const track = MediaStoreService.toTrack(row);

    expect(track.id).toBe('track_42');
    expect(track.title).toBe('Bohemian Rhapsody');
    expect(track.artist).toBe('Queen');
    expect(track.album).toBe('A Night at the Opera');
    expect(track.duration).toBe(354.5);
    expect(track.trackNumber).toBe(11);
    expect(track.fileUrl).toBe('content://media/external/audio/media/42');
    expect(track.coverUrl).toBeNull();
    expect(track.folderPath).toBe('Music/Queen/A Night at the Opera');
  });

  it('fills empty fields with the app default values', () => {
    const empty: MediaStoreTrack = {
      ...row,
      title: '',
      artist: '',
      album: '',
      relativePath: '',
    };
    const track = MediaStoreService.toTrack(empty);

    expect(track.title).toBe('Faixa Desconhecida');
    expect(track.artist).toBe('Artista Desconhecido');
    expect(track.album).toBe('Álbum Desconhecido');
    expect(track.folderPath).toBe('Root');
  });

  it('strips trailing slashes from relativePath', () => {
    const track = MediaStoreService.toTrack({ ...row, relativePath: 'Download/' });
    expect(track.folderPath).toBe('Download');
  });

  it('uses the MediaStore duration as-is (seconds)', () => {
    const track = MediaStoreService.toTrack({ ...row, duration: 0 });
    expect(track.duration).toBe(0);
  });
});

describe('sniffImageMime', () => {
  const b64 = (bytes: string) => btoa(bytes);

  it('detects PNG', () => {
    expect(sniffImageMime(b64('\x89PNG\r\n\x1a\n\x00\x00\x00\x00'))).toBe('image/png');
  });

  it('detects GIF', () => {
    expect(sniffImageMime(b64('GIF89a...'))).toBe('image/gif');
  });

  it('detects BMP', () => {
    expect(sniffImageMime(b64('BM....'))).toBe('image/bmp');
  });

  it('detects WebP', () => {
    expect(sniffImageMime(b64('RIFFxxxxWEBP...'))).toBe('image/webp');
  });

  it('defaults to JPEG for unknown or empty payloads', () => {
    expect(sniffImageMime(b64('\xff\xd8\xff\xe0...'))).toBe('image/jpeg');
    expect(sniffImageMime('')).toBe('image/jpeg');
  });
});
