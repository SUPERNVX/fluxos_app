import React, { createContext, useContext, ReactNode, useEffect, useRef, useMemo } from 'react';
import { usePlaybackControls, Track } from '../hooks/usePlaybackControls';
import { useEffects } from './EffectsContext';
import { useLibraryContext } from './LibraryContext';
import { useVisibility } from '../hooks/useVisibility';
import { convertToPlayerTrack } from '../utils/trackConverters';

// Re-export Track type for consumers
export type { Track };

interface PlayerContextType {
  isPlaying: boolean;
  isLoading: boolean;
  currentTrack: Track | null;
  queue: Track[];
  togglePlay: () => void;
  playTrack: (track: Track, playlist?: Track[]) => void;
  playNext: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (trackId: string) => void;
  moveInQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (time: number) => void;
}

// Volatile state — only consumed by PlayerPage, updated ~12fps
interface PlayerProgressContextType {
  currentTime: number;
  duration: number;
  originalDuration: number;
  progress: number;
  remainingTime: number;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);
const PlayerProgressContext = createContext<PlayerProgressContextType | undefined>(undefined);

export const PlayerProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const isInBackground = useVisibility();
  const { audioState, getTrackPresetId, applyPreset } = useEffects();
  // PlayerProvider sits below LibraryProvider in the provider stack, so the
  // playback hook can report plays back into recently-played state.
  const { addToHistory, tracks: libraryTracks } = useLibraryContext();

  const playbackControls = usePlaybackControls({ audioState, isInBackground, onTrackPlayed: addToHistory });
  const { restoreSession } = playbackControls;
  const sessionRestoredRef = useRef(false);

  // Restore last playback session once library tracks are loaded
  useEffect(() => {
    if (sessionRestoredRef.current || libraryTracks.length === 0) return;
    sessionRestoredRef.current = true;
    const playerTracks = libraryTracks.map(convertToPlayerTrack);
    restoreSession(playerTracks);
  }, [libraryTracks, restoreSession]);

  // Auto-apply linked effect preset when a track with a saved preset starts
  const currentTrackId = playbackControls.currentTrack?.id;
  useEffect(() => {
    if (!currentTrackId) return;
    const presetId = getTrackPresetId(currentTrackId);
    if (presetId) {
      applyPreset(presetId);
    }
  }, [currentTrackId, getTrackPresetId, applyPreset]);

  // Keep the latest controls in a ref so effects can read them without
  // depending on the (per-render unstable) hook object.
  const playbackControlsRef = useRef(playbackControls);
  playbackControlsRef.current = playbackControls;
  const updateEightDPosition = playbackControls.updateEightDPosition;

  // Notify engine of background profile (bypass heavy effects when hidden)
  useEffect(() => {
    const engine = playbackControlsRef.current.getAudioEngine?.();
    if (engine && typeof engine.setBackgroundProfile === 'function') {
      engine.setBackgroundProfile(isInBackground);
    }
  }, [isInBackground]);

  // 8D Audio rotation animation — throttled to ~20fps in foreground, 10fps in background
  const animationFrameRef = useRef<number>(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTimeRef = useRef<number>(0);
  const last8DUpdateRef = useRef<number>(0);
  const currentAngleRef = useRef<number>(0);

  const { eightD } = audioState;
  const { isPlaying } = playbackControls;

  useEffect(() => {
    if (!eightD.enabled || !eightD.autoRotate || !isPlaying) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = 0;
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      return;
    }

    const animate = (timestamp: number) => {
      if (!lastTimeRef.current) {
        lastTimeRef.current = timestamp;
      }

      const deltaTime = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;

      const degreesPerSecond = 90 * eightD.rotationSpeed;
      currentAngleRef.current = (currentAngleRef.current + degreesPerSecond * deltaTime) % 360;

      // Throttle PannerNode updates — angle math runs every frame (cheap),
      // but the HRTF spatialization only runs at ~20fps (foreground) or ~10fps (background)
      const minInterval = isInBackground ? 100 : 50;
      const timeSinceLast8D = timestamp - last8DUpdateRef.current;
      if (timeSinceLast8D >= minInterval) {
        last8DUpdateRef.current = timestamp;

        const angleRad = (currentAngleRef.current * Math.PI) / 180;

        let x = Math.sin(angleRad);
        let z = Math.cos(angleRad);
        const y = 0;

        if (eightD.pattern === 'pingpong') {
          z = 0.5;
        } else if (eightD.pattern === 'figure8') {
          x = Math.sin(angleRad);
          z = Math.sin(2 * angleRad) * 0.5;
        } else if (eightD.pattern === 'random') {
          x = Math.sin(angleRad);
          z = Math.cos(angleRad * 0.7);
        }

        updateEightDPosition(x, y, z);
      }

      if (isInBackground) {
        timeoutRef.current = setTimeout(() => {
          animationFrameRef.current = requestAnimationFrame(animate);
        }, 100);
      } else {
        animationFrameRef.current = requestAnimationFrame(animate);
      }
    };

    lastTimeRef.current = 0;
    last8DUpdateRef.current = 0;
    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      // Cancel BOTH the pending rAF and any pending background setTimeout,
      // otherwise a stale chain keeps running alongside the new loop after
      // a background→foreground transition.
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = 0;
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [eightD.enabled, eightD.autoRotate, eightD.rotationSpeed, eightD.pattern, isPlaying, isInBackground, updateEightDPosition]);

  // Stable context — only changes on track/play/pause/queue
  const contextValue: PlayerContextType = useMemo(() => ({
    isPlaying: playbackControls.isPlaying,
    isLoading: playbackControls.isLoading,
    currentTrack: playbackControls.currentTrack,
    queue: playbackControls.queue,
    togglePlay: playbackControls.togglePlay,
    playTrack: playbackControls.playTrack,
    playNext: playbackControls.playNext,
    addToQueue: playbackControls.addToQueue,
    removeFromQueue: playbackControls.removeFromQueue,
    moveInQueue: playbackControls.moveInQueue,
    clearQueue: playbackControls.clearQueue,
    nextTrack: playbackControls.nextTrack,
    prevTrack: playbackControls.prevTrack,
    seek: playbackControls.seek,
  }), [
    playbackControls.isPlaying, playbackControls.isLoading, playbackControls.currentTrack,
    playbackControls.queue, playbackControls.togglePlay, playbackControls.playTrack,
    playbackControls.playNext, playbackControls.addToQueue, playbackControls.removeFromQueue,
    playbackControls.moveInQueue, playbackControls.clearQueue,
    playbackControls.nextTrack, playbackControls.prevTrack, playbackControls.seek,
  ]);

  // Volatile context — updated ~12fps, only PlayerPage consumes this
  const progressValue: PlayerProgressContextType = useMemo(() => ({
    currentTime: playbackControls.currentTime,
    duration: playbackControls.duration,
    originalDuration: playbackControls.originalDuration,
    progress: playbackControls.progress,
    remainingTime: playbackControls.remainingTime,
  }), [
    playbackControls.currentTime, playbackControls.duration,
    playbackControls.originalDuration, playbackControls.progress,
    playbackControls.remainingTime,
  ]);

  return (
    <PlayerContext.Provider value={contextValue}>
      <PlayerProgressContext.Provider value={progressValue}>
        {children}
      </PlayerProgressContext.Provider>
    </PlayerContext.Provider>
  );
};

export const usePlayer = (): PlayerContextType => {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return context;
};

export const usePlayerProgress = (): PlayerProgressContextType => {
  const context = useContext(PlayerProgressContext);
  if (!context) {
    throw new Error('usePlayerProgress must be used within a PlayerProvider');
  }
  return context;
};
