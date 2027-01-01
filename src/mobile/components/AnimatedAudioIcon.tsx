// src/mobile/components/AnimatedAudioIcon.tsx
// Animated audio lines icon for playing state

import React from 'react';

const AnimatedAudioIcon: React.FC<{ className?: string }> = ({ className = '' }) => {
    return (
        <div className={`inline-flex items-center justify-center gap-0.5 ${className}`}>
            <div className="w-0.5 h-3 bg-current rounded-full animate-audioLine1" style={{ backfaceVisibility: 'hidden' }} />
            <div className="w-0.5 h-3 bg-current rounded-full animate-audioLine2" style={{ backfaceVisibility: 'hidden' }} />
            <div className="w-0.5 h-3 bg-current rounded-full animate-audioLine3" style={{ backfaceVisibility: 'hidden' }} />
            <div className="w-0.5 h-3 bg-current rounded-full animate-audioLine4" style={{ backfaceVisibility: 'hidden' }} />
        </div>
    );
};

export default AnimatedAudioIcon;
