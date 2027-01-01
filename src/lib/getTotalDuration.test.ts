import { describe, it, expect, vi } from 'vitest';
import { getTotalDuration } from './getTotalDuration';

describe('getTotalDuration', () => {
  it('returns 0m for empty array', () => {
    expect(getTotalDuration([])).toBe('0m');
  });

  it('formats minutes only', () => {
    expect(getTotalDuration([{ duration: 60 }])).toBe('1m');
    expect(getTotalDuration([{ duration: 180 }])).toBe('3m');
  });

  it('formats hours and minutes', () => {
    expect(getTotalDuration([{ duration: 3600 }])).toBe('1hr 0m');
    expect(getTotalDuration([{ duration: 5400 }])).toBe('1hr 30m');
  });

  it('sums multiple tracks', () => {
    expect(getTotalDuration([
      { duration: 3600 },
      { duration: 1800 },
    ])).toBe('1hr 30m');
  });

  it('treats undefined duration as 0', () => {
    expect(getTotalDuration([{ duration: undefined }])).toBe('0m');
  });

  it('treats 0 duration as 0', () => {
    expect(getTotalDuration([{ duration: 0 }])).toBe('0m');
  });

  it('uses i18n t function when provided', () => {
    const t = vi.fn((key: string) => {
      const translations: Record<string, string> = {
        'time.hour_short': 'h',
        'time.minute_short': 'min',
      };
      return translations[key] || key;
    });

    expect(getTotalDuration([{ duration: 3600 }], t as never)).toBe('1h 0min');
    expect(getTotalDuration([{ duration: 120 }], t as never)).toBe('2min');
  });

  it('handles large numbers of tracks', () => {
    const tracks = Array.from({ length: 100 }, () => ({ duration: 60 }));
    expect(getTotalDuration(tracks)).toBe('1hr 40m');
  });
});
