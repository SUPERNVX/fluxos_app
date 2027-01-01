// src/mobile/hooks/usePlaylists.ts
// Hook for managing playlists

import { useState, useCallback } from 'react';
import { StorageService } from '../services/StorageService';
import type { Playlist, Track } from '../types';

interface UsePlaylistsReturn {
  playlists: Playlist[];
  createPlaylist: (name: string, initialTrackIds?: string[]) => Playlist | null;
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, newName: string) => void;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  getPlaylistTracks: (playlistId: string, allTracks: Track[]) => Track[];
  getPlaylistById: (playlistId: string) => Playlist | undefined;
  reorderPlaylistTracks: (playlistId: string, fromIndex: number, toIndex: number) => void;
}

/**
 * usePlaylists - Hook for managing playlists
 */
export function usePlaylists(): UsePlaylistsReturn {
  const [playlists, setPlaylists] = useState<Playlist[]>(() =>
    StorageService.getPlaylists()
  );

  // Create a new playlist
  const createPlaylist = useCallback((name: string, initialTrackIds: string[] = []): Playlist | null => {
    const newPlaylist = StorageService.createPlaylist(name, initialTrackIds);
    if (newPlaylist) {
      setPlaylists(StorageService.getPlaylists());
    }
    return newPlaylist;
  }, []);

  // Delete a playlist
  const deletePlaylist = useCallback((playlistId: string) => {
    StorageService.deletePlaylist(playlistId);
    setPlaylists(StorageService.getPlaylists());
  }, []);

  // Rename a playlist
  const renamePlaylist = useCallback((playlistId: string, newName: string) => {
    const allPlaylists = StorageService.getPlaylists();
    const playlist = allPlaylists.find(p => p.id === playlistId);
    if (playlist) {
      playlist.name = newName;
      playlist.updatedAt = Date.now();
      StorageService.savePlaylists(allPlaylists);
      setPlaylists(allPlaylists);
    }
  }, []);

  // Add track to playlist
  const addTrackToPlaylist = useCallback((playlistId: string, trackId: string) => {
    StorageService.addTrackToPlaylist(playlistId, trackId);
    setPlaylists(StorageService.getPlaylists());
  }, []);

  // Remove track from playlist
  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    StorageService.removeTrackFromPlaylist(playlistId, trackId);
    setPlaylists(StorageService.getPlaylists());
  }, []);

  // Get tracks for a playlist
  const getPlaylistTracks = useCallback((playlistId: string, allTracks: Track[]): Track[] => {
    const playlist = playlists.find(p => p.id === playlistId);
    if (!playlist) return [];

    const trackMap = new Map(allTracks.map(t => [t.id, t]));
    return playlist.trackIds
      .map(id => trackMap.get(id))
      .filter((track): track is Track => track !== undefined);
  }, [playlists]);

  // Get playlist by ID
  const getPlaylistById = useCallback((playlistId: string): Playlist | undefined => {
    return playlists.find(p => p.id === playlistId);
  }, [playlists]);

  // Reorder tracks in a playlist
  const reorderPlaylistTracks = useCallback((
    playlistId: string,
    fromIndex: number,
    toIndex: number
  ) => {
    const allPlaylists = StorageService.getPlaylists();
    const playlist = allPlaylists.find(p => p.id === playlistId);
    if (!playlist) return;

    const trackIds = [...playlist.trackIds];
    const [removed] = trackIds.splice(fromIndex, 1);
    trackIds.splice(toIndex, 0, removed);
    
    playlist.trackIds = trackIds;
    playlist.updatedAt = Date.now();
    
    StorageService.savePlaylists(allPlaylists);
    setPlaylists(allPlaylists);
  }, []);

  return {
    playlists,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    getPlaylistTracks,
    getPlaylistById,
    reorderPlaylistTracks,
  };
}

export default usePlaylists;
