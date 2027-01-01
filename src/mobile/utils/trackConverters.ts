import type { Track as LibraryTrack } from '../types';
import type { Track as PlayerTrack } from '../hooks/usePlaybackControls';

/**
 * Convert a library track to the player track format expected by usePlaybackControls.
 */
export const convertToPlayerTrack = (track: LibraryTrack): PlayerTrack => ({
  id: track.id,
  title: track.title,
  artist: track.artist,
  duration: track.duration,
  fileUrl: track.fileUrl,
  coverUrl: track.coverUrl || undefined,
});
