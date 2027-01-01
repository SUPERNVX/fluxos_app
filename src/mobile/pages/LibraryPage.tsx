import React, { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Virtuoso, VirtuosoGrid, type VirtuosoHandle } from 'react-virtuoso';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayer } from '../context/PlayerContext';
import { useLibraryContext } from '../context/LibraryContext';
import { NavigationStateService } from '../services/NavigationStateService';
import PlaylistSheet from '../components/PlaylistSheet';
import { PromptDialog } from '../components/Dialogs';
import TrackItem from '../components/TrackItem';
import type { LibraryView, Track as LibraryTrack, Artist, Album, Folder } from '../types';
import { useTranslation } from 'react-i18next';
import { convertToPlayerTrack } from '../utils/trackConverters';
import { getTotalDuration } from '../../lib/getTotalDuration';

interface TrackRowProps {
  track: LibraryTrack;
  currentTrackId: string | undefined;
  isPlaying: boolean;
  isFavorite: (id: string) => boolean;
  onPlay: (track: LibraryTrack) => void;
  onFavoriteToggle: (id: string) => void;
  onOptionsClick: (track: LibraryTrack) => void;
}

const TrackRow = memo(({ track, currentTrackId, isPlaying, isFavorite, onPlay, onFavoriteToggle, onOptionsClick }: TrackRowProps) => (
  <div className="pb-4 px-2">
    <TrackItem
      track={track}
      isPlaying={currentTrackId === track.id && isPlaying}
      isFavorite={isFavorite(track.id)}
      showDuration={true}
      showArtist={true}
      showOptions={true}
      onPlay={() => onPlay(track)}
      onFavoriteToggle={() => onFavoriteToggle(track.id)}
      onOptionsClick={() => onOptionsClick(track)}
    />
  </div>
));
TrackRow.displayName = 'TrackRow';

const ArtistRow = memo(({ artist, onSelect }: { artist: Artist; onSelect: (name: string) => void }) => {
  const { t } = useTranslation();
  return (
    <div className="pb-4 px-2">
      <div
        onClick={() => onSelect(artist.name)}
        className="group flex items-center p-3 rounded-2xl bg-surface-light dark:bg-surface-dark border border-gray-100 dark:border-white/5 hover:border-primary/30 transition-all cursor-pointer"
      >
        <div className="w-14 h-14 shrink-0 mr-4 rounded-full overflow-hidden bg-gray-200 dark:bg-white/5">
          {artist.coverUrl ? (
            <img src={artist.coverUrl} alt={artist.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="material-icons-round text-primary/50 text-2xl">person</span>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{artist.name}</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t('library.track_count', { count: artist.trackCount })}</p>
        </div>
        <span className="material-icons-round text-gray-300 dark:text-gray-600 text-lg">chevron_right</span>
      </div>
    </div>
  );
});
ArtistRow.displayName = 'ArtistRow';

const AlbumCard = memo(({ album, onSelect }: { album: Album; onSelect: (name: string) => void }) => {
  const { t } = useTranslation();
  return (
    <div
      onClick={() => onSelect(album.name)}
      className="bg-surface-light dark:bg-surface-dark rounded-2xl overflow-hidden border border-gray-100 dark:border-white/5 hover:border-primary/30 transition-all cursor-pointer"
    >
      <div className="aspect-square bg-gray-200 dark:bg-white/5">
        {album.coverUrl ? (
          <img src={album.coverUrl} alt={album.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="material-icons-round text-primary/30 text-4xl">album</span>
          </div>
        )}
      </div>
      <div className="p-3">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{album.name}</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{album.artist}</p>
        <p className="text-xs text-gray-400 mt-1">{t('library.track_count', { count: album.trackCount })}</p>
      </div>
    </div>
  );
});
AlbumCard.displayName = 'AlbumCard';

const FolderRow = memo(({ folder, onSelect }: { folder: Folder; onSelect: (path: string) => void }) => {
  const { t } = useTranslation();
  return (
    <div className="pb-4 px-2">
      <div
        onClick={() => onSelect(folder.path)}
        className="group flex items-center p-3 rounded-2xl bg-surface-light dark:bg-surface-dark border border-gray-100 dark:border-white/5 hover:border-primary/30 transition-all cursor-pointer"
      >
        <div className="w-14 h-14 shrink-0 mr-4 rounded-xl bg-gray-200 dark:bg-gray-800 flex items-center justify-center text-gray-400 dark:text-gray-600">
          <span className="material-icons-round text-2xl">folder</span>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{folder.name}</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t('library.folder_subtitle', { count: folder.trackCount })}</p>
        </div>
        <span className="material-icons-round text-gray-300 dark:text-gray-600 text-lg">chevron_right</span>
      </div>
    </div>
  );
});
FolderRow.displayName = 'FolderRow';

// Shared spacer below virtualized lists (clears the bottom navigation).
// Hoisted to module scope: inline arrow components in `components` create a
// new component type per render and force Virtuoso to remount the footer.
const ListFooter = memo(() => <div className="h-24" />);
ListFooter.displayName = 'ListFooter';
const listFooterComponents = { Footer: ListFooter };

const LibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { playTrack, playNext, addToQueue, currentTrack, isPlaying, togglePlay } = usePlayer();
  const {
    tracks,
    artists,
    albums,
    folders,
    playlists,
    favorites,
    isLoading,
    isScanning,
    error,
    hasPermission,
    scanProgress,
    refresh,
    isFavorite,
    toggleFavorite,
    getFavoriteTracks,
    createPlaylist,
    deletePlaylist,
    getPlaylistTracks,
    getTracksByArtist,
    getTracksByAlbum,
    getTracksByFolder,
  } = useLibraryContext();

  // Load saved navigation state on mount
  const savedState = useRef(NavigationStateService.load());

  const [activeView, setActiveView] = useState<LibraryView>(savedState.current.activeView);
  const [selectedArtist, setSelectedArtist] = useState<string | null>(savedState.current.selectedArtist);
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(savedState.current.selectedAlbum);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(savedState.current.selectedFolder);
  const [playlistSheetTrack, setPlaylistSheetTrack] = useState<LibraryTrack | null>(null);
  const [showCreatePlaylistModal, setShowCreatePlaylistModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [createFromFavs, setCreateFromFavs] = useState(false);

  // Save navigation state when it changes (without scrollPosition — handled separately)
  useEffect(() => {
    NavigationStateService.save({
      activeView,
      selectedArtist,
      selectedAlbum,
      selectedFolder,
    });
  }, [activeView, selectedArtist, selectedAlbum, selectedFolder]);

  // Dynamic scroll key based on current navigation context
  const scrollKey = `${activeView}|${selectedArtist ?? ''}|${selectedAlbum ?? ''}|${selectedFolder ?? ''}`;
  const scrollKeyRef = useRef(scrollKey);
  scrollKeyRef.current = scrollKey;
  const initialScrollKey = useRef(scrollKey);
  const scrollRestoredRef = useRef(false);
  const virtuosoRef = useRef<VirtuosoHandle>(null);

  // Get tracks for current view
  // Memoized so the array identity is stable between renders — this keeps
  // handlePlayTrack stable and lets the memoized virtualized rows actually
  // skip re-renders on unrelated updates (e.g. favorite toggles).
  const displayTracks = useMemo(() => {
    if (selectedArtist) return getTracksByArtist(selectedArtist);
    if (selectedAlbum) return getTracksByAlbum(selectedAlbum);
    if (selectedFolder) return getTracksByFolder(selectedFolder);
    if (activeView === 'favorites') return getFavoriteTracks();
    return tracks;
  }, [selectedArtist, selectedAlbum, selectedFolder, activeView, tracks, getTracksByArtist, getTracksByAlbum, getTracksByFolder, getFavoriteTracks]);

  const handleSaveNewPlaylist = useCallback(() => {
    if (!newPlaylistName.trim()) return;
    const created = createPlaylist(
      newPlaylistName.trim(),
      createFromFavs ? favorites : []
    );
    setNewPlaylistName('');
    setCreateFromFavs(false);
    setShowCreatePlaylistModal(false);
    if (created) {
      navigate(`/playlist/${created.id}`);
    }
  }, [newPlaylistName, createPlaylist, createFromFavs, favorites, navigate]);

  // Save { scrollY, index } to sessionStorage for the current context
  const saveScroll = useCallback(() => {
    const key = scrollKeyRef.current;
    const scrollY = window.scrollY;
    const HEADER_HEIGHT = 420;
    const ITEM_HEIGHT = 76;
    const index = Math.max(0, Math.floor((scrollY - HEADER_HEIGHT) / ITEM_HEIGHT));
    sessionStorage.setItem(`fluxos_scroll_${key}`, JSON.stringify({ scrollY, index }));
  }, []);

  // Save on scroll (throttled with rAF) — captures active user scrolling
  useEffect(() => {
    let rafId: number | null = null;
    const handle = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(saveScroll);
    };
    window.addEventListener('scroll', handle, { passive: true });
    return () => {
      window.removeEventListener('scroll', handle);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [saveScroll]);

  // Save when app is backgrounded / tab hidden (DOM is still intact)
  useEffect(() => {
    const handle = () => {
      if (document.visibilityState === 'hidden') saveScroll();
    };
    document.addEventListener('visibilitychange', handle);
    return () => document.removeEventListener('visibilitychange', handle);
  }, [saveScroll]);

  // Restore scroll position once data is ready
  useEffect(() => {
    if (scrollRestoredRef.current) return;
    if (isLoading || displayTracks.length === 0) return;

    scrollRestoredRef.current = true;
    const savedData = sessionStorage.getItem(`fluxos_scroll_${initialScrollKey.current}`);
    if (!savedData) return;

    try {
      const { scrollY, index } = JSON.parse(savedData);
      const isVirtuosoView = activeView === 'tracks' || activeView === 'artists' || activeView === 'folders' || selectedArtist !== null || selectedAlbum !== null || selectedFolder !== null;

      if (isVirtuosoView && typeof index === 'number' && index > 0) {
        requestAnimationFrame(() => {
          virtuosoRef.current?.scrollToIndex({ index, align: 'start', behavior: 'auto' });
        });
      } else if (typeof scrollY === 'number' && scrollY > 0) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            window.scrollTo({ top: scrollY, behavior: 'instant' });
          });
        });
      }
    } catch {
      // Invalid saved data, skip restoration
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, displayTracks.length]);

  // Jump to current track — only when it's scrolled out of view
  const currentTrackIndex = useMemo(
    () => (currentTrack ? displayTracks.findIndex((t) => t.id === currentTrack.id) : -1),
    [displayTracks, currentTrack],
  );
  const [visibleRange, setVisibleRange] = useState<{ startIndex: number; endIndex: number } | null>(null);
  const showJumpButton =
    currentTrackIndex !== -1 &&
    visibleRange !== null &&
    (currentTrackIndex < visibleRange.startIndex - 1 || currentTrackIndex > visibleRange.endIndex + 1) &&
    (activeView === 'tracks' || !!selectedArtist || !!selectedAlbum || !!selectedFolder);

  const handleJumpToCurrent = useCallback(() => {
    if (currentTrackIndex !== -1) {
      virtuosoRef.current?.scrollToIndex({ index: currentTrackIndex, align: 'center', behavior: 'smooth' });
    }
  }, [currentTrackIndex]);

  // Header subtitle — O(n) sum over the library, so compute only when tracks change
  const totalTracksLabel = useMemo(
    () => (tracks.length > 0 ? t('library.total_tracks', { count: tracks.length, duration: getTotalDuration(tracks, t) }) : t('library.no_local_files')),
    [tracks, t],
  );

  // Handle track play
  const handlePlayTrack = useCallback((track: LibraryTrack) => {
    const allTracks = displayTracks.map(convertToPlayerTrack);
    playTrack(convertToPlayerTrack(track), allTracks);
  }, [displayTracks, playTrack]);

  // Handle back from detail view
  const handleBack = () => {
    if (selectedArtist || selectedAlbum || selectedFolder) {
      setSelectedArtist(null);
      setSelectedAlbum(null);
      setSelectedFolder(null);
    } else {
      navigate(-1);
    }
  };

  const handleOptionsClick = useCallback((track: LibraryTrack) => {
    setPlaylistSheetTrack(track);
  }, []);

  return (
    <div className="bg-background-light dark:bg-background-dark text-gray-800 dark:text-gray-100 min-h-screen font-sans antialiased">
      <div className="max-w-md mx-auto min-h-screen bg-background-light dark:bg-background-dark relative shadow-2xl flex flex-col pb-24">

        {/* Header with current track display */}
        <header className="relative bg-surface-light dark:bg-surface-dark rounded-b-[3rem] shadow-lg z-10 pb-8 transition-colors duration-300">
          {/* Decorative blobs */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-secondary/10 dark:bg-secondary/20 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-primary/10 dark:bg-primary/20 rounded-full blur-2xl -ml-8 -mb-8 pointer-events-none"></div>

          <div className="px-6 pt-6 pb-4">
            {/* Top bar */}
            <div className="flex justify-between items-center mb-6">
              <button onClick={handleBack} className="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-gray-600 dark:text-gray-300">
                <span className="material-icons-round">
                  {selectedArtist || selectedAlbum || selectedFolder ? 'arrow_back' : 'arrow_back_ios_new'}
                </span>
              </button>
              <span className="font-display text-xs tracking-widest text-primary uppercase font-bold">{t('library.title')}</span>
              <button onClick={refresh} className="p-2 -mr-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-gray-600 dark:text-gray-300">
                <span className={`material-icons-round ${isScanning ? 'animate-spin' : ''}`}>
                  refresh
                </span>
              </button>
            </div>

            {/* Current track / Library info display */}
            <div className="flex flex-col items-center justify-center text-center">
              <div className="relative w-40 h-40 mb-4 group">
                <div className="absolute inset-0 bg-linear-to-tr from-primary to-secondary rounded-2xl blur-lg opacity-40 group-hover:opacity-60 transition-opacity duration-500"></div>
                {currentTrack?.coverUrl ? (
                  <img
                    alt={currentTrack.title}
                    className="relative w-full h-full object-cover rounded-2xl shadow-xl z-10 border-2 border-white/20 dark:border-white/10"
                    src={currentTrack.coverUrl}
                  />
                ) : (
                  <div className="relative w-full h-full bg-linear-to-br from-primary to-secondary rounded-2xl shadow-xl z-10 border-2 border-white/20 dark:border-white/10 flex items-center justify-center">
                    <span className="material-icons-round text-white/80 text-6xl">music_note</span>
                  </div>
                )}
                <button
                  onClick={() => currentTrack ? togglePlay() : null}
                  className="absolute -bottom-3 -right-3 z-20 bg-black text-white p-2 rounded-full shadow-lg border border-gray-800 flex items-center justify-center hover:scale-105 transition-transform active:scale-95"
                >
                  <span className="material-icons-round text-primary text-xl">
                    {isPlaying ? 'pause' : 'play_arrow'}
                  </span>
                </button>
              </div>
              <h1 className="font-title text-3xl tracking-tight mb-1 dark:text-white text-gray-900">
                {currentTrack?.title || 'Fluxos'}
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                {totalTracksLabel}
              </p>
            </div>

            {/* Category tabs */}
            {!selectedArtist && !selectedAlbum && !selectedFolder && (
              <div className="flex gap-2.5 mt-6 overflow-x-auto no-scrollbar pb-1 -mx-2 px-2">
                {(['tracks', 'favorites', 'playlists', 'artists', 'albums', 'folders'] as LibraryView[]).map((view) => (
                  <button
                    key={view}
                    onClick={() => setActiveView(view)}
                    className={`px-4 py-2 rounded-full text-xs font-display font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${activeView === view
                      ? 'bg-primary text-white shadow-neon'
                      : 'bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10'
                      }`}
                  >
                    {view === 'favorites' && (
                      <span className="material-icons-round text-sm">favorite</span>
                    )}
                    {view === 'playlists' && (
                      <span className="material-icons-round text-sm">queue_music</span>
                    )}
                    <span>
                      {view === 'tracks' ? t('library.tracks') :
                        view === 'favorites' ? t('library.favorites', { defaultValue: 'Favoritas' }) :
                          view === 'playlists' ? t('library.playlists') :
                            view === 'artists' ? t('library.artists') :
                              view === 'albums' ? t('library.albums') : t('library.folders')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Scan Progress */}
        {isScanning && scanProgress && (
          <div className="px-6 py-3 bg-primary/10 border-b border-primary/20">
            <div className="flex items-center gap-3">
              <span className="material-icons-round text-primary animate-spin">refresh</span>
              <div className="flex-1">
                <p className="text-sm font-medium text-primary">{t('library.scanning')}</p>
                <p className="text-xs text-gray-500">{scanProgress.folder}</p>
              </div>
              <span className="text-sm font-mono text-primary">
                {scanProgress.total > 0 ? `${scanProgress.current}/${scanProgress.total}` : scanProgress.current}
              </span>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mx-6 mt-4 p-4 text-sm text-red-800 rounded-xl bg-red-50 dark:bg-red-900/20 dark:text-red-400">
            <span className="font-medium">{t('common.error')}:</span> {error}
          </div>
        )}

        {/* Permission Request */}
        {!hasPermission && !isLoading && (
          <div className="mx-6 mt-4 p-4 text-sm text-blue-800 rounded-xl bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400">
            <p>{t('library.permission_needed')}</p>
            <button onClick={refresh} className="mt-2 font-bold underline">
              {t('library.grant_permission')}
            </button>
          </div>
        )}

        {/* Main content */}
        <main className="flex-1 flex flex-col bg-background-light dark:bg-background-dark">
          {/* Section title */}
          {!selectedArtist && !selectedAlbum && !selectedFolder && (
            <div className="flex justify-between items-center mb-4 px-6 pt-6">
              <h2 className="text-lg font-bold font-display text-gray-900 dark:text-white flex items-center gap-2">
                {activeView === 'tracks' ? t('library.recent') :
                  activeView === 'favorites' ? t('library.favorites', { defaultValue: 'Favoritas' }) :
                    activeView === 'playlists' ? t('library.playlists') :
                      activeView === 'artists' ? t('library.artists') :
                        activeView === 'albums' ? t('library.albums') : t('library.folders')}
              </h2>
              {activeView === 'favorites' && favorites.length > 0 ? (
                <button
                  onClick={() => {
                    setCreateFromFavs(true);
                    setNewPlaylistName(t('playlists.favorites_playlist_default_name', { defaultValue: 'Minhas Favoritas ❤️' }));
                    setShowCreatePlaylistModal(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-500/10 text-red-500 text-xs font-display font-bold uppercase tracking-wider hover:bg-red-500/20 active:scale-95 transition-all"
                >
                  <span className="material-symbols-outlined text-sm">playlist_add</span>
                  {t('playlists.create_from_favorites', { defaultValue: 'Criar Playlist das Favoritas' })}
                </button>
              ) : activeView === 'playlists' ? (
                <button
                  onClick={() => {
                    setCreateFromFavs(false);
                    setNewPlaylistName('');
                    setShowCreatePlaylistModal(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-display font-bold uppercase tracking-wider hover:bg-primary/20 active:scale-95 transition-all"
                >
                  <span className="material-symbols-outlined text-sm">add</span>
                  {t('playlists.new_playlist')}
                </button>
              ) : (
                <button onClick={refresh} className="text-xs font-semibold text-primary hover:text-secondary transition-colors uppercase tracking-wider">
                  {isLoading ? t('common.loading') : t('library.refresh')}
                </button>
              )}
            </div>
          )}

          {/* Tracks & Favorites View (Virtualizado com Window Scroll) */}
          {(activeView === 'tracks' || activeView === 'favorites' || selectedArtist || selectedAlbum || selectedFolder) && (
            <div className="flex-1">
              {displayTracks.length > 0 ? (
                <Virtuoso
                  ref={virtuosoRef}
                  useWindowScroll
                  data={displayTracks}
                  rangeChanged={({ startIndex, endIndex }) => setVisibleRange({ startIndex, endIndex })}
                  itemContent={(index) => (
                    <TrackRow
                      track={displayTracks[index]}
                      currentTrackId={currentTrack?.id}
                      isPlaying={isPlaying}
                      isFavorite={isFavorite}
                      onPlay={handlePlayTrack}
                      onFavoriteToggle={toggleFavorite}
                      onOptionsClick={handleOptionsClick}
                    />
                  )}
                  components={listFooterComponents}
                />
              ) : (
                !isLoading && (
                  <div className="text-center py-16 text-gray-500 px-6">
                    <span className="material-icons-round text-5xl mb-4 block opacity-50">
                      {activeView === 'favorites' ? 'favorite_border' : 'library_music'}
                    </span>
                    <p className="font-medium">
                      {activeView === 'favorites'
                        ? t('library.no_favorites', { defaultValue: 'Nenhuma música favorita ainda' })
                        : t('library.no_tracks')}
                    </p>
                    <p className="text-sm mt-2 opacity-70">
                      {activeView === 'favorites'
                        ? t('library.favorites_hint', { defaultValue: 'Toque no coração em qualquer música para salvá-la aqui' })
                        : t('library.go_to_settings')}
                    </p>
                  </div>
                )
              )}
            </div>
          )}

          {/* Playlists View */}
          {activeView === 'playlists' && !selectedArtist && !selectedAlbum && !selectedFolder && (
            <div className="flex-1 px-4 pb-24 space-y-3">
              {/* Quick Create Buttons */}
              <div className="grid grid-cols-1 gap-2.5 mb-4">
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setCreateFromFavs(false);
                    setNewPlaylistName('');
                    setShowCreatePlaylistModal(true);
                  }}
                  className="flex items-center justify-center gap-2.5 w-full py-3.5 px-4 rounded-2xl bg-linear-to-r from-primary to-secondary text-white font-display font-bold text-sm shadow-neon transition-all"
                >
                  <span className="material-symbols-outlined text-lg">add</span>
                  <span>{t('playlists.new_playlist')}</span>
                </motion.button>

                {favorites.length > 0 && (
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setCreateFromFavs(true);
                      setNewPlaylistName(t('playlists.favorites_playlist_default_name', { defaultValue: 'Minhas Favoritas ❤️' }));
                      setShowCreatePlaylistModal(true);
                    }}
                    className="flex items-center justify-center gap-2.5 w-full py-3 px-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-500 font-display font-bold text-xs transition-all"
                  >
                    <span className="material-icons-round text-base">favorite</span>
                    <span>{t('playlists.create_from_favorites', { defaultValue: 'Criar Playlist das Favoritas' })} ({favorites.length})</span>
                  </motion.button>
                )}
              </div>

              {playlists.length > 0 ? (
                playlists.map((pl) => {
                  const plTracks = getPlaylistTracks(pl.id);
                  const cover = plTracks[0]?.coverUrl;
                  return (
                    <motion.div
                      key={pl.id}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => navigate(`/playlist/${pl.id}`)}
                      className="flex items-center justify-between p-3 rounded-2xl bg-surface-light dark:bg-surface-dark border border-gray-100 dark:border-white/5 hover:border-primary/30 transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-linear-to-br from-primary/20 to-secondary/20 flex items-center justify-center shrink-0">
                          {cover ? (
                            <img src={cover} alt={pl.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="material-symbols-outlined text-primary text-2xl">queue_music</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{pl.name}</h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {t('playlists.song_count', { count: plTracks.length, defaultValue: `${plTracks.length} músicas` })}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePlaylist(pl.id);
                        }}
                        className="p-2 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                      >
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                    </motion.div>
                  );
                })
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <span className="material-symbols-outlined text-5xl mb-3 block opacity-40">queue_music</span>
                  <p className="font-medium">{t('playlists.empty_title')}</p>
                  <p className="text-xs mt-1 opacity-70">{t('playlists.empty_subtitle')}</p>
                </div>
              )}
            </div>
          )}

          {/* Artists View (virtualized) */}
          {activeView === 'artists' && !selectedArtist && (
            <div className="flex-1">
              {artists.length > 0 ? (
                <Virtuoso
                  useWindowScroll
                  data={artists}
                  itemContent={(index) => (
                    <ArtistRow artist={artists[index]} onSelect={setSelectedArtist} />
                  )}
components={listFooterComponents}
                />
              ) : (
                !isLoading && (
                  <div className="text-center py-16 text-gray-500">
                    <span className="material-icons-round text-5xl mb-4 block opacity-50">person</span>
                    <p>{t('library.no_artists')}</p>
                  </div>
                )
              )}
            </div>
          )}

          {/* Albums View (virtualized grid) */}
          {activeView === 'albums' && !selectedAlbum && (
            <div className="flex-1 px-6 pt-2">
              {albums.length > 0 ? (
                <VirtuosoGrid
                  useWindowScroll
                  totalCount={albums.length}
                  listClassName="grid grid-cols-2 gap-4"
                  itemContent={(index) => (
                    <AlbumCard album={albums[index]} onSelect={setSelectedAlbum} />
                  )}
components={listFooterComponents}
                />
              ) : (
                !isLoading && (
                  <div className="text-center py-16 text-gray-500">
                    <span className="material-icons-round text-5xl mb-4 block opacity-50">album</span>
                    <p>{t('library.no_albums')}</p>
                  </div>
                )
              )}
            </div>
          )}

          {/* Folders View (virtualized) */}
          {activeView === 'folders' && !selectedFolder && (
            <div className="flex-1">
              {folders.length > 0 ? (
                <Virtuoso
                  useWindowScroll
                  data={folders}
                  itemContent={(index) => (
                    <FolderRow folder={folders[index]} onSelect={setSelectedFolder} />
                  )}
components={listFooterComponents}
                />
              ) : (
                !isLoading && (
                  <div className="text-center py-16 text-gray-500">
                    <span className="material-icons-round text-5xl mb-4 block opacity-50">folder</span>
                    <p>{t('library.no_folders')}</p>
                  </div>
                )
              )}
            </div>
          )}

          {/* Loading State */}
          {isLoading && !isScanning && (
            <div className="flex items-center justify-center py-16">
              <span className="material-icons-round text-primary text-4xl animate-spin">refresh</span>
            </div>
          )}
        </main>
      </div>

      {/* Jump to current track */}
      <AnimatePresence>
        {showJumpButton && (
          <motion.button
            key="jump-to-current"
            initial={{ opacity: 0, scale: 0.85, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            onClick={handleJumpToCurrent}
            className="fixed bottom-28 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-5 py-3 rounded-full bg-primary text-white font-bold text-sm shadow-neon-strong hover:bg-primary/90 active:scale-95 transition-colors"
            aria-label={t('library.jump_to_current')}
          >
            <span className="material-icons-round text-lg">my_location</span>
            {t('library.jump_to_current')}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Playlist Sheet */}
      <PlaylistSheet
        isOpen={!!playlistSheetTrack}
        onClose={() => setPlaylistSheetTrack(null)}
        trackId={playlistSheetTrack?.id || ''}
        trackTitle={playlistSheetTrack?.title}
        track={playlistSheetTrack}
        onPlayNext={(tItem) => playNext(convertToPlayerTrack(tItem))}
        onAddToQueue={(tItem) => addToQueue(convertToPlayerTrack(tItem))}
      />

      {/* Create Playlist Modal */}
      <PromptDialog
        isOpen={showCreatePlaylistModal}
        title={createFromFavs ? t('playlists.create_from_favorites', { defaultValue: 'Criar Playlist das Favoritas' }) : t('playlists.new_playlist')}
        value={newPlaylistName}
        placeholder={t('playlists.placeholder_name')}
        confirmLabel={t('common.create')}
        confirmDisabled={!newPlaylistName.trim()}
        onChange={setNewPlaylistName}
        onConfirm={handleSaveNewPlaylist}
        onCancel={() => {
          setShowCreatePlaylistModal(false);
          setNewPlaylistName('');
          setCreateFromFavs(false);
        }}
      />
    </div>
  );
};

export default LibraryPage;
