// src/mobile/hooks/useLibrary.ts
// Hook for managing the music library

import { useState, useCallback, useEffect, useMemo } from 'react';import { Capacitor } from '@capacitor/core';
import { FileService } from '../services/FileService';
import { DatabaseService } from '../services/DatabaseService';
import { MediaStoreService } from '../services/MediaStoreService';
import { scanLock } from '../services/scanLock';
import type { Track, Artist, Album, Folder } from '../types';
import { computeMetadata } from '../../lib/computeMetadata';

interface UseLibraryReturn {
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  folders: Folder[];
  isLoading: boolean;
  isScanning: boolean;
  error: string | null;
  hasPermission: boolean;
  scanProgress: { current: number; total: number; folder: string } | null;
  refresh: () => Promise<void>;
  loadFromCache: () => Promise<boolean>;
  getTracksByArtist: (artistName: string) => Track[];
  getTracksByAlbum: (albumName: string) => Track[];
  getTracksByFolder: (folderPath: string) => Track[];
  getTrackById: (trackId: string) => Track | undefined;
}

/**
 * useLibrary - Hook for managing the music library
 */
export function useLibrary(): UseLibraryReturn {
  const [tracks, setTracks] = useState<Track[]>([]);
  // We can load artists/albums from DB directly if needed, but computing them ensures sync
  // Actually, to support "fast startup", we should load them from DB too.
  const [artists, setArtists] = useState<Artist[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [scanProgress, setScanProgress] = useState<{
    current: number;
    total: number;
    folder: string;
  } | null>(null);

  // Check permissions on mount
  useEffect(() => {
    const checkPerms = async () => {
      const granted = await FileService.checkPermissions();
      setHasPermission(granted);
    };
    checkPerms();
  }, []);

  // Compute folders from tracks (cheap enough to do in memory)
  const folders = useMemo((): Folder[] => {
    const folderMap = new Map<string, number>();

    for (const track of tracks) {
      const path = track.folderPath;
      folderMap.set(path, (folderMap.get(path) || 0) + 1);
    }

    return Array.from(folderMap.entries()).map(([path, count]) => {
      const parts = path.split('/').filter(Boolean);
      const name = parts[parts.length - 1] || 'Root';
      return {
        path,
        name,
        trackCount: count,
      };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  // Load library from Database
  const loadFromCache = useCallback(async (): Promise<boolean> => {
    try {
      setIsLoading(true);
      const [dbTracks, dbArtists, dbAlbums] = await Promise.all([
        DatabaseService.getTracks(),
        DatabaseService.getArtists(),
        DatabaseService.getAlbums()
      ]);

      if (dbTracks.length > 0) {
        setTracks(dbTracks);
        setArtists(dbArtists);
        setAlbums(dbAlbums);
        setIsLoading(false);
        return true;
      }
    } catch (e) {
      console.warn('useLibrary: Failed to load from DB', e);
    } finally {
      setIsLoading(false);
    }
    return false;
  }, []);

  // Refresh library
  const refresh = useCallback(async () => {
    // Process-wide mutex: guards against overlapping scans from this hook,
    // the native observer and the folder-scan flows.
    if (!scanLock.acquire()) return;
    setIsLoading(true);
    setError(null);

    // Load existing from DB first for instant UI
    await loadFromCache();

    setIsScanning(true);
    setScanProgress(null);

    try {
      if (!hasPermission) {
        const granted = await FileService.requestPermissions();
        if (!granted) {
          setError('Permissão de armazenamento necessária');
          return;
        }
        setHasPermission(true);
      }

      // Scan + convert (native MediaStore vs web filesystem fallback)
      let newTracks: Track[];

      if (Capacitor.isNativePlatform()) {
        newTracks = await FileService.scanLibraryNative((processed, total) => {
          setScanProgress({ current: processed, total, folder: 'Extraindo metadados...' });
        });
      } else {
        const audioFiles = await FileService.scanDefaultFolders((count, folder) => {
          setScanProgress({ current: count, total: 0, folder });
        });

        // A zero result is usually transient (permission hiccup, unmounted
        // SD card). Keep the cached library instead of wiping it.
        if (audioFiles.length === 0) {
          setError('Nenhum arquivo de áudio encontrado');
          return;
        }

        setScanProgress({ current: 0, total: audioFiles.length, folder: 'Extraindo metadados...' });

        // Convert
        newTracks = await FileService.convertToTracks(audioFiles, (processed, total) => {
          setScanProgress({ current: processed, total, folder: 'Extraindo metadados...' });
        });
      }

      if (newTracks.length === 0) {
        setError('Nenhum arquivo de áudio encontrado');
        return;
      }

      // Compute Artists and Albums
      const { computedArtists, computedAlbums } = computeMetadata(newTracks);

      // Save everything to DB
      await DatabaseService.saveLibrary(newTracks, computedArtists, computedAlbums);

      // Update State (reload from DB to ensure sort consistency)
      // Or just set state directly if we trust our local sort
      // Let's reload to be safe and use the DB's sorting logic
      await loadFromCache();

    } catch (err) {
      console.error('useLibrary: Refresh failed', err);
      setError(err instanceof Error ? err.message : 'Failed to load library');
    } finally {
      scanLock.release();
      setIsLoading(false);
      setIsScanning(false);
      setScanProgress(null);
    }
  }, [hasPermission, loadFromCache]);

  // Get tracks by artist (using in-memory filtered list for speed)
  const getTracksByArtist = useCallback((artistName: string): Track[] => {
    return tracks.filter(t => t.artist === artistName);
  }, [tracks]);

  // Get tracks by album
  const getTracksByAlbum = useCallback((albumName: string): Track[] => {
    return tracks.filter(t => t.album === albumName);
  }, [tracks]);

  // Get tracks by folder
  const getTracksByFolder = useCallback((folderPath: string): Track[] => {
    return tracks.filter(t => t.folderPath === folderPath);
  }, [tracks]);

  // Get track by ID
  const getTrackById = useCallback((trackId: string): Track | undefined => {
    return tracks.find(t => t.id === trackId);
  }, [tracks]);

  // Auto-load from DB on mount
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      loadFromCache();
    }
  }, [loadFromCache]);

  // Watch for native MediaStore changes. Debounced 5s and gated on app
  // visibility: if a change lands while backgrounded, the rescan is deferred
  // until the next time the app becomes visible. The rescan reuses refresh(),
  // whose incremental upsert (keyed by stable track id) adds new tracks,
  // updates edited ones and removes deleted ones without a full rebuild.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let pendingRescan = false;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let removeListener: (() => Promise<void>) | null = null;
    let cancelled = false;

    const triggerRescan = () => {
      if (!pendingRescan || cancelled) return;
      // A scan is already running: keep the flag parked so the media change
      // is not lost — it will be retried on the next visibility/trigger.
      if (scanLock.isLocked()) return;
      pendingRescan = false;
      refresh();
    };

    const scheduleRescan = () => {
      pendingRescan = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (document.hidden) return; // wait for visibilitychange
        triggerRescan();
      }, 5000);
    };

    const onVisibilityChange = () => {
      if (!document.hidden) triggerRescan();
    };

    MediaStoreService.watchLibrary(scheduleRescan).then((handle) => {
      if (cancelled) {
        handle.remove();
      } else {
        removeListener = handle.remove;
      }
    });

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      if (removeListener) removeListener();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refresh]);

  return {
    tracks,
    artists,
    albums,
    folders,
    isLoading,
    isScanning,
    error,
    hasPermission,
    scanProgress,
    refresh,
    loadFromCache,
    getTracksByArtist,
    getTracksByAlbum,
    getTracksByFolder,
    getTrackById,
  };
}

export default useLibrary;
