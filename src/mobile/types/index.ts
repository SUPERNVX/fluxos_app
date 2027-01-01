// src/mobile/types/index.ts
// Centralized types for the Fluxos mobile music player

/**
 * Represents an audio track with metadata
 */
export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  fileUrl: string;
  coverUrl: string | null;
  trackNumber: number | null;
  folderPath: string;
}

/**
 * Represents an artist with aggregated data
 */
export interface Artist {
  id: string;
  name: string;
  trackCount: number;
  coverUrl: string | null;
}

/**
 * Represents an album with aggregated data
 */
export interface Album {
  id: string;
  name: string;
  artist: string;
  trackCount: number;
  coverUrl: string | null;
  year?: number;
}

/**
 * Represents a folder containing audio files
 */
export interface Folder {
  path: string;
  name: string;
  trackCount: number;
}

/**
 * Represents a user-created playlist
 */
export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

/**
 * Represents a recently played track entry
 */
export interface RecentTrack {
  trackId: string;
  playedAt: number;
}

/**
 * Metadata extracted from audio files
 */
export interface TrackMetadata {
  title?: string;
  artist?: string;
  album?: string;
  trackNumber: number | null;
  duration: number;
  coverArt: string | null;
  year?: number;
}

/**
 * Raw audio file info from filesystem
 */
export interface AudioFile {
  name: string;
  path: string;
  uri: string;
}

/**
 * Repeat mode options
 */

/**
 * Library view options
 */
export type LibraryView = 'tracks' | 'favorites' | 'playlists' | 'artists' | 'albums' | 'folders';

/**
 * Search results structure
 */
export interface SearchResults {
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
}

