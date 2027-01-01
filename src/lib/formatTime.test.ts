import { describe, it, expect } from 'vitest';
import { formatTime } from './formatTime';

describe('formatTime', () => {
  it('returns fallback for 0', () => {
    expect(formatTime(0)).toBe('');
  });

  it('returns fallback for negative values', () => {
    expect(formatTime(-5)).toBe('');
    expect(formatTime(-100)).toBe('');
  });

  it('returns fallback for NaN', () => {
    expect(formatTime(NaN)).toBe('');
  });

  it('formats seconds under a minute', () => {
    expect(formatTime(30)).toBe('0:30');
    expect(formatTime(59)).toBe('0:59');
  });

  it('formats exact minutes', () => {
    expect(formatTime(60)).toBe('1:00');
    expect(formatTime(120)).toBe('2:00');
  });

  it('formats minutes and seconds', () => {
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(90)).toBe('1:30');
    expect(formatTime(3661)).toBe('61:01');
  });

  it('uses custom fallback', () => {
    expect(formatTime(0, '0:00')).toBe('0:00');
    expect(formatTime(-1, '--:--')).toBe('--:--');
    expect(formatTime(NaN, 'N/A')).toBe('N/A');
  });

  it('pads single-digit seconds', () => {
    expect(formatTime(61)).toBe('1:01');
    expect(formatTime(69)).toBe('1:09');
  });
});
