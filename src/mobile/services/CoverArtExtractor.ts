// src/mobile/services/CoverArtExtractor.ts
// Service for robust cover art extraction using multiple libraries

import { MetadataService } from './MetadataService';

// Helper to check file types
const isMp3 = (filename: string) => filename.toLowerCase().endsWith('.mp3');

export class CoverArtExtractor {
    
    /**
     * Main extraction method with fallback chain
     */
    async extractCover(fileUrl: string, blob: Blob): Promise<string | null> {
        const filename = fileUrl.split('/').pop() || '';
        
        // Strategy 1: jsmediatags (Excellent for ID3v2/MP3)
        // We prioritize this for MP3s as it often handles older tags better
        if (isMp3(filename)) {
            const jsMediaResult = await this.tryJsMediaTags(blob);
            if (jsMediaResult) return jsMediaResult;
        }

        // Strategy 2: music-metadata-browser (Modern, supports many formats)
        // This is our main workhorse for everything else
        const browserResult = await this.tryBrowserMetadata(blob);
        if (browserResult) return browserResult;

        // Strategy 3: jsmediatags (Fallback for other formats if supported)
        if (!isMp3(filename)) {
            const jsMediaResult = await this.tryJsMediaTags(blob);
            if (jsMediaResult) return jsMediaResult;
        }
        
        return null;
    }

    /**
     * Strategy: jsmediatags
     */
    private async tryJsMediaTags(blob: Blob): Promise<string | null> {
        return new Promise((resolve) => {
            (async () => {
                try {
                    // Dynamic import
                    const jsmediatagsModule = await import('jsmediatags');
                    const jsmediatags = jsmediatagsModule.default || jsmediatagsModule;

                    // jsmediatags expects a File or Blob object
                    jsmediatags.read(blob, {
                        onSuccess: (tag: { tags: { picture?: { data: number[]; format: string } } }) => {
                            const tags = tag.tags;
                            if (tags.picture) {
                                const { data, format } = tags.picture;
                                let base64String = "";
                                
                                // Handle data based on type (it can be an array of bytes)
                                if (data && Array.isArray(data)) {
                                    for (let i = 0; i < data.length; i++) {
                                        base64String += String.fromCharCode(data[i]);
                                    }
                                    resolve(`data:${format};base64,${window.btoa(base64String)}`);
                                } else {
                                    resolve(null);
                                }
                            } else {
                                resolve(null);
                            }
                        },
                        onError: (error: { info?: string; type?: string }) => {
                            console.warn('jsmediatags failed:', error);
                            resolve(null);
                        }
                    });
                } catch (e) {
                    console.warn('jsmediatags exception:', e);
                    resolve(null);
                }
            })();
        });
    }

    /**
     * Strategy: music-metadata-browser
     */
    private async tryBrowserMetadata(blob: Blob): Promise<string | null> {
        try {
            // Dynamic import
            const musicMetadata = await import('music-metadata-browser');

            const metadata = await musicMetadata.parseBlob(blob);
            if (metadata.common.picture && metadata.common.picture.length > 0) {
                const picture = metadata.common.picture[0];
                const base64 = MetadataService.arrayBufferToBase64(picture.data);
                return `data:${picture.format};base64,${base64}`;
            }
        } catch (error) {
            console.warn('music-metadata-browser failed:', error);
        }
        return null;
    }
}

export const coverArtExtractor = new CoverArtExtractor();
