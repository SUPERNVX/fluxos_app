// src/mobile/hooks/useRecentlyPlayed.ts
// Hook for managing recently played tracks

import { useState, useCallback } from 'react';
import { StorageService } from '../services/StorageService';
import type { RecentTrack, Track } from '../types';

interface UseRecentlyPlayedReturn {
  recentlyPlayed: RecentTrack[];
  addToHistory: (trackId: string) => void;
  clearHistory: () => void;
  getRecentTracks: (tracks: Track[], limit?: number) => Track[];
}

/**
 * useRecentlyPlayed - Hook for managing recently played tracks
 */
export function useRecentlyPlayed(): UseRecentlyPlayedReturn {
  const [recentlyPlayed, setRecentlyPlayed] = useState<RecentTrack[]>(() =>
    StorageService.getRecentlyPlayed()
  );

  // Add track to history
  const addToHistory = useCallback((trackId: string) => {
    StorageService.addRecentlyPlayed(trackId);
    setRecentlyPlayed(StorageService.getRecentlyPlayed());
  }, []);

  // Clear history
  const clearHistory = useCallback(() => {
    StorageService.clearRecentlyPlayed();
    setRecentlyPlayed([]);
  }, []);

  // Get recent tracks with full track data
  const getRecentTracks = useCallback((tracks: Track[], limit: number = 10): Track[] => {
    const trackMap = new Map(tracks.map(t => [t.id, t]));
    
    return recentlyPlayed
      .slice(0, limit)
      .map(recent => trackMap.get(recent.trackId))
      .filter((track): track is Track => track !== undefined);
  }, [recentlyPlayed]);

  return {
    recentlyPlayed,
    addToHistory,
    clearHistory,
    getRecentTracks,
  };
}

export default useRecentlyPlayed;
