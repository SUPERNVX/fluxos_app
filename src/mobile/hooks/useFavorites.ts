// src/mobile/hooks/useFavorites.ts
// Hook for managing favorite tracks

import { useState, useCallback, useMemo } from 'react';
import { StorageService } from '../services/StorageService';

interface UseFavoritesReturn {
  favorites: string[];
  isFavorite: (trackId: string) => boolean;
  toggleFavorite: (trackId: string) => void;
  addFavorite: (trackId: string) => void;
  removeFavorite: (trackId: string) => void;
  clearFavorites: () => void;
}

/**
 * useFavorites - Hook for managing favorite tracks
 */
export function useFavorites(): UseFavoritesReturn {
  const [favorites, setFavorites] = useState<string[]>(() => 
    StorageService.getFavorites()
  );

  // Set for O(1) lookup across virtualized track lists
  const favoritesSet = useMemo(() => new Set(favorites), [favorites]);

  // Check if a track is favorited
  const isFavorite = useCallback((trackId: string): boolean => {
    return favoritesSet.has(trackId);
  }, [favoritesSet]);

  // Toggle favorite status
  const toggleFavorite = useCallback((trackId: string) => {
    setFavorites(prev => {
      const isFav = prev.includes(trackId);
      let newFavorites: string[];
      
      if (isFav) {
        newFavorites = prev.filter(id => id !== trackId);
      } else {
        newFavorites = [...prev, trackId];
      }
      
      StorageService.setFavorites(newFavorites);
      return newFavorites;
    });
  }, []);

  // Add to favorites
  const addFavorite = useCallback((trackId: string) => {
    setFavorites(prev => {
      if (prev.includes(trackId)) return prev;
      const newFavorites = [...prev, trackId];
      StorageService.setFavorites(newFavorites);
      return newFavorites;
    });
  }, []);

  // Remove from favorites
  const removeFavorite = useCallback((trackId: string) => {
    setFavorites(prev => {
      const newFavorites = prev.filter(id => id !== trackId);
      StorageService.setFavorites(newFavorites);
      return newFavorites;
    });
  }, []);

  // Clear all favorites
  const clearFavorites = useCallback(() => {
    setFavorites([]);
    StorageService.setFavorites([]);
  }, []);

  return {
    favorites,
    isFavorite,
    toggleFavorite,
    addFavorite,
    removeFavorite,
    clearFavorites,
  };
}

export default useFavorites;
