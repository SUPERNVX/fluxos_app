import type { TFunction } from 'i18next';

/**
 * Calculate total duration from a list of tracks and format as human-readable string.
 * @param tracks - Array of tracks with `duration` field
 * @param t - Optional i18n translation function. If provided, output is localized.
 */
export const getTotalDuration = (
  tracks: { duration?: number }[],
  t?: TFunction,
): string => {
  const totalSeconds = tracks.reduce((acc, track) => acc + (track.duration || 0), 0);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);

  if (t) {
    if (hours > 0) return `${hours}${t('time.hour_short')} ${mins}${t('time.minute_short')}`;
    return `${mins}${t('time.minute_short')}`;
  }

  if (hours > 0) return `${hours}hr ${mins}m`;
  return `${mins}m`;
};
