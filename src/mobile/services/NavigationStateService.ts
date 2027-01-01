// src/mobile/services/NavigationStateService.ts
// Service for persisting library navigation state

import type { LibraryView } from '../types';

const STORAGE_KEY = 'fluxos_library_navigation';

export interface LibraryNavigationState {
  activeView: LibraryView;
  selectedArtist: string | null;
  selectedAlbum: string | null;
  selectedFolder: string | null;
  scrollPosition?: number;
}

const DEFAULT_STATE: LibraryNavigationState = {
  activeView: 'tracks',
  selectedArtist: null,
  selectedAlbum: null,
  selectedFolder: null,
};

/**
 * NavigationStateService - Persists library navigation state to localStorage
 */
export const NavigationStateService = {
  /**
   * Save navigation state to localStorage
   */
  save(state: LibraryNavigationState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('NavigationStateService: Failed to save state', error);
    }
  },

  /**
   * Load navigation state from localStorage
   */
  load(): LibraryNavigationState {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        // Validate activeView against the union — older schemas may hold
        // values that are no longer valid LibraryView members.
        const parsed = JSON.parse(stored) as Partial<LibraryNavigationState>;
        const validViews = ['tracks', 'favorites', 'playlists', 'artists', 'albums', 'folders'] as const;
        const activeView = validViews.includes(parsed.activeView as typeof validViews[number])
          ? (parsed.activeView as LibraryNavigationState['activeView'])
          : DEFAULT_STATE.activeView;
        return { ...DEFAULT_STATE, ...parsed, activeView };
      }
    } catch (error) {
      console.warn('NavigationStateService: Failed to load state', error);
    }
    return DEFAULT_STATE;
  },
};

export default NavigationStateService;
