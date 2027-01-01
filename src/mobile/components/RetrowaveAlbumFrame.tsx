import React from 'react';

export type FrameShape = 'circle' | 'diamond' | 'square-round';

interface RetrowaveAlbumFrameProps {
    coverUrl?: string | null;
    isPlaying: boolean;
    className?: string;
    shape?: FrameShape;
}

// SVG Masks (Data URIs)
const MASKS: Record<FrameShape, string> = {
    circle: `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><g fill="%23808"><circle cx="240" cy="240" r="240"></circle></g></svg>')`,
    diamond: `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><path d="M197.6 42.4 42.4 197.6a60 60 0 0 0 0 84.8l155.2 155.2a60 60 0 0 0 84.8 0l155.2-155.2a60 60 0 0 0 0-84.8L282.4 42.4a60 60 0 0 0-84.8 0Z" fill="%23808"></path></svg>')`,
    'square-round': `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><g fill="%23808"><rect width="480" height="480" rx="120" ry="120"></rect></g></svg>')`
};

export const RetrowaveAlbumFrame: React.FC<RetrowaveAlbumFrameProps> = ({
    coverUrl,
    isPlaying,
    className,
    shape = 'circle'
}) => {
    const maskStyle = {
        maskImage: MASKS[shape],
        WebkitMaskImage: MASKS[shape],
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat'
    };

    return (
        <div className={`relative w-full aspect-square flex items-center justify-center ${className}`}>
            {/* Outer Glow */}
            <div
                className={`absolute inset-0 bg-linear-to-b from-cyan-500/30 to-purple-600/30 blur-xl transform scale-105 ${isPlaying ? 'animate-pulse' : ''}`}
                style={maskStyle}
            />

            {/* Container with Mask */}
            <div
                className="relative w-full h-full bg-gray-900 overflow-hidden"
                style={maskStyle}
            >

                {/* Cover Image or Fallback */}
                {coverUrl ? (
                    <img
                        src={coverUrl}
                        alt="Album Cover"
                        className="w-full h-full object-cover"
                    />
                ) : (
                    /* Retrowave Placeholder */
                    <div className="w-full h-full bg-linear-to-b from-[#2b0f54] via-[#ab1a7a] to-[#ff901f] flex flex-col items-center justify-end relative overflow-hidden">
                        {/* Sun */}
                        <div className="w-32 h-32 rounded-full absolute bottom-1/3 left-1/2 -translate-x-1/2 blur-sm mask-linear-fade" style={{ background: 'linear-gradient(to top, #ff901f, #ff2975)' }} />

                        {/* Grid Floor */}
                        <div className="w-full h-1/3 bg-[linear-gradient(rgba(0,0,0,0),rgba(0,0,0,0.8)),repeating-linear-gradient(transparent_0,transparent_19px,#00ffff_20px),repeating-linear-gradient(90deg,transparent_0,transparent_19px,#00ffff_20px)] perspective-grid" />
                    </div>
                )}

                {/* Glossy Overlay */}
                <div className="absolute inset-0 bg-linear-to-br from-white/10 to-transparent pointer-events-none z-20" />
            </div>


        </div>
    );
};
