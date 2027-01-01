// src/mobile/services/CoverArtCache.ts
// Optimized caching for cover art using binary WebP files
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { processCoverArtToBlob } from '../utils/imageProcessor';

const CACHE_DIR = 'covers';
// Bounded memory tier: file URIs are small strings; the cap exists so a
// pathological key churn can't grow the map indefinitely.
const MEMORY_CACHE_LIMIT = 100;

class CoverArtCacheService {
    private memoryCache: Map<string, string> = new Map();
    private initialized = false;

    constructor() {
        this.init();
    }

    private async init() {
        try {
            // Create cache directory if it doesn't exist
            await Filesystem.mkdir({
                path: CACHE_DIR,
                directory: Directory.Cache,
                recursive: true
            });
            this.initialized = true;
        } catch {
            // Directory may already exist; treat any mkdir outcome as ready
            // (individual writes will surface real permission/quota errors).
            this.initialized = true;
        }
    }

    /** LRU insert: refresh recency and evict the oldest entry over the limit. */
    private touchMemoryCache(key: string, value: string): void {
        if (this.memoryCache.has(key)) {
            this.memoryCache.delete(key);
        }
        this.memoryCache.set(key, value);
        while (this.memoryCache.size > MEMORY_CACHE_LIMIT) {
            const oldest = this.memoryCache.keys().next().value;
            if (oldest === undefined) break;
            this.memoryCache.delete(oldest);
        }
    }

    /**
     * Generate a cache key based on metadata
     */
    generateKey(artist: string, album: string, title?: string): string {
        const cleanArtist = (artist || 'unknown').toLowerCase().trim();
        const cleanAlbum = (album || 'unknown').toLowerCase().trim();
        const cleanTitle = (title || '').toLowerCase().trim();

        const source = `${cleanArtist}_${cleanAlbum}_${cleanTitle}`;
        return source.replace(/[^a-z0-9]/g, '_');
    }

    /**
     * Get cover art URL from cache
     */
    async get(key: string): Promise<string | null> {
        if (!this.initialized) await this.init();

        // 1. Check memory cache (fastest)
        if (this.memoryCache.has(key)) {
            return this.memoryCache.get(key)!;
        }

        // 2. Check filesystem for WebP or JPG
        try {
            // Try WebP first (preferred)
            let filePath = `${CACHE_DIR}/${key}.webp`;
            let exists = false;

            try {
                await Filesystem.stat({ path: filePath, directory: Directory.Cache });
                exists = true;
            } catch {
                // Try JPEG fallback
                filePath = `${CACHE_DIR}/${key}.jpg`;
                try {
                    await Filesystem.stat({ path: filePath, directory: Directory.Cache });
                    exists = true;
                } catch {
                    // Not found
                }
            }

            if (exists) {
                // Return file URI that can be used directly in <img src>
                const result = await Filesystem.getUri({
                    path: filePath,
                    directory: Directory.Cache
                });

                const fileUrl = Capacitor.convertFileSrc(result.uri);
                this.touchMemoryCache(key, fileUrl);
                return fileUrl;
            }
        } catch {
            // Not found
        }

        return null;
    }

    /**
     * Save cover art to cache with processing (blocks on resize+WebP) and
     * return the optimized file URI for storage (avoids raw data URLs in DB).
     * On failure, returns the raw data URL so callers can decide whether to
     * persist it — but never caches it in memory (raw base64 blobs would pin
     * hundreds of KB per entry).
     * @param key - Cache key
     * @param dataUrl - Original image as Data URL
     * @returns Optimized file URI (web URL), or the raw data URL on failure
     */
    async set(key: string, dataUrl: string): Promise<string> {
        if (!dataUrl || !key) return dataUrl;
        if (!this.initialized) await this.init();

        try {
            const { blob, extension } = await processCoverArtToBlob(dataUrl);
            const base64Data = await this.blobToBase64(blob);

            const filePath = `${CACHE_DIR}/${key}.${extension}`;

            await Filesystem.writeFile({
                path: filePath,
                data: base64Data,
                directory: Directory.Cache,
            });

            const result = await Filesystem.getUri({
                path: filePath,
                directory: Directory.Cache,
            });

            const fileUrl = Capacitor.convertFileSrc(result.uri);
            this.touchMemoryCache(key, fileUrl);
            return fileUrl;

        } catch (error) {
            console.warn('CoverArtCache: Failed to write optimized image', error);
            return dataUrl;
        }
    }

    /**
     * Delete cached cover files that no live track references.
     * Keys are extracted from the tracks' persisted cover URLs, so every key
     * scheme ('embed'/contentUri, 'file'/fileUrl, tag-based) is handled.
     * @param coverUrls - The coverUrl values of all live tracks
     * @returns Number of orphaned files deleted
     */
    async pruneOrphans(coverUrls: Array<string | null | undefined>): Promise<number> {
        if (!this.initialized) await this.init();

        const liveStems = new Set<string>();
        for (const url of coverUrls) {
            if (!url || url.startsWith('data:') || url.startsWith('blob:')) continue;
            const fileName = url.split('/').pop() ?? '';
            const stem = fileName.split('?')[0].split('.')[0];
            if (stem) liveStems.add(stem);
        }

        try {
            const result = await Filesystem.readdir({
                path: CACHE_DIR,
                directory: Directory.Cache,
            });

            let deleted = 0;
            for (const entry of result.files) {
                const stem = entry.name.split('.')[0];
                if (liveStems.has(stem)) continue;
                try {
                    await Filesystem.deleteFile({
                        path: `${CACHE_DIR}/${entry.name}`,
                        directory: Directory.Cache,
                    });
                    deleted++;
                } catch {
                    // Individual delete failures are non-fatal
                }
            }

            // Evict stale memory entries too
            if (deleted > 0 && this.memoryCache.size > 0) {
                for (const key of [...this.memoryCache.keys()]) {
                    const stem = key.split('.')[0];
                    if (!liveStems.has(stem)) this.memoryCache.delete(key);
                }
            }

            return deleted;
        } catch (error) {
            console.warn('CoverArtCache: pruneOrphans failed', error);
            return 0;
        }
    }

    /**
     * Convert Blob to base64 string (without data URL prefix)
     */
    private blobToBase64(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const result = reader.result as string;
                // Remove the data URL prefix (e.g., "data:image/webp;base64,")
                const base64 = result.split(',')[1] || result;
                resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }

    /**
     * Clear all cached covers
     */
    async clear(): Promise<void> {
        this.memoryCache.clear();
        try {
            await Filesystem.rmdir({
                path: CACHE_DIR,
                directory: Directory.Cache,
                recursive: true
            });
            await this.init();
        } catch {
            // Ignore errors
        }
    }
}

export const CoverArtCache = new CoverArtCacheService();
