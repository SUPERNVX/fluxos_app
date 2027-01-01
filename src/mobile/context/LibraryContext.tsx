// src/mobile/context/LibraryContext.tsx
// Context for managing the music library state

import React, { createContext, useContext, ReactNode, useCallback, useMemo } from 'react';
import { useLibrary } from '../hooks/useLibrary';
import { useSearch } from '../hooks/useSearch';
import { useFavorites } from '../hooks/useFavorites';
import { useRecentlyPlayed } from '../hooks/useRecentlyPlayed';
import { usePlaylists } from '../hooks/usePlaylists';
import type { Track, Artist, Album, Folder, Playlist, SearchResults, RecentTrack } from '../types';

interface LibraryContextType {
  // Library
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  folders: Folder[];
  isLoading: boolean;
  isScanning: boolean;
  error: string | null;
  hasPermission: boolean;
  scanProgress: { current: number; total: number; folder: string } | null;
  refresh: () => Promise<void>;
  loadFromCache: () => Promise<boolean>;
  getTracksByArtist: (artistName: string) => Track[];
  getTracksByAlbum: (albumName: string) => Track[];
  getTracksByFolder: (folderPath: string) => Track[];
  getTrackById: (trackId: string) => Track | undefined;

  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchResults: SearchResults;
  isSearching: boolean;
  clearSearch: () => void;

  // Favorites
  favorites: string[];
  isFavorite: (trackId: string) => boolean;
  toggleFavorite: (trackId: string) => void;
  getFavoriteTracks: () => Track[];

  // Recently Played
  recentlyPlayed: RecentTrack[];
  addToHistory: (trackId: string) => void;
  clearHistory: () => void;
  getRecentTracks: (limit?: number) => Track[];

  // Playlists
  playlists: Playlist[];
  createPlaylist: (name: string, initialTrackIds?: string[]) => Playlist | null;
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, newName: string) => void;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  getPlaylistTracks: (playlistId: string) => Track[];
  getPlaylistById: (playlistId: string) => Playlist | undefined;
}

const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

export const LibraryProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Use all the hooks
  const library = useLibrary();
  const search = useSearch({
    tracks: library.tracks,
    artists: library.artists,
    albums: library.albums,
  });
  const favoritesHook = useFavorites();
  const recentlyPlayedHook = useRecentlyPlayed();
  const playlistsHook = usePlaylists();
  // Destructure for stable dep identities (the hook objects churn every render)
  const { isFavorite, toggleFavorite, favorites } = favoritesHook;
  const { recentlyPlayed, addToHistory, clearHistory, getRecentTracks: getRecentTracksRaw } = recentlyPlayedHook;
  const {
    playlists, createPlaylist, deletePlaylist, renamePlaylist,
    addTrackToPlaylist, removeTrackFromPlaylist, getPlaylistById,
    getPlaylistTracks: getPlaylistTracksRaw,
  } = playlistsHook;

  // Get favorite tracks
  const getFavoriteTracks = useCallback((): Track[] => {
    return library.tracks.filter(t => isFavorite(t.id));
  }, [library.tracks, isFavorite]);

  // Get recent tracks with library data
  const getRecentTracks = useCallback((limit: number = 10): Track[] => {
    return getRecentTracksRaw(library.tracks, limit);
  }, [library.tracks, getRecentTracksRaw]);

  // Get playlist tracks with library data
  const getPlaylistTracks = useCallback((playlistId: string): Track[] => {
    return getPlaylistTracksRaw(playlistId, library.tracks);
  }, [library.tracks, getPlaylistTracksRaw]);

  const value = useMemo(() => ({
    // Library
    tracks: library.tracks,
    artists: library.artists,
    albums: library.albums,
    folders: library.folders,
    isLoading: library.isLoading,
    isScanning: library.isScanning,
    error: library.error,
    hasPermission: library.hasPermission,
    scanProgress: library.scanProgress,
    refresh: library.refresh,
    loadFromCache: library.loadFromCache,
    getTracksByArtist: library.getTracksByArtist,
    getTracksByAlbum: library.getTracksByAlbum,
    getTracksByFolder: library.getTracksByFolder,
    getTrackById: library.getTrackById,

    // Search
    searchQuery: search.query,
    setSearchQuery: search.setQuery,
    searchResults: search.results,
    isSearching: search.isSearching,
    clearSearch: search.clearSearch,

    // Favorites
    favorites,
    isFavorite,
    toggleFavorite,
    getFavoriteTracks,

    // Recently Played
    recentlyPlayed,
    addToHistory,
    clearHistory,
    getRecentTracks,

    // Playlists
    playlists,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    getPlaylistTracks,
    getPlaylistById,
  }), [
    // Granular deps: the underlying hooks return fresh object literals every
    // render, so depending on them would churn this context's identity on
    // every provider render (full-tree re-renders).
    library.tracks, library.artists, library.albums, library.folders,
    library.isLoading, library.isScanning, library.error, library.hasPermission,
    library.scanProgress, library.refresh, library.loadFromCache,
    library.getTracksByArtist, library.getTracksByAlbum, library.getTracksByFolder,
    library.getTrackById,

    search.query, search.setQuery, search.results, search.isSearching, search.clearSearch,

    favorites, isFavorite, toggleFavorite,

    recentlyPlayed, addToHistory, clearHistory,

    playlists, createPlaylist, deletePlaylist,
    renamePlaylist, addTrackToPlaylist, removeTrackFromPlaylist, getPlaylistById,

    getFavoriteTracks, getRecentTracks, getPlaylistTracks,
  ]);

  return (
    <LibraryContext.Provider value={value}>
      {children}
    </LibraryContext.Provider>
  );
};

export const useLibraryContext = (): LibraryContextType => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibraryContext must be used within a LibraryProvider');
  }
  return context;
};

export default LibraryContext;
