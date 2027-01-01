// src/mobile/components/CoverBackdrop.tsx
// Fullscreen backdrop built from the current track's cover art:
// blurred + saturated for ambience, crossfading between tracks,
// with a slow Ken Burns zoom that pauses with playback.
//
// Layers (bottom -> top):
//   1. Ambient halos tinted with the cover's dominant color (guarantees
//      visible glow across the whole viewport — including the bottom,
//      where artworks tend to be darkest; B&W covers fall back to the
//      brand neon hues)
//   2. The blurred cover itself (Ken Burns zoom, drift wrapper)
//   3. A single uniform scrim (the ONLY dimmer — no stacked opacities)
//
// The container is position:fixed (no transformed ancestors here) so the
// backdrop covers the FULL viewport — an absolute layer would be clipped
// at the page's bottom edge, leaving a hard cut above the navbar.

import React, { useEffect, useState } from 'react';

interface CoverBackdropProps {
    coverUrl?: string | null;
    isPlaying: boolean;
    /** Efeito Neon: slow positional drift of the blurred cover */
    drift?: boolean;
    /** Optimization: pause drift (and halo movement) to save battery */
    driftPaused?: boolean;
}

const FALLBACK_SRC = '/background.webp';
const AMBIENT_CACHE_LIMIT = 100;

const ambientCache = new Map<string, string>();

const setAmbientCache = (key: string, value: string) => {
    if (ambientCache.has(key)) {
        ambientCache.delete(key);
    }
    ambientCache.set(key, value);
    while (ambientCache.size > AMBIENT_CACHE_LIMIT) {
        const oldest = ambientCache.keys().next().value;
        if (oldest === undefined) break;
        ambientCache.delete(oldest);
    }
};

/**
 * Average color of the image via a tiny canvas sample.
 * Resolves to a CSS background for the ambient halos:
 * - colorful artwork  -> radial halos in its own (slightly lifted) hue
 * - B&W / extraction failure -> brand pink/violet halos instead
 */
const extractAmbient = (src: string): Promise<string | null> => {
    const cached = ambientCache.get(src);
    if (cached) return Promise.resolve(cached);

    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = 24;
                canvas.height = 24;
                const ctx = canvas.getContext('2d');
                if (!ctx) return resolve(null);

                ctx.drawImage(img, 0, 0, 24, 24);
                const { data } = ctx.getImageData(0, 0, 24, 24);

                let r = 0, g = 0, b = 0;
                const count = data.length / 4;
                for (let i = 0; i < data.length; i += 4) {
                    r += data[i];
                    g += data[i + 1];
                    b += data[i + 2];
                }
                r /= count;
                g /= count;
                b /= count;

                // Saturation check (HSL): grayscale artwork can't tint
                const rn = r / 255, gn = g / 255, bn = b / 255;
                const max = Math.max(rn, gn, bn);
                const min = Math.min(rn, gn, bn);
                const delta = max - min;
                const lightness = (max + min) / 2;
                const sat = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

                let bg: string;
                if (sat < 0.15) {
                    bg =
                        'linear-gradient(to top, rgba(234,56,148,0.30) 0%, transparent 45%),' +
                        'radial-gradient(circle at 10% 6%, rgba(139,92,246,0.30) 0%, transparent 48%)';
                } else {
                    // Lift dark averages so near-black covers still glow
                    const lift = 64;
                    const hex = '#' + [r, g, b]
                        .map((c) => Math.min(255, Math.round(c + lift)).toString(16).padStart(2, '0'))
                        .join('');

                    bg =
                        `linear-gradient(to top, ${hex}40 0%, transparent 45%),` +
                        `radial-gradient(circle at 10% 6%, ${hex}42 0%, transparent 48%)`;
                }
                setAmbientCache(src, bg);
                resolve(bg);
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = src;
    });
};

/** Single blurred image layer; fades itself in once decoded.
 *  The drift transform lives on a wrapper so it composes with the
 *  Ken Burns scale on the img (two elements, two transforms). */
const BackdropLayer: React.FC<{
    src: string;
    isPlaying?: boolean;
    fadeIn?: boolean;
    drift?: boolean;
    driftPaused?: boolean;
}> = ({ src, isPlaying = false, fadeIn = false, drift = false, driftPaused = false }) => {
    const [loaded, setLoaded] = useState(!fadeIn);

    return (
        <div
            className={`absolute inset-0 ${drift ? 'animate-bgdrift' : ''}`}
            style={drift && driftPaused ? { animationPlayState: 'paused' } : undefined}
        >
            <img
                src={src}
                alt=""
                aria-hidden
                draggable={false}
                onLoad={() => setLoaded(true)}
                className={`absolute inset-0 h-full w-full object-cover blur-3xl saturate-[1.9] brightness-[1.15] ${
                    fadeIn ? 'transition-opacity duration-[1400ms] ease-out' : ''
                } ${loaded ? 'opacity-100' : 'opacity-0'} ${
                    isPlaying ? 'animate-kenburns' : 'animate-kenburns [animation-play-state:paused]'
                }`}
            />
        </div>
    );
};

export const CoverBackdrop: React.FC<CoverBackdropProps> = ({ coverUrl, isPlaying, drift = false, driftPaused = false }) => {
    const [sources, setSources] = useState<{ current: string; previous: string | null }>(() => ({
        current: coverUrl || FALLBACK_SRC,
        previous: null,
    }));
    const [ambient, setAmbient] = useState<string | null>(() => ambientCache.get(coverUrl || FALLBACK_SRC) ?? null);

    useEffect(() => {
        const next = coverUrl || FALLBACK_SRC;
        setSources((s) => (s.current === next ? s : { current: next, previous: s.current }));
    }, [coverUrl]);

    useEffect(() => {
        const src = coverUrl || FALLBACK_SRC;
        const cached = ambientCache.get(src);
        if (cached) {
            setAmbient(cached);
            return;
        }
        let cancelled = false;
        extractAmbient(src).then((bg) => {
            if (!cancelled) setAmbient(bg);
        });
        return () => {
            cancelled = true;
        };
    }, [coverUrl]);

    const ambientParts = (() => {
        if (!ambient) return null;
        const commaOutsideParens = ambient.indexOf('),');
        if (commaOutsideParens === -1) return { bottom: ambient, top: null as string | null };
        return {
            bottom: ambient.slice(0, commaOutsideParens + 1),
            top: ambient.slice(commaOutsideParens + 1).trim().replace(/^,/, '').trim(),
        };
    })();

    return (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            {/* Dominant-color ambience — oversized so wandering never exposes an edge */}
            {ambientParts && (
                <>
                    <div
                        className="absolute -inset-[18%] animate-haloBottom"
                        style={{
                            background: ambientParts.bottom,
                            animationPlayState: driftPaused ? 'paused' : undefined,
                        }}
                    />
                    {ambientParts.top && (
                        <div
                            className="absolute -inset-[18%] animate-haloTop"
                            style={{
                                background: ambientParts.top,
                                animationPlayState: driftPaused ? 'paused' : undefined,
                            }}
                        />
                    )}
                </>
            )}

            {sources.previous && sources.previous !== sources.current && (
                <BackdropLayer src={sources.previous} drift={drift} driftPaused={driftPaused} />
            )}
            <BackdropLayer key={sources.current} src={sources.current} isPlaying={isPlaying} fadeIn drift={drift} driftPaused={driftPaused} />

            {/* Uniform scrim — the single dimmer over the stack */}
            <div className="absolute inset-0 bg-black/30" />
        </div>
    );
};

export default CoverBackdrop;
