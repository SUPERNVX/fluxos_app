// src/mobile/services/MetadataService.ts
// Service for extracting ID3 metadata from audio files with optimized partial reads

import { DEFAULT_VALUES } from '../constants';
import type { TrackMetadata } from '../types';
import { coverArtExtractor } from './CoverArtExtractor';
import { CoverArtCache } from './CoverArtCache';

// Constants for partial file reading
const HEADER_SIZE = 256 * 1024; // 256KB - covers most ID3v2 headers
const FOOTER_SIZE = 128 * 1024; // 128KB - for ID3v1 and APE tags at end

/**
 * MetadataService - Extracts metadata from audio files using partial reads
 * 
 * Optimization: Uses HTTP Range Requests to read only the first and last
 * portions of files where metadata typically resides, avoiding full file downloads.
 */
export const MetadataService = {
  /**
   * Extract metadata from an audio file URL using optimized partial reads
   * @param webUrl - The web-accessible URL (converted via Capacitor.convertFileSrc)
   * @param originalUri - Original file:// URI (used for filename parsing fallback)
   */
  async extractMetadata(webUrl: string, originalUri?: string): Promise<TrackMetadata> {
    const filenameSource = originalUri || webUrl;

    try {
      // Try partial read first (much faster for large files)
      const partialResult = await this.extractMetadataPartial(webUrl);

      if (partialResult) {
        const parsed = this.parseFilename(filenameSource);

        const finalTitle = partialResult.title || parsed.title;
        const finalArtist = partialResult.artist || parsed.artist;
        const finalAlbum = partialResult.album || DEFAULT_VALUES.UNKNOWN_ALBUM;

        const cacheKey = CoverArtCache.generateKey(finalArtist, finalAlbum, finalTitle);
        let coverArt = await CoverArtCache.get(cacheKey);

        if (!coverArt && partialResult.coverArt) {
          // Persist the optimized WebP and store only the file URI, never the
          // raw data URL, so the DB stays small. On failure set() returns the
          // data URL — discard it; the cover pass in FileService retries.
          const storedCover = await CoverArtCache.set(cacheKey, partialResult.coverArt);
          coverArt = storedCover.startsWith('data:') ? null : storedCover;
        }
        // If no cover yet, leave coverArt null — the awaited cover pass in
        // FileService.convertToTracks extracts and persists it before saving.

        return {
          title: finalTitle,
          artist: finalArtist,
          album: finalAlbum,
          trackNumber: partialResult.trackNumber,
          duration: partialResult.duration,
          coverArt,
          year: partialResult.year,
        };
      }

      // Fallback: filename parsing (no cover). Cover extraction is handled
      // by the awaited cover pass in FileService.convertToTracks.
      const parsed = this.parseFilename(filenameSource);
      return {
        title: parsed.title,
        artist: parsed.artist,
        album: DEFAULT_VALUES.UNKNOWN_ALBUM,
        trackNumber: null,
        duration: 0,
        coverArt: null,
      };

    } catch (error) {
      console.error('[MetadataService] Error:', error);
      const parsed = this.parseFilename(filenameSource);
      return {
        title: parsed.title,
        artist: parsed.artist,
        album: DEFAULT_VALUES.UNKNOWN_ALBUM,
        trackNumber: null,
        duration: 0,
        coverArt: null,
      };
    }
  },

  /**
   * Extract metadata using partial file reads (Range Requests)
   */
  async extractMetadataPartial(webUrl: string): Promise<TrackMetadata | null> {
    try {
      // First, get the file size with a HEAD request
      const headResponse = await fetch(webUrl, { method: 'HEAD' });
      if (!headResponse.ok) {
        return null;
      }

      const contentLength = headResponse.headers.get('content-length');
      const acceptRanges = headResponse.headers.get('accept-ranges');

      // Check if server supports range requests
      if (!acceptRanges || acceptRanges === 'none' || !contentLength) {
        return null;
      }

      const fileSize = parseInt(contentLength, 10);

      // For small files, just read the whole thing
      if (fileSize <= HEADER_SIZE + FOOTER_SIZE) {
        return null;
      }

      // Read the header portion (first 256KB)
      const headerResponse = await fetch(webUrl, {
        headers: {
          'Range': `bytes=0-${HEADER_SIZE - 1}`
        }
      });

      if (!headerResponse.ok && headerResponse.status !== 206) {
        return null;
      }

      const headerBlob = await headerResponse.blob();

      // Try to parse metadata from header
      let metadata = await this.parseMetadataFromBlob(headerBlob);

      // If we didn't get enough info, try reading the footer too
      if (!metadata || (!metadata.title && !metadata.artist)) {
        const footerStart = fileSize - FOOTER_SIZE;
        const footerResponse = await fetch(webUrl, {
          headers: {
            'Range': `bytes=${footerStart}-${fileSize - 1}`
          }
        });

        if (footerResponse.ok || footerResponse.status === 206) {
          const footerBlob = await footerResponse.blob();
          // Combine header and footer for parsing
          const combinedBlob = new Blob([headerBlob, footerBlob]);
          metadata = await this.parseMetadataFromBlob(combinedBlob);
        }
      }

      return metadata;

    } catch (error) {
      console.warn('[MetadataService] Partial read failed:', error);
      return null;
    }
  },

  /**
   * Parse metadata from a Blob using music-metadata-browser
   */
  async parseMetadataFromBlob(blob: Blob): Promise<TrackMetadata | null> {
    try {
      const musicMetadata = await import('music-metadata-browser');
      const metadata = await musicMetadata.parseBlob(blob);
      const common = metadata.common;
      const format = metadata.format;

      let coverArt: string | null = null;

      // Extract cover art if available
      if (common.picture && common.picture.length > 0) {
        const picture = common.picture[0];
        coverArt = this.pictureToDataUrl(picture);
      }

      return {
        title: common.title || undefined,
        artist: common.artist || undefined,
        album: common.album || undefined,
        trackNumber: common.track?.no || null,
        duration: format.duration || 0,
        coverArt,
        year: common.year,
      };
    } catch {
      // Unparseable headers are expected for exotic formats — fall back to
      // the filename-based metadata path.
      return null;
    }
  },

  /**
   * Convert a picture object to Data URL
   */
  pictureToDataUrl(picture: { data: Uint8Array; format: string }): string {
    const base64 = this.arrayBufferToBase64(picture.data);
    return `data:${picture.format};base64,${base64}`;
  },

  /**
   * Extract only cover art from an audio file
   */
  async extractCoverArt(fileUrl: string): Promise<string | null> {
    try {
      const response = await fetch(fileUrl);
      if (!response.ok) return null;

      const blob = await response.blob();
      return await coverArtExtractor.extractCover(fileUrl, blob);
    } catch (error) {
      console.warn('MetadataService: Failed to extract cover art', error);
      return null;
    }
  },

  /**
   * Parse filename to extract title and artist
   */
  parseFilename(fileUrl: string): { title: string; artist: string } {
    try {
      const urlParts = fileUrl.split('/');
      let filename = urlParts[urlParts.length - 1];
      filename = decodeURIComponent(filename);

      const extensionIndex = filename.lastIndexOf('.');
      if (extensionIndex > 0) {
        filename = filename.substring(0, extensionIndex);
      }

      filename = filename.replace(/\[.*?\]/g, '').trim();
      filename = filename.replace(/\s+/g, ' ');

      const separators = [' - ', ' – ', ' — ', '_-_'];
      for (const sep of separators) {
        if (filename.includes(sep)) {
          const parts = filename.split(sep);
          if (parts.length >= 2) {
            return {
              artist: parts[0].trim(),
              title: parts.slice(1).join(sep).trim(),
            };
          }
        }
      }

      return {
        title: filename.trim() || DEFAULT_VALUES.UNKNOWN_TITLE,
        artist: DEFAULT_VALUES.UNKNOWN_ARTIST,
      };
    } catch {
      return {
        title: DEFAULT_VALUES.UNKNOWN_TITLE,
        artist: DEFAULT_VALUES.UNKNOWN_ARTIST,
      };
    }
  },

  /**
   * Convert ArrayBuffer to base64 string
   */
  arrayBufferToBase64(buffer: Uint8Array): string {
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;

    if (len < 32768) {
      let binary = '';
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    }

    const chunkSize = 32768;
    let result = '';

    for (let i = 0; i < len; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
      let binary = '';
      for (let j = 0; j < chunk.length; j++) {
        binary += String.fromCharCode(chunk[j]);
      }
      result += binary;
    }

    return btoa(result);
  },

  /**
   * Get folder path from file URL
   */
  getFolderPath(fileUrl: string): string {
    try {
      const urlParts = fileUrl.split('/');
      urlParts.pop();
      return urlParts.join('/');
    } catch {
      return '';
    }
  },
};

export default MetadataService;
