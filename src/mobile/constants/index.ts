// src/mobile/constants/index.ts
// Centralized constants for the Fluxos mobile music player

/**
 * Storage keys for localStorage persistence
 */
export const STORAGE_KEYS = {
  FAVORITES: 'fluxos_favorites',
  RECENTLY_PLAYED: 'fluxos_recently_played',
  PLAYLISTS: 'fluxos_playlists',
  AUDIO_SETTINGS: 'fluxos_audio_settings',
  CUSTOM_PRESETS: 'fluxos_custom_presets',
  ACTIVE_PRESET_ID: 'fluxos_active_preset_id',
  TRACK_PRESETS: 'fluxos_track_presets',
  PLAYBACK_SESSION: 'fluxos_playback_session',
  CUSTOM_FOLDERS: 'fluxos_custom_folders',
  // Legacy keys (values must not change — already persisted on devices)
  APP_LANGUAGE: 'app_language',
  USERNAME: 'username',
  ONBOARDING_COMPLETED: 'onboarding_completed',
} as const;

/**
 * App identity — single source of truth for version strings in the UI
 */
export const APP_INFO = {
  NAME: 'Fluxos',
  VERSION: '2.0.0',
  BUILD: '1',
} as const;

/**
 * Default values for various settings
 */
export const DEFAULT_VALUES = {
  VOLUME: 100,
  SPEED: 1.0,
  BASS: 0,
  REVERB: 0,
  UNKNOWN_ARTIST: 'Artista Desconhecido',
  UNKNOWN_ALBUM: 'Álbum Desconhecido',
  UNKNOWN_TITLE: 'Faixa Desconhecida',
} as const;

/**
 * Limits and thresholds
 */
export const LIMITS = {
  RECENTLY_PLAYED_MAX: 50,
  LIBRARY_CACHE_VERSION: 1,
  SCAN_BATCH_SIZE: 50,
  COVER_EXTRACTION_CONCURRENCY: 4,
  VIRTUAL_SCROLL_THRESHOLD: 100,
  DEBOUNCE_SAVE_MS: 500,
  SEARCH_DEBOUNCE_MS: 300,
} as const;

/**
 * Supported audio file extensions
 */
export const AUDIO_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.m4a',
  '.flac',
  '.ogg',
  '.aac',
  '.wma',
] as const;

/**
 * Default folders to scan on Android
 */
export const DEFAULT_SCAN_FOLDERS = [
  { path: 'Music', label: 'Música' },
  { path: 'Download', label: 'Downloads' },
  { path: '', label: 'Documentos' },
] as const;

