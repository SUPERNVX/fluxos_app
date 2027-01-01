// src/mobile/components/AudioSilenceKeeper.tsx
// Component that plays silence using a standard <audio> element 
// to keep the WebView alive and prevent audio stuttering in background

import React, { useEffect, useRef } from 'react';

interface AudioSilenceKeeperProps {
    isPlaying: boolean;
}

const AudioSilenceKeeper: React.FC<AudioSilenceKeeperProps> = ({ isPlaying }) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // 1 second of silent WAV data
    const silenceSrc = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAP8A/v8BAAAA";

    useEffect(() => {
        if (isPlaying) {
            audioRef.current?.play().catch(() => {
                // Autoplay might be blocked until user interaction
                // But since music is already playing, the user has interacted.
            });
        } else {
            audioRef.current?.pause();
        }
    }, [isPlaying]);

    return (
        <audio
            ref={audioRef}
            src={silenceSrc}
            loop
            preload="auto"
            style={{
                position: 'absolute',
                width: '1px',
                height: '1px',
                opacity: '0.001',
                pointerEvents: 'none',
                zIndex: -1
            }}
        />
    );
};

export default AudioSilenceKeeper;
