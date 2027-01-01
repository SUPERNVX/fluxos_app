// src/mobile/pages/SearchPage.tsx
// Search page with real library search

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { useLibraryContext } from '../context/LibraryContext';
import TrackItem from '../components/TrackItem';
import PlaylistSheet from '../components/PlaylistSheet';
import type { Track as LibraryTrack } from '../types';
import { convertToPlayerTrack } from '../utils/trackConverters';
import { useTranslation } from 'react-i18next';

const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { playTrack, playNext, addToQueue, currentTrack, isPlaying } = usePlayer();
  const [playlistSheetTrack, setPlaylistSheetTrack] = useState<LibraryTrack | null>(null);
  const {
    tracks,
    artists,
    albums,
    playlists,
    searchQuery,
    setSearchQuery,
    searchResults,
    isSearching,
    clearSearch,
    isFavorite,
    toggleFavorite,
    getRecentTracks,
  } = useLibraryContext();

  // Handle track play
  const handlePlayTrack = (track: LibraryTrack, allTracks: LibraryTrack[]) => {
    const playerTracks = allTracks.map(convertToPlayerTrack);
    playTrack(convertToPlayerTrack(track), playerTracks);
  };

  // Get recent tracks — memoized so keystrokes (which re-render via the
  // context query state) don't rebuild a Map over the whole library each time
  const recentTracks = useMemo(() => getRecentTracks(10), [getRecentTracks]);

  // Has search results
  const hasResults = searchResults.tracks.length > 0 ||
    searchResults.artists.length > 0 ||
    searchResults.albums.length > 0;

  return (
    <div className="bg-background-light dark:bg-background-dark text-gray-800 dark:text-gray-100 min-h-screen font-sans pb-24">
      {/* Header */}
      <header className="pt-6 pb-2 px-6 flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors">
          <span className="material-icons-round text-2xl">chevron_left</span>
        </button>
        <div className="flex items-baseline gap-2">
          <h1 className="font-display font-bold text-lg tracking-widest uppercase">{t('search.title')}</h1>
          <span className="font-display text-primary text-xs font-bold">V3.0</span>
        </div>
      </header>

      {/* Search Input */}
      <div className="px-6 mt-4">
        <div className="relative group">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <span className={`material-icons-round text-2xl text-primary transition-colors ${isSearching ? 'animate-pulse' : ''
              }`}>search</span>
          </div>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="block w-full pl-12 pr-12 py-4 rounded-2xl bg-white dark:bg-card-dark border-none shadow-float ring-2 ring-transparent focus:ring-primary focus:shadow-neon transition-all duration-300 placeholder-text-sub-light dark:placeholder-text-sub-dark font-display text-sm"
            placeholder={t('search.placeholder')}
            type="text"
          />
          {searchQuery && (
            <button
              onClick={clearSearch}
              className="absolute inset-y-0 right-0 pr-4 flex items-center"
            >
              <span className="material-icons-round text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">close</span>
            </button>
          )}
        </div>
      </div>

      {/* Directory (when no search) */}
      {!searchQuery && (
        <div className="px-6 mt-8">
          <h2 className="font-display text-xs text-text-sub-light dark:text-text-sub-dark uppercase tracking-widest mb-4">{t('search.directory')}</h2>
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => navigate('/library')}
              className="relative overflow-hidden group bg-white dark:bg-card-dark rounded-2xl p-4 shadow-sm hover:shadow-neon transition-all duration-300 text-left border border-transparent hover:border-primary/30"
            >
              <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                <span className="material-icons-round text-6xl text-primary transform rotate-12">mic_external_on</span>
              </div>
              <div className="relative z-10">
                <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-3 text-secondary dark:text-purple-300">
                  <span className="material-icons-round">person</span>
                </div>
                <h3 className="font-bold text-lg">{t('library.artists')}</h3>
                <p className="text-xs text-text-sub-light font-display mt-1">{artists.length} {t('library.artists').toUpperCase()}</p>
              </div>
            </button>
            <button
              onClick={() => navigate('/library')}
              className="relative overflow-hidden group bg-white dark:bg-card-dark rounded-2xl p-4 shadow-sm hover:shadow-neon transition-all duration-300 text-left border border-transparent hover:border-primary/30"
            >
              <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                <span className="material-icons-round text-6xl text-primary transform rotate-12">album</span>
              </div>
              <div className="relative z-10">
                <div className="w-10 h-10 rounded-lg bg-pink-100 dark:bg-pink-900/30 flex items-center justify-center mb-3 text-primary">
                  <span className="material-icons-round">album</span>
                </div>
                <h3 className="font-bold text-lg">{t('library.albums')}</h3>
                <p className="text-xs text-text-sub-light font-display mt-1">{albums.length} {t('library.albums').toUpperCase()}</p>
              </div>
            </button>
            <button
              onClick={() => navigate('/library')}
              className="relative overflow-hidden group bg-white dark:bg-card-dark rounded-2xl p-4 shadow-sm hover:shadow-neon transition-all duration-300 text-left border border-transparent hover:border-primary/30"
            >
              <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                <span className="material-icons-round text-6xl text-primary transform rotate-12">graphic_eq</span>
              </div>
              <div className="relative z-10">
                <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-3 text-blue-500 dark:text-blue-300">
                  <span className="material-icons-round">library_music</span>
                </div>
                <h3 className="font-bold text-lg">{t('library.tracks')}</h3>
                <p className="text-xs text-text-sub-light font-display mt-1">{tracks.length} {t('library.tracks').toUpperCase()}</p>
              </div>
            </button>
            <button
              onClick={() => navigate('/playlists')}
              className="relative overflow-hidden group bg-white dark:bg-card-dark rounded-2xl p-4 shadow-sm hover:shadow-neon transition-all duration-300 text-left border border-transparent hover:border-primary/30"
            >
              <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                <span className="material-icons-round text-6xl text-primary transform rotate-12">queue_music</span>
              </div>
              <div className="relative z-10">
                <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-3 text-green-500 dark:text-green-300">
                  <span className="material-icons-round">folder_special</span>
                </div>
                <h3 className="font-bold text-lg">{t('library.playlists')}</h3>
                <p className="text-xs text-text-sub-light font-display mt-1">{playlists.length} {t('library.playlists').toUpperCase()}</p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Search Results */}
      {searchQuery && (
        <div className="px-6 mt-6">
          {/* Tracks Results */}
          {searchResults.tracks.length > 0 && (
            <div className="mb-6">
              <h2 className="font-display text-xs text-text-sub-light dark:text-text-sub-dark uppercase tracking-widest mb-3">
                {t('search.results_tracks', { count: searchResults.tracks.length })}
              </h2>
              <div className="space-y-3">
                {searchResults.tracks.slice(0, 10).map((track) => (
                  <TrackItem
                    key={track.id}
                    track={track}
                    isPlaying={currentTrack?.id === track.id && isPlaying}
                    isFavorite={isFavorite(track.id)}
                    onPlay={() => handlePlayTrack(track, searchResults.tracks)}
                    onFavoriteToggle={() => toggleFavorite(track.id)}
                    onOptionsClick={() => setPlaylistSheetTrack(track)}
                  />
                ))}
                {searchResults.tracks.length > 10 && (
                  <p className="text-center text-sm text-gray-500 py-2">
                    {t('search.more_results', { count: searchResults.tracks.length - 10 })}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Artists Results */}
          {searchResults.artists.length > 0 && (
            <div className="mb-6">
              <h2 className="font-display text-xs text-text-sub-light dark:text-text-sub-dark uppercase tracking-widest mb-3">
                {t('search.results_artists', { count: searchResults.artists.length })}
              </h2>
              <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-2 px-2 pb-2">
                {searchResults.artists.map((artist) => (
                  <div
                    key={artist.id}
                    onClick={() => navigate('/library')}
                    className="shrink-0 w-24 text-center cursor-pointer"
                  >
                    <div className="w-20 h-20 mx-auto rounded-full overflow-hidden bg-gray-200 dark:bg-white/5 mb-2">
                      {artist.coverUrl ? (
                        <img src={artist.coverUrl} alt={artist.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="material-icons-round text-primary/50 text-3xl">person</span>
                        </div>
                      )}
                    </div>
                    <p className="text-xs font-medium truncate">{artist.name}</p>
                    <p className="text-xs text-gray-500">{t('library.track_count', { count: artist.trackCount })}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Albums Results */}
          {searchResults.albums.length > 0 && (
            <div className="mb-6">
              <h2 className="font-display text-xs text-text-sub-light dark:text-text-sub-dark uppercase tracking-widest mb-3">
                {t('search.results_albums', { count: searchResults.albums.length })}
              </h2>
              <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-2 px-2 pb-2">
                {searchResults.albums.map((album) => (
                  <div
                    key={album.id}
                    onClick={() => navigate('/library')}
                    className="shrink-0 w-32 cursor-pointer"
                  >
                    <div className="w-32 h-32 rounded-xl overflow-hidden bg-gray-200 dark:bg-white/5 mb-2">
                      {album.coverUrl ? (
                        <img src={album.coverUrl} alt={album.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="material-icons-round text-primary/30 text-4xl">album</span>
                        </div>
                      )}
                    </div>
                    <p className="text-xs font-medium truncate">{album.name}</p>
                    <p className="text-xs text-gray-500 truncate">{album.artist}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {!hasResults && !isSearching && (
            <div className="text-center py-16 text-gray-500">
              <span className="material-icons-round text-5xl mb-4 block opacity-50">search_off</span>
              <p className="font-medium">{t('search.no_results')}</p>
              <p className="text-sm mt-2 opacity-70">{t('search.try_another_term')}</p>
            </div>
          )}
        </div>
      )}

      {/* Recent Tracks (when no search) */}
      {!searchQuery && recentTracks.length > 0 && (
        <div className="px-6 mt-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-display text-xs text-text-sub-light dark:text-text-sub-dark uppercase tracking-widest">
              {t('search.recent_played')}
            </h2>
          </div>
          <div className="space-y-3">
            {recentTracks.map((track) => (
              <TrackItem
                key={track.id}
                track={track}
                isPlaying={currentTrack?.id === track.id && isPlaying}
                isFavorite={isFavorite(track.id)}
                onPlay={() => handlePlayTrack(track, recentTracks)}
                onFavoriteToggle={() => toggleFavorite(track.id)}
                onOptionsClick={() => setPlaylistSheetTrack(track)}
                showOptions={true}
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty State (when no search and no recent) */}
      {!searchQuery && recentTracks.length === 0 && tracks.length === 0 && (
        <div className="px-6 mt-8">
          <div className="text-center py-16 text-gray-500">
            <span className="material-icons-round text-5xl mb-4 block opacity-50">library_music</span>
            <p className="font-medium">{t('library.empty_title')}</p>
            <p className="text-sm mt-2 opacity-70">{t('library.empty_subtitle')}</p>
          </div>
        </div>
      )}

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
    </div>
  );
};

export default SearchPage;
