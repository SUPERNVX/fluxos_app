// src/mobile/services/StorageService.ts
// Centralized localStorage service for the Fluxos mobile music player

import { STORAGE_KEYS, LIMITS } from '../constants';
import type { Playlist, RecentTrack } from '../types';

/**
 * StorageService - Centralized localStorage operations with type safety
 */
export const StorageService = {
  /**
   * Generic get operation with type safety and default value
   */
  get<T>(key: string, defaultValue: T): T {
    try {
      const item = localStorage.getItem(key);
      if (item === null) return defaultValue;
      return JSON.parse(item) as T;
    } catch (error) {
      console.warn(`StorageService: Failed to get ${key}`, error);
      return defaultValue;
    }
  },

  /**
   * Generic set operation with error handling
   */
  set<T>(key: string, value: T): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`StorageService: Failed to set ${key}`, error);
      return false;
    }
  },

  /**
   * Remove a key from storage
   */
  remove(key: string): boolean {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (error) {
      console.warn(`StorageService: Failed to remove ${key}`, error);
      return false;
    }
  },

  // ============ Favorites ============

  getFavorites(): string[] {
    return this.get<string[]>(STORAGE_KEYS.FAVORITES, []);
  },

  setFavorites(trackIds: string[]): boolean {
    return this.set(STORAGE_KEYS.FAVORITES, trackIds);
  },

  addFavorite(trackId: string): boolean {
    const favorites = this.getFavorites();
    if (!favorites.includes(trackId)) {
      favorites.push(trackId);
      return this.setFavorites(favorites);
    }
    return true;
  },

  removeFavorite(trackId: string): boolean {
    const favorites = this.getFavorites();
    const filtered = favorites.filter(id => id !== trackId);
    return this.setFavorites(filtered);
  },

  isFavorite(trackId: string): boolean {
    return this.getFavorites().includes(trackId);
  },

  /**
   * Remap track IDs across all user references (favorites, playlists,
   * recently-played). Used when a track's stable ID changes but the
   * underlying file is the same (e.g. legacy ID scheme migration).
   */
  remapTrackIds(mapping: Map<string, string>): void {
    if (mapping.size === 0) return;

    const remap = (id: string): string => mapping.get(id) ?? id;

    const favorites = this.getFavorites();
    if (favorites.length > 0) {
      this.setFavorites([...new Set(favorites.map(remap))]);
    }

    const recent = this.getRecentlyPlayed();
    if (recent.length > 0) {
      const seen = new Set<string>();
      const remapped = recent
        .map((r) => ({ ...r, trackId: remap(r.trackId) }))
        .filter((r) => {
          if (seen.has(r.trackId)) return false;
          seen.add(r.trackId);
          return true;
        });
      this.set(STORAGE_KEYS.RECENTLY_PLAYED, remapped);
    }

    const playlists = this.getPlaylists();
    if (playlists.length > 0) {
      let changed = false;
      for (const p of playlists) {
        if (p.trackIds.some((id) => mapping.has(id))) {
          p.trackIds = [...new Set(p.trackIds.map(remap))];
          p.updatedAt = Date.now();
          changed = true;
        }
      }
      if (changed) this.savePlaylists(playlists);
    }
  },

  // ============ Recently Played ============

  getRecentlyPlayed(): RecentTrack[] {
    return this.get<RecentTrack[]>(STORAGE_KEYS.RECENTLY_PLAYED, []);
  },

  addRecentlyPlayed(trackId: string): boolean {
    const recent = this.getRecentlyPlayed();
    
    // Remove existing entry for this track (deduplication)
    const filtered = recent.filter(r => r.trackId !== trackId);
    
    // Add new entry at the beginning
    const newEntry: RecentTrack = {
      trackId,
      playedAt: Date.now(),
    };
    filtered.unshift(newEntry);
    
    // Limit to max entries
    const limited = filtered.slice(0, LIMITS.RECENTLY_PLAYED_MAX);
    
    return this.set(STORAGE_KEYS.RECENTLY_PLAYED, limited);
  },

  clearRecentlyPlayed(): boolean {
    return this.set(STORAGE_KEYS.RECENTLY_PLAYED, []);
  },

  // ============ Playlists ============

  getPlaylists(): Playlist[] {
    return this.get<Playlist[]>(STORAGE_KEYS.PLAYLISTS, []);
  },

  savePlaylists(playlists: Playlist[]): boolean {
    return this.set(STORAGE_KEYS.PLAYLISTS, playlists);
  },

  createPlaylist(name: string, initialTrackIds: string[] = []): Playlist | null {
    const playlists = this.getPlaylists();
    const newPlaylist: Playlist = {
      id: `playlist_${Date.now()}`,
      name,
      trackIds: [...new Set(initialTrackIds)],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    playlists.push(newPlaylist);
    if (this.savePlaylists(playlists)) {
      return newPlaylist;
    }
    return null;
  },

  deletePlaylist(playlistId: string): boolean {
    const playlists = this.getPlaylists();
    const filtered = playlists.filter(p => p.id !== playlistId);
    return this.savePlaylists(filtered);
  },

  addTrackToPlaylist(playlistId: string, trackId: string): boolean {
    const playlists = this.getPlaylists();
    const playlist = playlists.find(p => p.id === playlistId);
    if (!playlist) return false;
    
    if (!playlist.trackIds.includes(trackId)) {
      playlist.trackIds.push(trackId);
      playlist.updatedAt = Date.now();
      return this.savePlaylists(playlists);
    }
    return true;
  },

  removeTrackFromPlaylist(playlistId: string, trackId: string): boolean {
    const playlists = this.getPlaylists();
    const playlist = playlists.find(p => p.id === playlistId);
    if (!playlist) return false;
    
    playlist.trackIds = playlist.trackIds.filter(id => id !== trackId);
    playlist.updatedAt = Date.now();
    return this.savePlaylists(playlists);
  },

  // ============ Custom Folders ============

  getCustomFolders(): string[] {
    return this.get<string[]>(STORAGE_KEYS.CUSTOM_FOLDERS, []);
  },

  setCustomFolders(folders: string[]): boolean {
    return this.set(STORAGE_KEYS.CUSTOM_FOLDERS, folders);
  },

  addCustomFolder(folder: string): boolean {
    const folders = this.getCustomFolders();
    if (!folders.includes(folder)) {
      folders.push(folder);
      return this.setCustomFolders(folders);
    }
    return true;
  },

};

export default StorageService;
