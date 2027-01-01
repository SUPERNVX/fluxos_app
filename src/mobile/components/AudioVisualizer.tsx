// src/mobile/components/AudioVisualizer.tsx
// Bar visualizer inspired by ElevenLabs, adapted for music progress display

import React, { useEffect, useRef, useMemo } from 'react';

interface AudioVisualizerProps {
    progress: number; // 0 to 1
    isPlaying: boolean;
    barCount?: number;
    className?: string;
}

// Generate static waveform pattern (pseudo-random but consistent)
const generateWaveformPattern = (count: number, seed: number = 42): number[] => {
    const pattern: number[] = [];
    let value = seed;

    for (let i = 0; i < count; i++) {
        // Simple pseudo-random generator for consistent pattern
        value = (value * 1103515245 + 12345) & 0x7fffffff;
        const normalized = (value % 100) / 100;

        // Create a more musical waveform shape (higher in middle, lower at edges)
        const position = i / count;
        const envelope = Math.sin(position * Math.PI) * 0.5 + 0.5;
        const height = 0.2 + (normalized * 0.6 + envelope * 0.2);

        pattern.push(height);
    }

    return pattern;
};

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
    progress,
    isPlaying,
    barCount = 48,
    className = '',
}) => {
    const animationRef = useRef<number>(0);
    const barsRef = useRef<HTMLDivElement>(null);
    const animationValuesRef = useRef<number[]>([]);

    // Generate static waveform pattern (memoized)
    const waveformPattern = useMemo(() => generateWaveformPattern(barCount), [barCount]);

    // Initialize animation values
    useEffect(() => {
        if (animationValuesRef.current.length !== barCount) {
            animationValuesRef.current = waveformPattern.map(() => 0);
        }
    }, [barCount, waveformPattern]);

    // Animate bars when playing.
    // When paused, the loop converges heights to their static values and then
    // STOPS — no point writing styles at 60fps for an idle visualizer.
    useEffect(() => {
        if (!barsRef.current) return;

        const bars = barsRef.current.children;

        const animate = () => {
            const time = Date.now() / 1000;
            let maxDelta = 0;

            for (let i = 0; i < bars.length; i++) {
                const bar = bars[i] as HTMLElement;
                const baseHeight = waveformPattern[i];

                let height: number;

                if (isPlaying) {
                    // Animated height when playing - subtle wave effect
                    const wave = Math.sin(time * 3 + i * 0.3) * 0.15;
                    const pulse = Math.sin(time * 5 + i * 0.5) * 0.1;
                    height = baseHeight + wave + pulse;
                    height = Math.max(0.15, Math.min(1, height));
                } else {
                    // Static height when paused
                    height = baseHeight;
                }

                // Smooth transition
                const currentHeight = animationValuesRef.current[i] || baseHeight;
                const targetHeight = height;
                const smoothedHeight = currentHeight + (targetHeight - currentHeight) * 0.15;
                animationValuesRef.current[i] = smoothedHeight;
                maxDelta = Math.max(maxDelta, Math.abs(targetHeight - currentHeight));

                bar.style.height = `${smoothedHeight * 100}%`;
            }

            if (!isPlaying && maxDelta < 0.001) {
                animationRef.current = 0;
                return; // Converged while paused — stop the loop
            }

            animationRef.current = requestAnimationFrame(animate);
        };

        animationRef.current = requestAnimationFrame(animate);

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, [isPlaying, waveformPattern]);

    // Calculate which bar index represents the progress point
    const progressBarIndex = Math.floor(progress * barCount);

    // Bars only change visually when the active progress bar changes — memoize
    // against the bucket so sub-bar progress ticks skip reconciling 48 styled nodes
    const bars = useMemo(
        () =>
            waveformPattern.map((_, index) => {
                const isPast = index < progressBarIndex;
                const isCurrent = index === progressBarIndex;

                return (
                    <div
                        key={index}
                        className="flex-1 rounded-full transition-colors duration-150"
                        style={{
                            height: '50%',
                            minWidth: '3px',
                            maxWidth: '8px',
                            borderRadius: '2px', // More digital look
                            backgroundColor: isPast || isCurrent
                                ? '#FF00FF' // Neon Magenta
                                : '#00FFFF', // Neon Cyan
                            opacity: isCurrent ? 1 : (isPast ? 0.9 : 0.6),
                            boxShadow: isCurrent
                                ? '0 0 15px #FF00FF, 0 0 30px #FF00FF, 0 0 45px #FF00FF'
                                : isPast
                                    ? '0 0 10px rgba(255, 0, 255, 0.8)'
                                    : '0 0 8px rgba(0, 255, 255, 0.5)',
                            transform: isCurrent ? 'scaleY(1.4)' : 'none',
                        }}
                    />
                );
            }),
        [waveformPattern, progressBarIndex],
    );

    return (
        <div className={`relative w-full h-12 flex items-center ${className}`}>
            <div
                ref={barsRef}
                className="flex items-center justify-between w-full h-full gap-[2px]"
            >
                {bars}
            </div>
        </div>
    );
};
