// src/mobile/services/MediaSessionService.ts
// Integrates with both Web Media Session API (fallback) and @capgo/capacitor-media-session
// for Android lockscreen/notification/Bluetooth AVRCP controls.

import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import type { Track } from '../hooks/usePlaybackControls';

interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onSeek?: (time: number) => void;
}

let handlersRegistered = false;
// In-flight registration guard: cleared after settling so a failed
// registration can be retried on the next initialize() call.
let registerPromise: Promise<void> | null = null;
// Module-level ref to always point to the latest handlers, avoiding stale closures
// in the native plugin callbacks (which are registered only once).
let currentHandlers: MediaSessionHandlers = {
  onPlay: () => {},
  onPause: () => {},
  onNextTrack: () => {},
  onPrevTrack: () => {},
};

export const MediaSessionService = {
  isSupported: typeof navigator !== 'undefined' && 'mediaSession' in navigator,

  async initialize(handlers: MediaSessionHandlers): Promise<void> {

    // Always update currentHandlers so closures always call the latest callbacks
    currentHandlers = handlers;

    // Re-register Web API handlers every time (they support updates)
    if (this.isSupported) {
      try {
        navigator.mediaSession.setActionHandler('play', () => currentHandlers.onPlay());
        navigator.mediaSession.setActionHandler('pause', () => currentHandlers.onPause());
        navigator.mediaSession.setActionHandler('previoustrack', () => currentHandlers.onPrevTrack());
        navigator.mediaSession.setActionHandler('nexttrack', () => currentHandlers.onNextTrack());

        navigator.mediaSession.setActionHandler('seekto', (details) => {
          if (details.seekTime !== undefined) {
            currentHandlers.onSeek?.(details.seekTime);
          }
        });
      } catch (error) {
        console.warn('MediaSessionService: Web API init failed', error);
      }
    }

    if (Capacitor.isNativePlatform()) {
      if (handlersRegistered) return;
      // Coalesce concurrent initialize() calls into a single registration
      registerPromise ??= (async () => {
        try {
          const { MediaSession } = await import('@capgo/capacitor-media-session');

          const registrations = [
            MediaSession.setActionHandler({ action: 'play' }, () => currentHandlers.onPlay()),
            MediaSession.setActionHandler({ action: 'pause' }, () => currentHandlers.onPause()),
            MediaSession.setActionHandler({ action: 'nexttrack' }, () => currentHandlers.onNextTrack()),
            MediaSession.setActionHandler({ action: 'previoustrack' }, () => currentHandlers.onPrevTrack()),
            MediaSession.setActionHandler({ action: 'seekto' }, (data) => {
              if (data.seekTime != null) {
                currentHandlers.onSeek?.(data.seekTime);
              }
            }),
          ];

          await Promise.all(registrations);
          handlersRegistered = true;
        } catch (error) {
          // Flag stays false so the next initialize() retries registration
          console.warn('MediaSessionService: native handler registration failed', error);
        } finally {
          registerPromise = null;
        }
      })();
      await registerPromise;
    }
  },

  async setPlaybackState(state: 'playing' | 'paused' | 'none'): Promise<void> {
    if (this.isSupported) {
      try {
        navigator.mediaSession.playbackState = state;
      } catch (error) {
        console.warn('MediaSessionService: Web API state update failed', error);
      }
    }

    if (Capacitor.isNativePlatform()) {
      try {
        const { MediaSession } = await import('@capgo/capacitor-media-session');
        await MediaSession.setPlaybackState({ playbackState: state });
      } catch (error) {
        console.warn('MediaSessionService: Capgo state update failed', error);
      }
    }
  },

  /**
   * Native notification artwork: the plugin fetches artwork URLs with a raw
   * HttpURLConnection, which can't reach the WebView's localhost file server.
   * Reading the cached cover and passing a base64 data URL sidesteps that.
   */
  async resolveNativeArtwork(coverUrl?: string): Promise<string | null> {
    if (!coverUrl || coverUrl.startsWith('data:') || coverUrl.startsWith('blob:')) {
      return coverUrl?.startsWith('data:') ? coverUrl : null;
    }

    const fileName = coverUrl.split('/').pop()?.split('?')[0] ?? '';
    if (!/^[\w-]+\.(webp|jpe?g|png)$/i.test(fileName)) return null;

    try {
      const result = await Filesystem.readFile({
        path: `covers/${fileName}`,
        directory: Directory.Cache,
      });
      // Native returns base64 string data; web would return a Blob
      const base64 = typeof result.data === 'string' ? result.data : '';
      if (!base64) return null;

      const ext = fileName.split('.').pop()!.toLowerCase();
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      return `data:${mime};base64,${base64}`;
    } catch {
      // Fall back to the original URL (current behavior)
      return null;
    }
  },

  async updateMetadata(track: Track): Promise<void> {
    const album = track.album || track.artist;

    if (this.isSupported) {
      try {
        const artwork: MediaImage[] = [];
        if (track.coverUrl) {
          artwork.push({
            src: track.coverUrl,
            sizes: '512x512',
            type: 'image/jpeg',
          });
        }
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album,
          artwork,
        });
      } catch (error) {
        console.warn('MediaSessionService: Web API metadata update failed', error);
      }
    }

    if (Capacitor.isNativePlatform()) {
      try {
        const { MediaSession } = await import('@capgo/capacitor-media-session');
        const dataUrl = await this.resolveNativeArtwork(track.coverUrl);
        await MediaSession.setMetadata({
          title: track.title,
          artist: track.artist,
          album,
          artwork: dataUrl
            ? [{ src: dataUrl, sizes: '512x512', type: 'image/webp' }]
            : [],
        });
      } catch (error) {
        console.warn('MediaSessionService: Capgo metadata update failed', error);
      }
    }
  },

  async updatePositionState(
    duration: number,
    position: number,
    playbackRate: number = 1,
  ): Promise<void> {
    if (this.isSupported) {
      try {
        navigator.mediaSession.setPositionState({ duration, position, playbackRate });
      } catch (error) {
        console.warn('MediaSessionService: Web API position update failed', error);
      }
    }

    if (Capacitor.isNativePlatform()) {
      try {
        const { MediaSession } = await import('@capgo/capacitor-media-session');
        await MediaSession.setPositionState({ duration, position, playbackRate });
      } catch (error) {
        console.warn('MediaSessionService: Capgo position update failed', error);
      }
    }
  },

  async clear(): Promise<void> {
    if (this.isSupported) {
      try {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = 'none';
      } catch (error) {
        console.warn('MediaSessionService: Web API clear failed', error);
      }
    }

    if (Capacitor.isNativePlatform()) {
      try {
        const { MediaSession } = await import('@capgo/capacitor-media-session');
        // Clear metadata too — with foregroundService 'always' the
        // notification persists and would keep showing stale info.
        await MediaSession.setMetadata({
          title: '',
          artist: '',
          album: '',
          artwork: [],
        });
        await MediaSession.setPlaybackState({ playbackState: 'none' });
      } catch (error) {
        console.warn('MediaSessionService: Capgo clear failed', error);
      }
    }
  },
};

export default MediaSessionService;
