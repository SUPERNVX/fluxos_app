import { describe, it, expect } from 'vitest';
import { FileService } from './FileService';

describe('FileService.isAudioFile', () => {
  it('accepts .mp3', () => {
    expect(FileService.isAudioFile('song.mp3')).toBe(true);
  });

  it('accepts .MP3 (case insensitive)', () => {
    expect(FileService.isAudioFile('song.MP3')).toBe(true);
  });

  it('accepts .wav', () => {
    expect(FileService.isAudioFile('recording.wav')).toBe(true);
  });

  it('accepts .m4a', () => {
    expect(FileService.isAudioFile('track.m4a')).toBe(true);
  });

  it('accepts .flac', () => {
    expect(FileService.isAudioFile('lossless.flac')).toBe(true);
  });

  it('accepts .ogg', () => {
    expect(FileService.isAudioFile('vorbis.ogg')).toBe(true);
  });

  it('accepts .aac', () => {
    expect(FileService.isAudioFile('aac.aac')).toBe(true);
  });

  it('rejects .png', () => {
    expect(FileService.isAudioFile('image.png')).toBe(false);
  });

  it('rejects .txt', () => {
    expect(FileService.isAudioFile('readme.txt')).toBe(false);
  });

  it('rejects file with no extension', () => {
    expect(FileService.isAudioFile('noextension')).toBe(false);
  });
});
