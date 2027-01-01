import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlayer, usePlayerProgress } from '../context/PlayerContext';
import { useLibraryContext } from '../context/LibraryContext';
import { useSettings } from '../context/SettingsContext';
import { AudioVisualizer } from '../components/AudioVisualizer';
import { formatTime } from '../../lib/formatTime';
import AudioVisualizerDrawer from '../components/AudioVisualizerDrawer';
import QueueDrawer from '../components/QueueDrawer';
import { VideoProgressBar } from '../../UI/video-progress-bar';
import { useTranslation } from 'react-i18next';
import { RetrowaveAlbumFrame } from '../components/RetrowaveAlbumFrame';
import CoverBackdrop from '../components/CoverBackdrop';
import { useVisibility } from '../hooks/useVisibility';

const PlayerPage: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { currentTrack, isPlaying, isLoading, togglePlay, nextTrack, prevTrack, seek } = usePlayer();
    const { isFavorite, toggleFavorite } = useLibraryContext();
    const { currentTime, duration, progress, originalDuration } = usePlayerProgress();
    const { visualizationMode, setVisualizationMode, coverShape, neonMode } = useSettings();
    const isInBackground = useVisibility();
    const [driftPaused, setDriftPaused] = useState(false);
    const [isQueueOpen, setIsQueueOpen] = useState(false);
    const pauseTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (isInBackground) {
            pauseTimerRef.current = setTimeout(() => setDriftPaused(true), 5000);
        } else {
            if (pauseTimerRef.current) {
                clearTimeout(pauseTimerRef.current);
                pauseTimerRef.current = null;
            }
            setDriftPaused(false);
        }
        return () => {
            if (pauseTimerRef.current) {
                clearTimeout(pauseTimerRef.current);
                pauseTimerRef.current = null;
            }
        };
    }, [isInBackground]);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const wasPlayingRef = React.useRef(false);

    // Pause audio while scrubbing to prevent stutter
    const handleScrubStart = () => {
        wasPlayingRef.current = isPlaying;
        if (isPlaying) togglePlay();
    };

    const handleScrubEnd = () => {
        if (wasPlayingRef.current) togglePlay();
    };

    // Fallback if no track selected
    if (!currentTrack) {
        return (
            <div className="flex h-[calc(100dvh-7rem)] items-center justify-center bg-black">
                <div className="border border-neon-cyan p-8 rounded-lg shadow-[0_0_20px_rgba(0,255,255,0.2)] bg-black/80 backdrop-blur-sm">
                    <p className="text-neon-cyan font-display tracking-widest uppercase text-xl animate-pulse text-center">
                        {t('player.select_track')}
                    </p>
                    <p className="text-neon-magenta opacity-70 text-xs text-center mt-2 font-mono">
                        INSERT COIN TO START
                    </p>
                </div>
            </div>
        );
    }

    // Show loading indicator
    if (isLoading) {
        return (
            <div className="flex h-[calc(100dvh-7rem)] items-center justify-center bg-black">
                <div className="flex flex-col items-center gap-6">
                    <div className="w-16 h-16 border-4 border-neon-cyan border-t-transparent rounded-full animate-spin shadow-neon-cyan"></div>
                    <p className="text-neon-magenta font-display tracking-widest text-lg animate-pulse">{t('common.loading')}...</p>
                </div>
            </div>
        );
    }

    const showSpectrogram = visualizationMode === 'spectrogram' || visualizationMode === 'both';
    const showProgressBar = visualizationMode === 'progressBar' || visualizationMode === 'both';

    return (
        <div className="relative w-full h-[calc(100dvh-7rem)] overflow-hidden bg-black font-sans select-none">
            {/* Dynamic backdrop: blurred current cover with Ken Burns zoom */}
            <CoverBackdrop coverUrl={currentTrack.coverUrl} isPlaying={isPlaying} drift={neonMode} driftPaused={driftPaused} />

            {/* Main Layout Container */}
            <div className="relative z-10 flex flex-col h-full w-full max-w-md mx-auto px-6 pb-5">

                {/* Header */}
                <header className="flex justify-between items-center py-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2 rounded-full hover:bg-cyan-500/10 transition-colors active:scale-95 text-neon-cyan"
                    >
                        <span className="material-icons-round text-3xl drop-shadow-[0_0_5px_rgba(0,255,255,0.8)]">keyboard_arrow_down</span>
                    </button>

                    <div className="text-xs tracking-[0.3em] font-display text-neon-cyan uppercase drop-shadow-[0_0_5px_rgba(0,255,255,0.8)]">
                        {t('player.now_playing')}
                    </div>

                    <button
                        onClick={() => setIsDrawerOpen(true)}
                        className="p-2 rounded-full hover:bg-cyan-500/10 transition-colors active:scale-95 text-neon-cyan"
                    >
                        <span className="material-icons-round text-2xl drop-shadow-[0_0_5px_rgba(0,255,255,0.8)]">more_vert</span>
                    </button>
                </header>

                {/* Flexible spacer above the art — slightly larger than the
                    bottom one so the block sits a touch below center */}
                <div className="grow-[1.3]" />

                {/* Album Art (centered) */}
                <div className="flex items-center justify-center py-2">
                    <div className="w-full max-w-[72%]">
                        <RetrowaveAlbumFrame
                            coverUrl={currentTrack.coverUrl}
                            isPlaying={isPlaying}
                            shape={coverShape}
                        />
                    </div>
                </div>

                {/* Track Info */}
                <div className="text-center px-4 w-full overflow-visible">
                    <div className="relative w-full overflow-hidden whitespace-nowrap h-12 flex items-center justify-center">
                        {currentTrack.title.length > 20 ? (
                            <h1 className="font-display text-3xl font-bold tracking-wider inline-block leading-[1.2] pb-[0.1em]">
                                <span className="animate-marquee-infinite pr-8">
                                    <span className="text-chrome">{currentTrack.title}</span><span className="mx-8 text-chrome">{currentTrack.title}</span>
                                </span>
                            </h1>
                        ) : (
                            <h1 className="font-display text-3xl font-bold tracking-wider inline-block text-chrome leading-[1.2] pb-[0.1em]">
                                {currentTrack.title}
                            </h1>
                        )}
                    </div>
                    <p className="font-body text-neon-magenta font-bold tracking-widest uppercase text-sm mt-1 drop-shadow-[0_0_5px_rgba(255,0,255,0.6)]">
                        {currentTrack.artist}
                    </p>
                </div>

                {/* Flexible spacer below the info — art+info center as a block */}
                <div className="grow" />

                {/* Visualizer / Progress HUD */}
                <section className="w-full mb-5">
                    {showSpectrogram && (
                        <div
                            className={`relative mb-3 touch-none ${visualizationMode === 'both' ? 'cursor-pointer' : ''}`}
                            onTouchStart={(e) => {
                                if (visualizationMode !== 'both' && visualizationMode !== 'spectrogram') return;
                                const rect = e.currentTarget.getBoundingClientRect();
                                const x = e.touches[0].clientX - rect.left;
                                const percentage = Math.max(0, Math.min(1, x / rect.width));
                                seek(percentage * originalDuration);
                            }}
                            onTouchMove={(e) => {
                                if (visualizationMode !== 'both' && visualizationMode !== 'spectrogram') return;
                                const rect = e.currentTarget.getBoundingClientRect();
                                const x = e.touches[0].clientX - rect.left;
                                const percentage = Math.max(0, Math.min(1, x / rect.width));
                                seek(percentage * originalDuration);
                            }}
                            onClick={visualizationMode === 'both' ? (e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const x = e.clientX - rect.left;
                                const percentage = x / rect.width;
                                seek(percentage * originalDuration);
                            } : undefined}
                        >
                            <AudioVisualizer
                                progress={progress}
                                isPlaying={isPlaying && !isInBackground}
                                barCount={48}
                            />
                        </div>
                    )}

                    {showSpectrogram && (
                        <div className="flex justify-between text-[10px] font-mono text-cyan-300/80 px-1 -mt-1 mb-1 drop-shadow-[0_0_3px_rgba(0,255,255,0.6)]">
                            <span>{formatTime(currentTime)}</span>
                            <span>{formatTime(duration)}</span>
                        </div>
                    )}

                    {showProgressBar && (
                        <div className="w-full">
                            <VideoProgressBar
                                currentTime={currentTime}
                                duration={duration}
                                onSeek={seek}
                                onScrubStart={handleScrubStart}
                                onScrubEnd={handleScrubEnd}
                                className="retrowave-slider"
                            />
                        </div>
                    )}
                </section>

                {/* Controls */}
                <div className="flex items-center justify-between px-2 mb-2">
                    <button
                        onClick={() => toggleFavorite(currentTrack.id)}
                        className={`p-2.5 rounded-full hover:bg-white/5 active:scale-90 transition-all ${
                            isFavorite(currentTrack.id)
                                ? 'text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]'
                                : 'text-gray-400 hover:text-red-400'
                        }`}
                        aria-label="Favorite"
                    >
                        <span className="material-icons-round text-2xl">
                            {isFavorite(currentTrack.id) ? 'favorite' : 'favorite_border'}
                        </span>
                    </button>

                    <div className="flex items-center justify-center gap-6">
                        <button
                            onClick={prevTrack}
                            className="p-3 rounded-full hover:bg-white/5 active:scale-90 transition-all group"
                        >
                            <span className="material-icons-round text-3xl text-gray-300 group-hover:text-neon-cyan drop-shadow-[0_0_2px_rgba(255,255,255,0.3)]">skip_previous</span>
                        </button>

                        <button
                            onClick={togglePlay}
                            className="w-[4.5rem] h-[4.5rem] rounded-full flex items-center justify-center bg-linear-to-b from-cyan-500 to-blue-600 text-white shadow-neon-cyan transform hover:scale-105 active:scale-95 transition-all duration-200 border-2 border-white/20 relative group overflow-hidden"
                        >
                            {/* Internal sheen */}
                            <div className="absolute inset-0 bg-linear-to-tr from-white/30 to-transparent pointer-events-none"></div>
                            <span className="material-icons-round text-4xl ml-1 drop-shadow-md">
                                {isPlaying ? 'pause' : 'play_arrow'}
                            </span>
                        </button>

                        <button
                            onClick={nextTrack}
                            className="p-3 rounded-full hover:bg-white/5 active:scale-90 transition-all group"
                        >
                            <span className="material-icons-round text-3xl text-gray-300 group-hover:text-neon-cyan drop-shadow-[0_0_2px_rgba(255,255,255,0.3)]">skip_next</span>
                        </button>
                    </div>

                    <button
                        onClick={() => setIsQueueOpen(true)}
                        className="p-2.5 rounded-full hover:bg-white/5 active:scale-90 transition-all text-gray-300 hover:text-neon-cyan"
                        aria-label={t('queue.title', { defaultValue: 'Fila' })}
                    >
                        <span className="material-symbols-outlined text-2xl drop-shadow-[0_0_4px_rgba(0,255,255,0.4)]">
                            queue_music
                        </span>
                    </button>
                </div>
            </div>

            <AudioVisualizerDrawer
                isOpen={isDrawerOpen}
                onClose={() => setIsDrawerOpen(false)}
                selectedMode={visualizationMode}
                onSelectMode={setVisualizationMode}
            />

            <QueueDrawer
                isOpen={isQueueOpen}
                onClose={() => setIsQueueOpen(false)}
            />
        </div>
    );
};

export default PlayerPage;
