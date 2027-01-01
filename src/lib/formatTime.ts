/**
 * Format seconds to mm:ss display string.
 * @param seconds - Time in seconds
 * @param fallback - Value to return for invalid input (default: '')
 */
export const formatTime = (seconds: number, fallback = ''): string => {
  if (!seconds || seconds <= 0) return fallback;
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
};
