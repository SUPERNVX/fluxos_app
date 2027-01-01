// src/mobile/services/MediaStoreService.ts
// Bridge to the native MediaLibrary plugin (MediaStore scan on Android).

import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { Track } from '../types';
import { DEFAULT_VALUES } from '../constants';

export interface MediaStoreTrack {
  mediaId: number;
  title: string;
  artist: string;
  album: string;
  albumId: number | null;
  duration: number;
  trackNumber: number | null;
  year: number | null;
  displayName: string;
  relativePath: string;
  contentUri: string;
  albumArtUri: string | null;
}

export interface MediaLibraryPlugin {
  scanAudio(): Promise<{ tracks: MediaStoreTrack[] }>;
  getEmbeddedArt(options: { uri: string }): Promise<{ fileUri?: string; art?: string }>;
  addListener(
    eventName: 'libraryChanged',
    listenerFunc: () => void,
  ): Promise<PluginListenerHandle>;
}

const MediaLibrary = registerPlugin<MediaLibraryPlugin>('MediaLibrary');

/**
 * Map a raw MediaStore row to a Track.
 * IDs are derived from the stable MediaStore media id (no Date.now), so they
 * survive rescans and keep playlists/favorites/recently-played consistent.
 */
function toTrack(mediaTrack: MediaStoreTrack): Track {
  return {
    id: `track_${mediaTrack.mediaId}`,
    title: mediaTrack.title || DEFAULT_VALUES.UNKNOWN_TITLE,
    artist: mediaTrack.artist || DEFAULT_VALUES.UNKNOWN_ARTIST,
    album: mediaTrack.album || DEFAULT_VALUES.UNKNOWN_ALBUM,
    duration: mediaTrack.duration || 0,
    fileUrl: mediaTrack.contentUri,
    coverUrl: null, // filled by the cover pass in FileService.scanLibraryNative
    trackNumber: mediaTrack.trackNumber,
    folderPath: normalizeFolderPath(mediaTrack.relativePath),
  };
}

function normalizeFolderPath(relativePath: string): string {
  const clean = (relativePath || '').replace(/\/+$/g, '');
  return clean || 'Root';
}

/**
 * Sniff the image mime type from base64-encoded bytes (magic numbers), since
 * MediaMetadataRetriever does not report the picture format.
 */
export function sniffImageMime(base64: string): string {
  let head = '';
  try {
    // 16 base64 chars decode to 12 bytes — enough for RIFF....WEBP.
    head = atob(base64.slice(0, 16));
  } catch {
    return 'image/jpeg';
  }

  if (head.startsWith('\x89PNG')) return 'image/png';
  if (head.startsWith('GIF8')) return 'image/gif';
  if (head.startsWith('BM')) return 'image/bmp';
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp';
  return 'image/jpeg';
}

export const MediaStoreService = {
  isAvailable(): boolean {
    return Capacitor.isNativePlatform();
  },

  /** Map a raw MediaStore row to a Track. */
  toTrack(mediaTrack: MediaStoreTrack): Track {
    return toTrack(mediaTrack);
  },

  /** Query the full MediaStore audio library (single native query). */
  async scanAudio(): Promise<MediaStoreTrack[]> {
    const result = await MediaLibrary.scanAudio();
    return result.tracks || [];
  },

  /**
   * Extract the cover art embedded in a single file (per-file, always the
   * track's own artwork). When the native plugin writes the optimized WebP
   * directly to Cache/covers, returns its converted WebView URL; otherwise
   * falls back to a data URL or null when the file has none.
   */
  async getEmbeddedArt(contentUri: string): Promise<string | null> {
    try {
      const result = await MediaLibrary.getEmbeddedArt({ uri: contentUri });
      if (result?.fileUri) {
        return Capacitor.convertFileSrc(result.fileUri);
      }
      const art = result?.art;
      if (!art) return null;
      return `data:${sniffImageMime(art)};base64,${art}`;
    } catch (error) {
      console.warn('MediaStoreService: getEmbeddedArt failed', error);
      return null;
    }
  },

  /**
   * Subscribe to native MediaStore change notifications (new/removed/edited
   * audio files). The JS layer is responsible for debouncing and gating on
   * app visibility before running a rescan.
   */
  async watchLibrary(callback: () => void): Promise<{ remove: () => Promise<void> }> {
    const listener = await MediaLibrary.addListener('libraryChanged', callback);
    return {
      remove: async () => {
        await listener.remove();
      },
    };
  },
} as const;

export default MediaStoreService;
