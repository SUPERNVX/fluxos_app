/**
 * Image Processor - Optimizes cover art images for storage and display
 * 
 * Features:
 * - Resize to thumbnail (400x400px max)
 * - Convert to WebP format (80% quality)
 * - Fallback to JPEG for unsupported browsers
 * 
 * @file src/mobile/utils/imageProcessor.ts
 */

const THUMBNAIL_SIZE = 400;
const WEBP_QUALITY = 0.90;
const JPEG_QUALITY = 0.85;

/**
 * Check if browser supports WebP encoding
 */
function canUseWebP(): boolean {
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const dataUrl = canvas.toDataURL('image/webp');
        return dataUrl.startsWith('data:image/webp');
    } catch {
        return false;
    }
}

// Cache the result since it won't change during runtime
let webpSupported: boolean | null = null;

function isWebPSupported(): boolean {
    if (webpSupported === null) {
        webpSupported = canUseWebP();
    }
    return webpSupported;
}

/**
 * Convert a Data URL to a Blob
 */
function dataUrlToBlob(dataUrl: string): Blob {
    const parts = dataUrl.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const binary = atob(parts[1]);
    const array = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
        array[i] = binary.charCodeAt(i);
    }

    return new Blob([array], { type: mime });
}

/**
 * Load an image from a Data URL
 */
function loadImage(dataUrl: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = dataUrl;
    });
}

/**
 * Resize and optionally convert image to WebP/JPEG
 * 
 * @param dataUrl - Original image as Data URL
 * @param maxSize - Maximum dimension (width or height)
 * @returns Optimized image as Blob with mime type
 */
export async function processImage(
    dataUrl: string,
    maxSize: number = THUMBNAIL_SIZE
): Promise<{ blob: Blob; mimeType: string; extension: string }> {
    try {
        const img = await loadImage(dataUrl);

        // Calculate new dimensions maintaining aspect ratio
        let width = img.width;
        let height = img.height;

        if (width > maxSize || height > maxSize) {
            if (width > height) {
                height = Math.round((height / width) * maxSize);
                width = maxSize;
            } else {
                width = Math.round((width / height) * maxSize);
                height = maxSize;
            }
        }

        // Create canvas and draw resized image
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Failed to get canvas context');
        }

        // Use high-quality image smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to WebP if supported, otherwise JPEG
        const useWebP = isWebPSupported();
        const mimeType = useWebP ? 'image/webp' : 'image/jpeg';
        const quality = useWebP ? WEBP_QUALITY : JPEG_QUALITY;
        const extension = useWebP ? 'webp' : 'jpg';

        // Convert canvas to blob
        return new Promise((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve({ blob, mimeType, extension });
                    } else {
                        reject(new Error('Failed to create blob from canvas'));
                    }
                },
                mimeType,
                quality
            );
        });
    } catch (error) {
        console.warn('imageProcessor: Failed to process image, using original', error);
        // Fallback: return original as blob
        const blob = dataUrlToBlob(dataUrl);
        const mimeType = blob.type || 'image/jpeg';
        const extension = mimeType.includes('webp') ? 'webp' : 'jpg';
        return { blob, mimeType, extension };
    }
}

/**
 * Process cover art and return as binary Blob
 * More efficient for file storage
 */
export async function processCoverArtToBlob(
    dataUrl: string
): Promise<{ blob: Blob; extension: string }> {
    const { blob, extension } = await processImage(dataUrl);
    return { blob, extension };
}
