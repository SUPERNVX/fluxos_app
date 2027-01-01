import { describe, it, expect } from 'vitest';
import { MetadataService } from './MetadataService';

describe('MetadataService.parseFilename', () => {
  it('parses "Artist - Title" format', () => {
    expect(MetadataService.parseFilename('Artist - Title.mp3')).toEqual({
      artist: 'Artist',
      title: 'Title',
    });
  });

  it('parses "Artist – Title" (en-dash)', () => {
    expect(MetadataService.parseFilename('Artist – Title.mp3')).toEqual({
      artist: 'Artist',
      title: 'Title',
    });
  });

  it('parses "Artist — Title" (em-dash)', () => {
    expect(MetadataService.parseFilename('Artist — Title.mp3')).toEqual({
      artist: 'Artist',
      title: 'Title',
    });
  });

  it('parses "Artist_-_Title" format', () => {
    expect(MetadataService.parseFilename('Artist_-_Title.mp3')).toEqual({
      artist: 'Artist',
      title: 'Title',
    });
  });

  it('strips brackets from filename', () => {
    expect(MetadataService.parseFilename('Artist [Remix] - Title.mp3')).toEqual({
      artist: 'Artist',
      title: 'Title',
    });
  });

  it('returns unknown artist for no separator', () => {
    const result = MetadataService.parseFilename('no-separator.mp3');
    expect(result.artist).toBe('Artista Desconhecido');
  });

  it('handles URL-encoded filenames', () => {
    const result = MetadataService.parseFilename('Artist%20Name%20-%20Song%20Title.mp3');
    expect(result.artist).toBe('Artist Name');
    expect(result.title).toBe('Song Title');
  });
});

describe('MetadataService.getFolderPath', () => {
  it('returns parent directory', () => {
    expect(MetadataService.getFolderPath('music/Artist/track.mp3')).toBe('music/Artist');
  });

  it('returns empty for single-level path', () => {
    expect(MetadataService.getFolderPath('track.mp3')).toBe('');
  });
});

describe('MetadataService.arrayBufferToBase64', () => {
  it('encodes small buffer correctly', () => {
    const input = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
    const result = MetadataService.arrayBufferToBase64(input);
    expect(result).toBe(btoa('Hello'));
  });

  it('returns empty string for empty buffer', () => {
    const result = MetadataService.arrayBufferToBase64(new Uint8Array(0));
    expect(result).toBe('');
  });

  it('handles binary data', () => {
    const input = new Uint8Array([0, 1, 2, 255, 254, 253]);
    const result = MetadataService.arrayBufferToBase64(input);
    const decoded = atob(result);
    expect(decoded.charCodeAt(0)).toBe(0);
    expect(decoded.charCodeAt(3)).toBe(255);
  });
});
