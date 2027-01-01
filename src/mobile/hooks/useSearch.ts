// src/mobile/hooks/useSearch.ts
// Hook for searching the music library with IndexedDB optimization

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { LIMITS } from '../constants';
import { DatabaseService } from '../services/DatabaseService';
import type { Track, Artist, Album, SearchResults } from '../types';

interface UseSearchProps {
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  useIndexedDB?: boolean; // Enable IndexedDB search for large libraries
}

interface UseSearchReturn {
  query: string;
  setQuery: (query: string) => void;
  results: SearchResults;
  isSearching: boolean;
  clearSearch: () => void;
}

/**
 * Normalize string for search (lowercase, remove accents)
 */
function normalizeString(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Check if a string matches a pre-normalized search query
 */
function matchesNormalizedQuery(text: string, normalizedQuery: string): boolean {
  return normalizeString(text).includes(normalizedQuery);
}

/**
 * useSearch - Hook for searching the music library
 * Uses fast in-memory filtering when the library is loaded in RAM,
 * with optional IndexedDB fallback when explicitly requested.
 */
export function useSearch({ tracks, artists, albums, useIndexedDB = false }: UseSearchProps): UseSearchReturn {
  const [query, setQueryState] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [dbResults, setDbResults] = useState<SearchResults | null>(null);

  // Only hit IndexedDB when explicitly requested or when tracks aren't in memory
  const shouldUseDB = useIndexedDB;
  // Monotonic token: any newer query (or clear) invalidates in-flight
  // searches so they can never overwrite fresher state.
  const searchTokenRef = useRef(0);

  // Debounce the query
  useEffect(() => {
    if (query === '') {
      setDebouncedQuery('');
      setIsSearching(false);
      setDbResults(null);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, LIMITS.SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  // IndexedDB search effect
  useEffect(() => {
    if (!shouldUseDB || !debouncedQuery.trim()) {
      setIsSearching(false);
      return;
    }

    const token = ++searchTokenRef.current;
    setIsSearching(true);

    const performSearch = async () => {
      try {
        const [searchedTracks, searchedArtists, searchedAlbums] = await Promise.all([
          DatabaseService.searchTracks(debouncedQuery, 50),
          DatabaseService.searchArtists(debouncedQuery, 20),
          DatabaseService.searchAlbums(debouncedQuery, 20),
        ]);

        if (token !== searchTokenRef.current) return;

        setDbResults({
          tracks: searchedTracks,
          artists: searchedArtists,
          albums: searchedAlbums,
        });
      } catch (error) {
        console.warn('IndexedDB search failed', error);
        if (token !== searchTokenRef.current) return;
        // Null results fall through to the in-memory path below; when
        // shouldUseDB is true that yields empty results by design.
        setDbResults(null);
      } finally {
        if (token === searchTokenRef.current) {
          setIsSearching(false);
        }
      }
    };

    performSearch();
  }, [debouncedQuery, shouldUseDB]);

  // Set query with trimming
  const setQuery = useCallback((newQuery: string) => {
    setQueryState(newQuery);
  }, []);

  // Clear search
  const clearSearch = useCallback(() => {
    searchTokenRef.current++; // invalidate any in-flight DB search
    setQueryState('');
    setDebouncedQuery('');
    setDbResults(null);
    setIsSearching(false);
  }, []);

  // In-memory search results (pre-normalizes query once per search instead of 3x per item)
  const inMemoryResults = useMemo((): SearchResults => {
    if (!debouncedQuery.trim() || shouldUseDB) {
      return { tracks: [], artists: [], albums: [] };
    }

    const normalizedQuery = normalizeString(debouncedQuery.trim());

    const matchedTracks = tracks.filter(track =>
      matchesNormalizedQuery(track.title, normalizedQuery) ||
      matchesNormalizedQuery(track.artist, normalizedQuery) ||
      matchesNormalizedQuery(track.album, normalizedQuery)
    );

    const matchedArtists = artists.filter(artist =>
      matchesNormalizedQuery(artist.name, normalizedQuery)
    );

    const matchedAlbums = albums.filter(album =>
      matchesNormalizedQuery(album.name, normalizedQuery) ||
      matchesNormalizedQuery(album.artist, normalizedQuery)
    );

    return {
      tracks: matchedTracks,
      artists: matchedArtists,
      albums: matchedAlbums,
    };
  }, [debouncedQuery, tracks, artists, albums, shouldUseDB]);

  // Clear isSearching after in-memory search completes
  useEffect(() => {
    if (debouncedQuery.trim() && !shouldUseDB) {
      setIsSearching(false);
    }
  }, [debouncedQuery, shouldUseDB]);

  // Use DB results if available, otherwise in-memory
  const results = dbResults || inMemoryResults;

  return {
    query,
    setQuery,
    results,
    isSearching,
    clearSearch,
  };
}

export default useSearch;
