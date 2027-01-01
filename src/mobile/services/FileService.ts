// src/mobile/services/FileService.ts
// Service for filesystem operations using Capacitor

import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { AUDIO_EXTENSIONS, DEFAULT_SCAN_FOLDERS, LIMITS, DEFAULT_VALUES } from '../constants';
import { MetadataService } from './MetadataService';
import { CoverArtCache } from './CoverArtCache';
import { DatabaseService } from './DatabaseService';
import { StorageService } from './StorageService';
import { MediaStoreService } from './MediaStoreService';
import type { MediaStoreTrack } from './MediaStoreService';
import { mapWithConcurrency } from '../../lib/mapWithConcurrency';
import { hashString } from '../../lib/hashString';
import type { Track, AudioFile } from '../types';

/**
 * FileService - Handles filesystem operations for audio files
 */
export const FileService = {
  /**
   * Check if storage permissions are granted
   */
  async checkPermissions(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return true; // Web platform doesn't need permissions
    }

    try {
      const status = await Filesystem.checkPermissions();
      return status.publicStorage === 'granted';
    } catch (error) {
      console.error('FileService: Permission check failed', error);
      return false;
    }
  },

  /**
   * Request storage permissions
   */
  async requestPermissions(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return true;
    }

    try {
      const request = await Filesystem.requestPermissions();
      return request.publicStorage === 'granted';
    } catch (error) {
      console.error('FileService: Permission request failed', error);
      return false;
    }
  },

  /**
   * Check if a file is an audio file based on extension
   */
  isAudioFile(filename: string): boolean {
    const lower = filename.toLowerCase();
    return AUDIO_EXTENSIONS.some(ext => lower.endsWith(ext));
  },

  /**
   * Read a single folder (non-recursive) and return audio files + subdirectories.
   */
  async scanSingleFolder(
    folderPath: string,
    directory: Directory,
  ): Promise<{ files: AudioFile[]; subdirs: string[] }> {
    const files: AudioFile[] = [];
    const subdirs: string[] = [];

    try {
      const result = await Filesystem.readdir({ path: folderPath, directory });

      for (const file of result.files) {
        if (file.type === 'directory') {
          const subPath = folderPath ? `${folderPath}/${file.name}` : file.name;
          subdirs.push(subPath);
        }
      }

      // Parallel URI resolution (same rationale as scanFolder)
      const audioNames = result.files.filter(
        (file) => file.type === 'file' && this.isAudioFile(file.name)
      );

      await Promise.all(audioNames.map(async (file) => {
        try {
          const fileUri = await Filesystem.getUri({
            path: folderPath ? `${folderPath}/${file.name}` : file.name,
            directory,
          });
          files.push({ name: file.name, path: fileUri.uri, uri: fileUri.uri });
        } catch (e) {
          console.warn(`FileService: Failed to get URI for ${file.name}`, e);
        }
      }));
    } catch (error) {
      console.warn(`FileService: Failed to scan folder ${folderPath}`, error);
    }

    return { files, subdirs };
  },

  /**
   * Scan a folder recursively for audio files.
   * Uses parallel BFS with configurable concurrency (SCAN_CONCURRENCY = 4).
   */
  async scanFolderRecursively(
    path: string,
    directory: Directory,
    onProgress?: (count: number) => void,
  ): Promise<AudioFile[]> {
    const audioFiles: AudioFile[] = [];
    const foldersToScan: string[] = [path];
    const CONCURRENCY = 4;

    while (foldersToScan.length > 0) {
      const batch = foldersToScan.splice(0, CONCURRENCY);

      const results = await Promise.all(
        batch.map(f => this.scanSingleFolder(f, directory)),
      );

      for (const result of results) {
        audioFiles.push(...result.files);
        foldersToScan.push(...result.subdirs);
      }

      if (onProgress) {
        onProgress(audioFiles.length);
      }
    }

    return audioFiles;
  },

  /**
   * Scan all default folders for audio files in parallel.
   * Uses ExternalStorage to access real /storage/emulated/0/ instead of app's private directory.
   */
  async scanDefaultFolders(
    onProgress?: (count: number, folder: string) => void
  ): Promise<AudioFile[]> {
    const scanTasks: Promise<{ files: AudioFile[]; label: string }>[] = [];

    for (const folder of DEFAULT_SCAN_FOLDERS) {
      const directory = folder.path === '' ? Directory.Documents : Directory.ExternalStorage;
      scanTasks.push(
        this.scanFolderRecursively(folder.path, directory, (count) => {
          onProgress?.(count, folder.label);
        }).then(files => ({ files, label: folder.label }))
      );
    }

    const customFolders = StorageService.getCustomFolders();
    for (const customPath of customFolders) {
      scanTasks.push(
        this.scanFolderRecursively(customPath, Directory.ExternalStorage, (count) => {
          onProgress?.(count, customPath);
        }).then(files => ({ files, label: customPath }))
      );
    }

    const results = await Promise.all(scanTasks);
    const allFiles: AudioFile[] = [];
    for (const r of results) {
      allFiles.push(...r.files);
    }

    // Remove duplicates based on URI
    const uniqueFiles = Array.from(
      new Map(allFiles.map(item => [item.uri, item])).values()
    );

    return uniqueFiles;
  },

  /**
   * Convert AudioFiles to Tracks with metadata extraction
   * Processes in batches to prevent UI blocking
   */
  async convertToTracks(
    audioFiles: AudioFile[],
    onProgress?: (processed: number, total: number) => void
  ): Promise<Track[]> {
    const tracks: Track[] = [];
    const total = audioFiles.length;

    // Process in batches
    for (let i = 0; i < total; i += LIMITS.SCAN_BATCH_SIZE) {
      const batch = audioFiles.slice(i, i + LIMITS.SCAN_BATCH_SIZE);

      const batchTracks = await Promise.all(
        batch.map(async (file) => {
          // Convert file URI for web access
          const webUrl = Capacitor.isNativePlatform()
            ? Capacitor.convertFileSrc(file.uri)
            : file.uri;

          try {
            // Pass both web URL and original URI for native file reading
            const metadata = await MetadataService.extractMetadata(webUrl, file.uri);

            return {
              // Stable ID derived from file identity so rescans don't break
              // favorites/playlists/history (native path uses track_<mediaId>)
              id: `track_${hashString(file.uri)}_${file.uri.length.toString(36)}`,
              title: metadata.title,
              artist: metadata.artist,
              album: metadata.album,
              duration: metadata.duration,
              fileUrl: file.uri,
              // Guard against raw base64 leaking into the DB when the cache
              // write failed and set() fell back to the data URL
              coverUrl: metadata.coverArt && !metadata.coverArt.startsWith('data:')
                ? metadata.coverArt
                : null,
              trackNumber: metadata.trackNumber,
              folderPath: MetadataService.getFolderPath(file.uri),
            } as Track;
          } catch {
            // Fallback track with parsed filename
            const parsed = MetadataService.parseFilename(file.name);
            return {
              id: `track_${hashString(file.uri)}_${file.uri.length.toString(36)}`,
              title: parsed.title,
              artist: parsed.artist,
              album: DEFAULT_VALUES.UNKNOWN_ALBUM,
              duration: 0,
              fileUrl: file.uri,
              coverUrl: null,
              trackNumber: null,
              folderPath: MetadataService.getFolderPath(file.uri),
            } as Track;
          }
        })
      );

      tracks.push(...batchTracks);

      // Report progress
      if (onProgress) {
        onProgress(tracks.length, total);
      }

      // Yield to UI thread between batches
      await new Promise(resolve => setTimeout(resolve, 0));
    }

    // Extract covers for tracks missing them, with bounded concurrency.
    // Guarantees covers are persisted before the library is saved to the DB.
    const inFlightCovers = new Map<string, Promise<string | null>>();

    const resolveCover = async (track: Track): Promise<string | null> => {
      // Key by the file identity: embedded cover art lives in each file, so two
      // files with the same metadata (title/album/artist) may carry different
      // artwork. Per-file keys avoid reusing the wrong cover across files.
      const cacheKey = CoverArtCache.generateKey('file', track.fileUrl);

      const cachedCover = await CoverArtCache.get(cacheKey);
      if (cachedCover) return cachedCover;

      let pending = inFlightCovers.get(cacheKey);
      if (!pending) {
        const webUrl = Capacitor.isNativePlatform()
          ? Capacitor.convertFileSrc(track.fileUrl!)
          : track.fileUrl!;
        pending = MetadataService.extractCoverArt(webUrl).then((cover) => {
          if (!cover) return null;
          // Persist the optimized WebP and return its file URI (not the raw
          // data URL) so the DB stores a small reference instead of 50-500KB.
          return CoverArtCache.set(cacheKey, cover);
        });
        inFlightCovers.set(cacheKey, pending);
      }

      return pending;
    };

    const enrichedTracks = await mapWithConcurrency(
      tracks,
      LIMITS.COVER_EXTRACTION_CONCURRENCY,
      async (track) => {
        if (track.coverUrl) return track;
        try {
          const cover = await resolveCover(track);
          // Only persist optimized file URIs to the DB. If the cache write
          // failed, set() returned the raw data URL — discard it so the DB
          // never stores multi-hundred-KB base64 blobs.
          if (cover && !cover.startsWith('data:')) {
            return { ...track, coverUrl: cover };
          }
        } catch {
          // Non-critical — track keeps no cover
        }
        return track;
      },
    );

    return enrichedTracks;
  },

  /**
   * Native scan: query the full MediaStore audio library via the
   * MediaLibrary plugin. Metadata (title/artist/album/duration/track/year)
   * comes straight from MediaStore columns — no partial reads. Only the
   * album-art pass does network/file work, bounded by concurrency, and
   * covers are persisted before the library is saved to the DB.
   */
  async scanLibraryNative(
    onProgress?: (processed: number, total: number) => void
  ): Promise<Track[]> {
    const [mediaTracks, existingTracks] = await Promise.all([
      MediaStoreService.scanAudio(),
      DatabaseService.getTracks().catch(() => [] as Track[]),
    ]);

    // Map existing tracks by ID so rescans (e.g. ContentObserver when 1 song
    // is added) can reuse known cover URLs in O(1) without touching bridge/disk
    const existingCovers = new Map<string, string>();
    for (const existing of existingTracks) {
      if (existing.coverUrl && !existing.coverUrl.startsWith('data:')) {
        existingCovers.set(existing.id, existing.coverUrl);
      }
    }

    const inFlightCovers = new Map<string, Promise<string | null>>();

    const resolveCover = async (mt: MediaStoreTrack, trackId: string): Promise<string | null> => {
      const existingCover = existingCovers.get(trackId);
      if (existingCover) return existingCover;

      // Key by the file identity (content://.../media/<id>): embedded cover art
      // is per-file, so the cache key must be unique per track.
      const cacheKey = CoverArtCache.generateKey('embed', mt.contentUri);

      const cachedCover = await CoverArtCache.get(cacheKey);
      if (cachedCover) return cachedCover;

      let pending = inFlightCovers.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          // 1. Embedded artwork (authoritative — the track's own cover).
          //    Native plugin writes WebP directly to Cache/covers and returns
          //    a ready-to-use file URL (not starting with 'data:').
          const embedded = await MediaStoreService.getEmbeddedArt(mt.contentUri);
          if (embedded && !embedded.startsWith('data:')) {
            return embedded;
          }

          let dataUrl = embedded;
          // 2. Fallback: MediaStore album art for files without embedded art.
          if (!dataUrl && mt.albumArtUri) {
            dataUrl = await this.downloadAlbumArt(mt.albumArtUri);
          }
          if (!dataUrl) return null;
          // Persist the optimized WebP and return its file URI (not the raw
          // data URL) so the DB stores a small reference instead of 50-500KB.
          return CoverArtCache.set(cacheKey, dataUrl);
        })();
        inFlightCovers.set(cacheKey, pending);
      }

      return pending;
    };

    const enrichedTracks = await mapWithConcurrency(
      mediaTracks,
      LIMITS.COVER_EXTRACTION_CONCURRENCY,
      async (mt, index) => {
        const track = MediaStoreService.toTrack(mt);
        onProgress?.(index + 1, mediaTracks.length);

        try {
          const cover = await resolveCover(mt, track.id);
          // Only persist optimized file URIs to the DB. If the cache write
          // failed, set() returned the raw data URL — discard it.
          if (cover && !cover.startsWith('data:')) {
            return { ...track, coverUrl: cover };
          }
        } catch {
          // Non-critical — track keeps no cover
        }

        return track;
      },
    );

    return enrichedTracks;
  },

  /**
   * Download an album-art image URI and return it as a data URL.
   */
  async downloadAlbumArt(albumArtUri: string | null): Promise<string | null> {
    if (!albumArtUri) return null;

    try {
      const webUrl = Capacitor.convertFileSrc(albumArtUri);
      const response = await fetch(webUrl);
      if (!response.ok) return null;
      const blob = await response.blob();
      return await blobToDataUrl(blob);
    } catch (error) {
      console.warn('FileService: Failed to download album art', error);
      return null;
    }
  },
};

/**
 * Convert a Blob to a Data URL.
 */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
