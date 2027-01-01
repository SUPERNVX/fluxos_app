// src/mobile/services/DatabaseService.ts
import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Track, Artist, Album } from '../types';
import { StorageService } from './StorageService';
import { CoverArtCache } from './CoverArtCache';

interface FluxosDB extends DBSchema {
    tracks: {
        key: string;
        value: Track;
        indexes: { 'by-title': string; 'by-artist': string; 'by-album': string };
    };
    artists: {
        key: string; // artist name
        value: Artist;
    };
    albums: {
        key: string; // album_artist key
        value: Album;
    };
    meta: {
        key: string;
        value: number;
    };
}

const DB_NAME = 'FluxosMusicDB';
const DB_VERSION = 1;

/**
 * Natural Sort Comparator for Alphanumeric Sorting
 * Numbers (0-9) come before Letters (A-Z)
 */
export const alphanumericSort = (a: string, b: string) => {
    // Check if both start with a number
    const aIsNum = /^\d/.test(a);
    const bIsNum = /^\d/.test(b);

    if (aIsNum && !bIsNum) return -1; // Numbers first
    if (!aIsNum && bIsNum) return 1;  // Numbers first

    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
};

export const DatabaseService = {
    dbPromise: null as Promise<IDBPDatabase<FluxosDB>> | null,

    async getDB() {
        if (!this.dbPromise) {
            this.dbPromise = openDB<FluxosDB>(DB_NAME, DB_VERSION, {
                upgrade(db) {
                    // Tracks Store
                    const trackStore = db.createObjectStore('tracks', { keyPath: 'id' });
                    trackStore.createIndex('by-title', 'title');
                    trackStore.createIndex('by-artist', 'artist');
                    trackStore.createIndex('by-album', 'album');

                    // Artists Store
                    db.createObjectStore('artists', { keyPath: 'name' });

                    // Albums Store
                    db.createObjectStore('albums', { keyPath: 'id' });

                    // Meta Store (for timestamps etc)
                    db.createObjectStore('meta');
                },
            }).catch((error) => {
                // Don't cache the rejection: a transient failure (quota, private
                // mode) should be retryable on the next call, not permanent.
                this.dbPromise = null;
                throw error;
            });
        }
        return this.dbPromise;
    },

    /**
     * Save library state with incremental upsert.
     * Only writes changed/added tracks and removes stale ones,
     * avoiding full clear+rewrite on every scan.
     *
     * IMPORTANT contract: `tracks` must be the COMPLETE library —
     * anything in the DB but absent here is deleted. Callers saving a
     * partial scan (e.g. one custom folder) must merge with getTracks()
     * first.
     */
    async saveLibrary(tracks: Track[], artists: Artist[], albums: Album[]) {
        const db = await this.getDB();
        const tx = db.transaction(['tracks', 'artists', 'albums', 'meta'], 'readwrite');

        // Get existing rows to compute deletions and ID migrations
        const oldTracks: Track[] = await tx.objectStore('tracks').getAll();
        const oldArtistIds: string[] = (await tx.objectStore('artists').getAllKeys()) as string[];
        const oldAlbumIds: string[] = (await tx.objectStore('albums').getAllKeys()) as string[];

        const newTrackIds = new Set(tracks.map(t => t.id));
        const newArtistIds = new Set(artists.map(a => a.name));
        const newAlbumIds = new Set(albums.map(a => a.id));

        const oldTrackMap = new Map<string, Track>();
        for (const t of oldTracks) {
            oldTrackMap.set(t.id, t);
        }

        // Upsert: only put tracks that are new or have changed fields
        for (const track of tracks) {
            const prev = oldTrackMap.get(track.id);
            if (
                !prev ||
                prev.title !== track.title ||
                prev.artist !== track.artist ||
                prev.album !== track.album ||
                prev.duration !== track.duration ||
                prev.fileUrl !== track.fileUrl ||
                prev.coverUrl !== track.coverUrl ||
                prev.trackNumber !== track.trackNumber ||
                prev.folderPath !== track.folderPath
            ) {
                tx.objectStore('tracks').put(track);
            }
        }
        for (const artist of artists) {
            tx.objectStore('artists').put(artist);
        }
        for (const album of albums) {
            tx.objectStore('albums').put(album);
        }

        // Delete stale entries
        for (const track of oldTracks) {
            if (!newTrackIds.has(track.id)) tx.objectStore('tracks').delete(track.id);
        }
        for (const name of oldArtistIds) {
            if (!newArtistIds.has(name)) tx.objectStore('artists').delete(name);
        }
        for (const id of oldAlbumIds) {
            if (!newAlbumIds.has(id)) tx.objectStore('albums').delete(id);
        }

        // Update last scan time
        tx.objectStore('meta').put(Date.now(), 'lastScanned');
        await tx.done;

        // Migrate user references when a known file changed ID (e.g. legacy
        // Date.now()-based web IDs replaced by stable hash IDs): favorites,
        // playlists and recently-played keep pointing at the same file.
        if (oldTracks.length > 0) {
            const fileUrlToOldId = new Map<string, string>();
            for (const t of oldTracks) {
                if (t.fileUrl && !newTrackIds.has(t.id)) fileUrlToOldId.set(t.fileUrl, t.id);
            }
            if (fileUrlToOldId.size > 0) {
                const renames = new Map<string, string>();
                for (const t of tracks) {
                    if (!t.fileUrl) continue;
                    const oldId = fileUrlToOldId.get(t.fileUrl);
                    if (oldId && oldId !== t.id) renames.set(oldId, t.id);
                }
                if (renames.size > 0) {
                    StorageService.remapTrackIds(renames);
                }
            }
        }

        // Garbage-collect orphaned cover files whose keys are no longer
        // referenced by any live track. Fire-and-forget: never blocks the
        // scan completion path.
        CoverArtCache.pruneOrphans(tracks.map((t) => t.coverUrl)).catch(() => {
            // Non-fatal housekeeping
        });
    },

    /**
     * Get all tracks sorted alphanumerically
     */
    async getTracks(): Promise<Track[]> {
        const db = await this.getDB();
        const tracks = await db.getAll('tracks');

        // Sort in memory (fast enough for <20k tracks)
        return tracks.sort((a, b) => alphanumericSort(a.title, b.title));
    },

    async getArtists(): Promise<Artist[]> {
        const db = await this.getDB();
        const artists = await db.getAll('artists');
        return artists.sort((a, b) => alphanumericSort(a.name, b.name));
    },

    async getAlbums(): Promise<Album[]> {
        const db = await this.getDB();
        const albums = await db.getAll('albums');
        return albums.sort((a, b) => alphanumericSort(a.name, b.name));
    },

    /**
     * Clear entire database
     */
    async clearDatabase() {
        const db = await this.getDB();
        const tx = db.transaction(['tracks', 'artists', 'albums', 'meta'], 'readwrite');
        await Promise.all([
            tx.objectStore('tracks').clear(),
            tx.objectStore('artists').clear(),
            tx.objectStore('albums').clear(),
            tx.objectStore('meta').clear(),
        ]);
        await tx.done;
    },

    /**
     * Search tracks using IndexedDB index (faster than in-memory filter for large libraries)
     * Uses cursor-based iteration for memory efficiency
     */
    async searchTracks(query: string, limit: number = 50): Promise<Track[]> {
        if (!query || query.trim().length === 0) return [];

        const db = await this.getDB();
        const normalizedQuery = query.toLowerCase().trim();
        const results: Track[] = [];

        // Use a cursor to iterate - more memory efficient than getAll
        const tx = db.transaction('tracks', 'readonly');
        const store = tx.objectStore('tracks');

        let cursor = await store.openCursor();
        while (cursor && results.length < limit) {
            const track = cursor.value;

            // Check if title, artist, or album matches
            if (
                track.title.toLowerCase().includes(normalizedQuery) ||
                track.artist.toLowerCase().includes(normalizedQuery) ||
                track.album.toLowerCase().includes(normalizedQuery)
            ) {
                results.push(track);
            }

            cursor = await cursor.continue();
        }

        return results.sort((a, b) => alphanumericSort(a.title, b.title));
    },

    /**
     * Search artists by name
     */
    async searchArtists(query: string, limit: number = 20): Promise<Artist[]> {
        if (!query || query.trim().length === 0) return [];

        const db = await this.getDB();
        const normalizedQuery = query.toLowerCase().trim();
        const results: Artist[] = [];

        const tx = db.transaction('artists', 'readonly');
        let cursor = await tx.objectStore('artists').openCursor();

        while (cursor && results.length < limit) {
            if (cursor.value.name.toLowerCase().includes(normalizedQuery)) {
                results.push(cursor.value);
            }
            cursor = await cursor.continue();
        }

        return results.sort((a, b) => alphanumericSort(a.name, b.name));
    },

    /**
     * Search albums by name or artist
     */
    async searchAlbums(query: string, limit: number = 20): Promise<Album[]> {
        if (!query || query.trim().length === 0) return [];

        const db = await this.getDB();
        const normalizedQuery = query.toLowerCase().trim();
        const results: Album[] = [];

        const tx = db.transaction('albums', 'readonly');
        let cursor = await tx.objectStore('albums').openCursor();

        while (cursor && results.length < limit) {
            const album = cursor.value;
            if (
                album.name.toLowerCase().includes(normalizedQuery) ||
                album.artist.toLowerCase().includes(normalizedQuery)
            ) {
                results.push(album);
            }
            cursor = await cursor.continue();
        }

        return results.sort((a, b) => alphanumericSort(a.name, b.name));
    }
};
