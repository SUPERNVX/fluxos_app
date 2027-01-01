// src/mobile/hooks/usePlaybackControls.ts
// Hook for managing audio playback controls

import { useState, useRef, useCallback, useEffect } from 'react';
import { AudioEngine } from '../../core/AudioEngine';
import { Capacitor } from '@capacitor/core';
import { MediaSessionService } from '../services/MediaSessionService';
import { STORAGE_KEYS } from '../constants';
import type { AudioState } from '../../types/audio';

interface PersistedPlaybackSession {
  currentTrackId: string;
  currentTime: number;
  queueIds: string[];
  updatedAt: number;
}

type PitchCapableAudio = HTMLAudioElement & {
  preservesPitch?: boolean;
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
};

function configureAudioElementPitch(el: PitchCapableAudio) {
  el.preservesPitch = false;
  el.mozPreservesPitch = false;
  el.webkitPreservesPitch = false;
}

function resolveAudioUrl(fileUrl: string): string {
  return Capacitor.isNativePlatform() ? Capacitor.convertFileSrc(fileUrl) : fileUrl;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
  duration: number;
  fileUrl?: string;
}

interface UsePlaybackControlsOptions {
  audioState: AudioState;
  isInBackground?: boolean;
  /** Notifies the library layer that a track actually started playing. */
  onTrackPlayed?: (trackId: string) => void;
}

export function usePlaybackControls({ audioState, isInBackground = false, onTrackPlayed }: UsePlaybackControlsOptions) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [originalDuration, setOriginalDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  // Refs for streaming audio system (HTMLAudioElement + MediaElementAudioSourceNode)
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const mediaElementRef = useRef<PitchCapableAudio | null>(null);
  const mediaSourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const preloadElementRef = useRef<HTMLAudioElement | null>(null);
  const trackListRef = useRef<Track[]>([]);
  const currentTrackRef = useRef<Track | null>(null);
  const originalDurationRef = useRef<number>(0);
  const animationFrameRef = useRef<number>(0);
  const playTrackInternalRef = useRef<((track: Track) => Promise<void>) | null>(null);
  // Guards against stale async completions hijacking newer selections/playbacks
  const playRequestIdRef = useRef(0);
  const isPlayingRef = useRef(false);
  const audioStateRef = useRef(audioState);

  useEffect(() => {
    audioStateRef.current = audioState;
  }, [audioState]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Keep the latest callback in a ref so playback callbacks never use stale closures
  const onTrackPlayedRef = useRef(onTrackPlayed);
  useEffect(() => {
    onTrackPlayedRef.current = onTrackPlayed;
  }, [onTrackPlayed]);

  // Initialize Audio Context and Engine
  const initializeAudio = useCallback(() => {
    if (!audioContextRef.current) {
      type WindowWithWebkitAudio = Window & { webkitAudioContext?: typeof AudioContext };
      const w = window as WindowWithWebkitAudio;
      const AudioCtx = window.AudioContext || w.webkitAudioContext!;
      audioContextRef.current = new AudioCtx({
        latencyHint: 'playback', // Better for background audio stability
        sampleRate: 44100
      });

      // Handle context auto-suspension by OS and smooth ramp on resume
      audioContextRef.current.onstatechange = () => {
        const state = audioContextRef.current?.state;
        if (state === 'suspended') {
          audioContextRef.current?.resume().catch(console.error);
        } else if (state === 'running') {
          audioEngineRef.current?.reapplyState(audioStateRef.current);
        }
      };
    }

    if (!audioEngineRef.current && audioContextRef.current) {
      audioEngineRef.current = new AudioEngine(audioContextRef.current);
    }

    if (!mediaElementRef.current && audioContextRef.current && audioEngineRef.current) {
      const audio = new Audio() as PitchCapableAudio;
      audio.preload = 'auto';
      audio.crossOrigin = 'anonymous';
      configureAudioElementPitch(audio);

      const mediaSource = audioContextRef.current.createMediaElementSource(audio);
      audioEngineRef.current.connectSource(mediaSource);
      mediaElementRef.current = audio;
      mediaSourceNodeRef.current = mediaSource;

      // Sync duration when metadata arrives from the streaming decoder
      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          originalDurationRef.current = audio.duration;
          setOriginalDuration(audio.duration);
          setDuration(audio.duration);
        }
      };

      audio.ondurationchange = () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          originalDurationRef.current = audio.duration;
          setOriginalDuration(audio.duration);
          setDuration(audio.duration);
        }
      };

      audio.onended = () => {
        setCurrentTime(0);
        const currentId = currentTrackRef.current?.id;
        const currentIndex = trackListRef.current.findIndex(t => t.id === currentId);

        if (currentIndex >= 0 && currentIndex < trackListRef.current.length - 1) {
          const next = trackListRef.current[currentIndex + 1];
          setIsPlaying(false);
          playTrackInternalRef.current?.(next);
        } else {
          setIsPlaying(false);
        }
      };
    }

    if (!preloadElementRef.current) {
      const preloader = new Audio();
      preloader.preload = 'auto';
      preloader.crossOrigin = 'anonymous';
      preloadElementRef.current = preloader;
    }
  }, []);

  // Resume the AudioContext without letting a slow resume swallow a play click.
  // In a backgrounded WebView, resume() can hang — the first notification or
  // Bluetooth play press would then appear to do nothing. Racing it with a
  // timeout lets playback proceed as soon as the context is ready.
  const resumeAudioContext = useCallback(async () => {
    const ctx = audioContextRef.current;
    if (!ctx || ctx.state !== 'suspended') return;

    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);

    if (ctx.state === 'suspended') {
      console.warn('[playback] AudioContext still suspended after resume timeout');
    }
  }, []);

  // Single writer for the transport state: updates the ref synchronously (so a
  // throttled WebView cannot leave it stale) and pushes it to the native
  // MediaSession immediately, so the next headset press is translated against
  // the real state instead of the previous one.
  const applyTransportState = useCallback((playing: boolean) => {
    isPlayingRef.current = playing;
    setIsPlaying(playing);
    void MediaSessionService.setPlaybackState(playing ? 'playing' : 'paused');
  }, []);

  // Internal play track function (instant streaming via HTMLAudioElement)
  const playTrackInternal = useCallback(async (track: Track) => {
    initializeAudio();

    const ctx = audioContextRef.current;
    const engine = audioEngineRef.current;
    const audio = mediaElementRef.current;

    if (!ctx || !engine || !audio) {
      console.error('Audio system not initialized');
      return;
    }

    // Monotonic id: any newer selection invalidates this request after its awaits
    const requestId = ++playRequestIdRef.current;

    try {
      if (!track.fileUrl) {
        console.error('No file URL provided for track');
        return;
      }

      const audioUrl = resolveAudioUrl(track.fileUrl);

      setCurrentTrack(track);
      currentTrackRef.current = track;
      setCurrentTime(0);

      // Use known metadata duration immediately so UI doesn't flash 0:00
      const initialDur = track.duration > 0 ? track.duration : 0;
      originalDurationRef.current = initialDur;
      setOriginalDuration(initialDur);
      setDuration(initialDur);

      engine.applyState(audioStateRef.current);

      // Pause previous stream cleanly before switching source
      audio.pause();
      audio.src = audioUrl;
      audio.currentTime = 0;
      configureAudioElementPitch(audio);
      audio.playbackRate = audioStateRef.current.speed;

      await resumeAudioContext();

      if (requestId !== playRequestIdRef.current) {
        return;
      }

      await audio.play();

      if (requestId !== playRequestIdRef.current) {
        return;
      }

      // Re-apply pitch & rate right after play() (some WebViews reset on play start)
      configureAudioElementPitch(audio);
      audio.playbackRate = audioStateRef.current.speed;

      setIsLoading(false);
      applyTransportState(true);

      // Warm up the next track's headers in the secondary element
      const currentIdx = trackListRef.current.findIndex(t => t.id === track.id);
      if (currentIdx >= 0 && trackListRef.current.length > 1 && preloadElementRef.current) {
        const nextIdx: number | null = currentIdx + 1 < trackListRef.current.length ? currentIdx + 1 : null;
        const nextCandidate = nextIdx !== null ? trackListRef.current[nextIdx] : undefined;
        if (nextCandidate?.fileUrl) {
          const nextUrl = resolveAudioUrl(nextCandidate.fileUrl);
          if (preloadElementRef.current.src !== nextUrl) {
            preloadElementRef.current.src = nextUrl;
            preloadElementRef.current.load();
          }
        }
      }

      onTrackPlayedRef.current?.(track.id);
    } catch (error) {
      if (requestId !== playRequestIdRef.current) return;
      console.error('Error playing track:', error);
      setIsPlaying(false);
      setIsLoading(false);
    }
  }, [applyTransportState, initializeAudio, resumeAudioContext]);

  // Update ref
  useEffect(() => {
    playTrackInternalRef.current = playTrackInternal;
  }, [playTrackInternal]);

  // Load and play track (public API)
  const playTrack = useCallback(async (track: Track, playlist?: Track[]) => {
    if (playlist && playlist.length > 0) {
      trackListRef.current = playlist;
      setQueue(playlist);
    } else if (trackListRef.current.length === 0) {
      trackListRef.current = [track];
      setQueue([track]);
    } else if (!trackListRef.current.some((t) => t.id === track.id)) {
      const nextQueue = [...trackListRef.current, track];
      trackListRef.current = nextQueue;
      setQueue(nextQueue);
    }
    await playTrackInternal(track);
  }, [playTrackInternal]);

  // Queue management: Play track right after current track
  const playNext = useCallback((track: Track) => {
    const currentId = currentTrackRef.current?.id;
    if (!currentId || trackListRef.current.length === 0) {
      playTrack(track, [track]);
      return;
    }
    const filtered = trackListRef.current.filter((t) => t.id !== track.id || t.id === currentId);
    const currentIdx = filtered.findIndex((t) => t.id === currentId);
    const insertIdx = currentIdx >= 0 ? currentIdx + 1 : filtered.length;
    const nextQueue = [
      ...filtered.slice(0, insertIdx),
      track,
      ...filtered.slice(insertIdx),
    ];
    trackListRef.current = nextQueue;
    setQueue(nextQueue);
  }, [playTrack]);

  // Queue management: Append track to the end of the queue
  const addToQueue = useCallback((track: Track) => {
    if (!currentTrackRef.current || trackListRef.current.length === 0) {
      playTrack(track, [track]);
      return;
    }
    if (trackListRef.current.some((t) => t.id === track.id)) {
      return;
    }
    const nextQueue = [...trackListRef.current, track];
    trackListRef.current = nextQueue;
    setQueue(nextQueue);
  }, [playTrack]);

  // Queue management: Remove a track from the queue by ID
  const removeFromQueue = useCallback((trackId: string) => {
    if (currentTrackRef.current?.id === trackId) return;
    const nextQueue = trackListRef.current.filter((t) => t.id !== trackId);
    trackListRef.current = nextQueue;
    setQueue(nextQueue);
  }, []);

  // Queue management: Move a track within the queue
  const moveInQueue = useCallback((fromIndex: number, toIndex: number) => {
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= trackListRef.current.length ||
      toIndex >= trackListRef.current.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const nextQueue = [...trackListRef.current];
    const [moved] = nextQueue.splice(fromIndex, 1);
    nextQueue.splice(toIndex, 0, moved);
    trackListRef.current = nextQueue;
    setQueue(nextQueue);
  }, []);

  // Queue management: Clear upcoming tracks (keep only currentTrack)
  const clearQueue = useCallback(() => {
    const curr = currentTrackRef.current;
    const nextQueue = curr ? [curr] : [];
    trackListRef.current = nextQueue;
    setQueue(nextQueue);
  }, []);

  // Restore last playback session without auto-playing
  const restoreSession = useCallback((allTracks: Track[]) => {
    if (currentTrackRef.current || allTracks.length === 0) return;

    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PLAYBACK_SESSION);
      if (!raw) return;
      const saved = JSON.parse(raw) as PersistedPlaybackSession;
      if (!saved?.currentTrackId) return;

      const trackMap = new Map(allTracks.map((t) => [t.id, t]));
      const restoredTrack = trackMap.get(saved.currentTrackId);
      if (!restoredTrack || !restoredTrack.fileUrl) return;

      const restoredQueue = (saved.queueIds || [])
        .map((id) => trackMap.get(id))
        .filter((t): t is Track => t !== undefined);

      const finalQueue = restoredQueue.length > 0 ? restoredQueue : [restoredTrack];

      initializeAudio();
      trackListRef.current = finalQueue;
      setQueue(finalQueue);
      currentTrackRef.current = restoredTrack;
      setCurrentTrack(restoredTrack);

      const dur = restoredTrack.duration > 0 ? restoredTrack.duration : 0;
      originalDurationRef.current = dur;
      setOriginalDuration(dur);
      setDuration(dur);

      const savedTime = Number.isFinite(saved.currentTime) && saved.currentTime > 0
        ? (dur > 0 ? Math.min(saved.currentTime, dur) : saved.currentTime)
        : 0;
      setCurrentTime(savedTime);

      if (mediaElementRef.current) {
        mediaElementRef.current.src = resolveAudioUrl(restoredTrack.fileUrl);
        mediaElementRef.current.currentTime = savedTime;
        configureAudioElementPitch(mediaElementRef.current);
        mediaElementRef.current.playbackRate = audioStateRef.current.speed;
      }
    } catch (e) {
      console.warn('Failed to restore playback session:', e);
    }
  }, [initializeAudio]);

  // Idempotent transport primitives. The Media Session handlers must NOT
  // toggle: Android can deliver a MEDIA_PLAY while already playing (the
  // PlaybackState mask keeps both PLAY and PAUSE present), and a toggle would
  // pause instead of ignoring the event.
  //
  // Both write isPlayingRef synchronously and push the state to the native
  // session immediately. Relying on the isPlaying effect alone left the native
  // PlaybackState stale while the WebView was throttled in background, so the
  // first headset press after a pause was translated to "pause" and dropped.
  const play = useCallback(async () => {
    const audio = mediaElementRef.current;
    if (!currentTrackRef.current || !audio || !audioContextRef.current) return;

    // Trust the element, not the ref: a missed state effect would otherwise
    // swallow the first press (the classic "tap twice to resume" symptom).
    if (!audio.paused) {
      if (!isPlayingRef.current) applyTransportState(true);
      return;
    }

    if (import.meta.env.DEV) {
      console.log('[transport] play', {
        paused: audio.paused,
        ctx: audioContextRef.current.state,
        hasTrack: Boolean(currentTrackRef.current),
      });
    }

    try {
      configureAudioElementPitch(audio);
      audio.playbackRate = audioStateRef.current.speed;
      // Start the element before awaiting the context: a backgrounded WebView
      // can stall ctx.resume(), and the press must not wait on it.
      const resumePromise = resumeAudioContext();
      await audio.play();
      await resumePromise;
    } catch (error) {
      // A WebView that was just resumed can reject the first play() (the
      // AudioContext is still settling). One retry recovers the press.
      try {
        await resumeAudioContext();
        await audio.play();
      } catch (retryError) {
        console.error('Error resuming playback:', retryError);
        return;
      }
      console.warn('Playback needed a retry after the first press:', error);
    }

    // play() can resolve without producing audio when the page is suspended.
    if (audio.paused) return;

    if (audioContextRef.current?.state === 'suspended') {
      // The context never resumed: the element would advance in silence while
      // the UI says "playing". Report it as paused and let the next press retry.
      audio.pause();
      return;
    }

    applyTransportState(true);
  }, [applyTransportState, resumeAudioContext]);

  const pause = useCallback(() => {
    const audio = mediaElementRef.current;
    if (!audio) return;

    if (import.meta.env.DEV) {
      console.log('[transport] pause', { paused: audio.paused });
    }

    // Ask for the paused state BEFORE stopping the element. Android resolves
    // PLAY_PAUSE against the last published PlaybackState; the request is async,
    // so this narrows the window, and the native fallback (a pause received on
    // an already paused transport becomes play) covers whatever is left.
    applyTransportState(false);
    if (!audio.paused) {
      audio.pause();
    }
  }, [applyTransportState]);

  // Toggle play/pause (UI transport button)
  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      pause();
    } else {
      void play();
    }
  }, [pause, play]);

  // Seek to time
  const seek = useCallback(async (time: number) => {
    const audio = mediaElementRef.current;
    if (!audio) return;

    const maxDur = originalDurationRef.current || audio.duration || 0;
    const clampedTime = maxDur > 0 ? Math.max(0, Math.min(time, maxDur)) : Math.max(0, time);
    audio.currentTime = clampedTime;
    setCurrentTime(clampedTime);
  }, []);

  // Direct 8D update method to bypass React state overhead
  const updateEightDPosition = useCallback((x: number, y: number, z: number) => {
    if (audioEngineRef.current) {
      audioEngineRef.current.updateEightDPannerPosition(x, y, z);
    }
  }, []);

  // Next track
  const nextTrack = useCallback(() => {
    if (!currentTrack || trackListRef.current.length === 0) return;
    const currentIndex = trackListRef.current.findIndex(t => t.id === currentTrack.id);
    const nextIndex = (currentIndex + 1) % trackListRef.current.length;
    playTrack(trackListRef.current[nextIndex]);
  }, [currentTrack, playTrack]);

  // Previous track
  const prevTrack = useCallback(() => {
    if (!currentTrack || trackListRef.current.length === 0) return;
    const currentIndex = trackListRef.current.findIndex(t => t.id === currentTrack.id);
    const prevIndex = (currentIndex - 1 + trackListRef.current.length) % trackListRef.current.length;
    playTrack(trackListRef.current[prevIndex]);
  }, [currentTrack, playTrack]);

  // Track background state for optimizing updates
  const lastUpdateTimeRef = useRef(0);

  // Update current time during playback
  // Uses setInterval in background instead of a 60Hz rAF loop to save battery
  useEffect(() => {
    const audio = mediaElementRef.current;
    if (!isPlaying || !audio) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = 0;
      }
      return;
    }

    const computeCurrentTime = (): number | null => {
      if (!mediaElementRef.current) return null;
      const total = originalDurationRef.current || mediaElementRef.current.duration || 0;
      const cur = mediaElementRef.current.currentTime;
      return total > 0 ? Math.min(cur, total) : cur;
    };

    if (isInBackground) {
      const intervalId = setInterval(() => {
        const current = computeCurrentTime();
        if (current !== null) {
          setCurrentTime(current);
        }
      }, 1000);

      return () => clearInterval(intervalId);
    }

    const updateTime = (timestamp: number) => {
      const current = computeCurrentTime();
      if (current !== null) {
        // Throttle updates: ~12fps in foreground
        const timeSinceLastUpdate = timestamp - lastUpdateTimeRef.current;
        if (timeSinceLastUpdate > 80) {
          setCurrentTime(current);
          lastUpdateTimeRef.current = timestamp;
        }
      }
      animationFrameRef.current = requestAnimationFrame(updateTime);
    };

    animationFrameRef.current = requestAnimationFrame(updateTime);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = 0;
      }
    };
  }, [isPlaying, isInBackground]);

  // Update AudioEngine when audio state changes
  useEffect(() => {
    // Skip 8D Position updates here if auto-rotate is on (they are handled directly)
    if (audioEngineRef.current) {
      audioEngineRef.current.applyState(audioState);
    }
  }, [audioState]);

  // Update playback speed in real-time
  useEffect(() => {
    const audio = mediaElementRef.current;
    if (audio) {
      configureAudioElementPitch(audio);
      audio.playbackRate = audioState.speed;
    }
    // FIX: Do NOT update duration here. It remains constant (track length).
    // Logic: Speed changes how FAST we move through time, not the total time of the track content itself.
  }, [audioState.speed]);

  // Initialize Media Session for Android notifications. Handlers are
  // idempotent (play/pause, never toggle) so a duplicated or spuriously
  // translated event from the BT/AVRCP stack cannot flip the transport.
  useEffect(() => {
    MediaSessionService.initialize({
      onPlay: play,
      onPause: pause,
      onNextTrack: () => {
        nextTrack();
      },
      onPrevTrack: () => {
        prevTrack();
      },
      onSeek: (time) => {
        seek(time);
      },
    });
  }, [play, pause, nextTrack, prevTrack, seek]);

  // Update Media Session metadata when track changes
  useEffect(() => {
    if (currentTrack) {
      MediaSessionService.updateMetadata(currentTrack);
    }
  }, [currentTrack]);

  // Update Media Session playback state
  useEffect(() => {
    MediaSessionService.setPlaybackState(isPlaying ? 'playing' : 'paused');
  }, [isPlaying]);

  // Update Media Session position state (throttled to 1s intervals) + persist session
  const lastPosUpdateRef = useRef(0);
  const lastSessionSaveRef = useRef(0);
  useEffect(() => {
    const now = Date.now();
    if (originalDuration > 0 && (now - lastPosUpdateRef.current > 1000 || !isPlaying)) {
      lastPosUpdateRef.current = now;
      MediaSessionService.updatePositionState(originalDuration, currentTime, audioState.speed);
    }
    if (currentTrack && (now - lastSessionSaveRef.current > 2500 || !isPlaying)) {
      lastSessionSaveRef.current = now;
      try {
        const payload: PersistedPlaybackSession = {
          currentTrackId: currentTrack.id,
          currentTime,
          queueIds: trackListRef.current.slice(0, 200).map((t) => t.id),
          updatedAt: now,
        };
        localStorage.setItem(STORAGE_KEYS.PLAYBACK_SESSION, JSON.stringify(payload));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [currentTime, originalDuration, audioState.speed, isPlaying, currentTrack]);

  // Also persist queue immediately when queue changes
  useEffect(() => {
    if (!currentTrack) return;
    try {
      const payload: PersistedPlaybackSession = {
        currentTrackId: currentTrack.id,
        currentTime: mediaElementRef.current?.currentTime ?? 0,
        queueIds: queue.slice(0, 200).map((t) => t.id),
        updatedAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEYS.PLAYBACK_SESSION, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [queue, currentTrack]);

  // Calculate progress percentage based on original duration (not speed-adjusted)
  const progress = originalDuration > 0 ? currentTime / originalDuration : 0;

  // Calculate remaining time based on speed
  const remainingTime = originalDuration > 0
    ? (originalDuration - currentTime) / audioState.speed
    : 0;

  return {
    isPlaying,
    isLoading,
    currentTrack,
    queue,
    currentTime,
    duration,           // Original track duration (not scaled by speed)
    originalDuration,   // Original duration (for progress calculation)
    progress,           // Progress percentage (0-1)
    remainingTime,      // Remaining time in seconds (adjusted for speed)
    togglePlay,
    playTrack,
    playNext,
    addToQueue,
    removeFromQueue,
    moveInQueue,
    clearQueue,
    restoreSession,
    nextTrack,
    prevTrack,
    seek,
    updateEightDPosition, // Expose direct update
    getAudioEngine: () => audioEngineRef.current, // Expose engine for background profile
  };
}
