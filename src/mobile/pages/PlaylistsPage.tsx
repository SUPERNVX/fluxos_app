// src/mobile/pages/PlaylistsPage.tsx
// Playlists page with retrowave design

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useLibraryContext } from '../context/LibraryContext';
import { PromptDialog } from '../components/Dialogs';
import { useTranslation } from 'react-i18next';
import type { Track } from '../types';

const PlaylistsPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { playlists, favorites, createPlaylist, deletePlaylist, getPlaylistTracks } = useLibraryContext();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [createWithFavorites, setCreateWithFavorites] = useState(false);
  const [showOptionsFor, setShowOptionsFor] = useState<string | null>(null);

  // Pre-compute tracks per playlist once (avoids double lookup in render loop)
  const playlistTracksMap = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const playlist of playlists) {
      map.set(playlist.id, getPlaylistTracks(playlist.id));
    }
    return map;
  }, [playlists, getPlaylistTracks]);

  const handleCreatePlaylist = () => {
    if (newPlaylistName.trim()) {
      const created = createPlaylist(
        newPlaylistName.trim(),
        createWithFavorites ? favorites : []
      );
      setNewPlaylistName('');
      setCreateWithFavorites(false);
      setShowCreateDialog(false);
      if (created) {
        navigate(`/playlist/${created.id}`);
      }
    }
  };

  const handleOpenCreateFromFavorites = () => {
    setCreateWithFavorites(true);
    setNewPlaylistName(t('playlists.favorites_playlist_default_name', { defaultValue: 'Minhas Favoritas ❤️' }));
    setShowCreateDialog(true);
  };

  const handleDeletePlaylist = (playlistId: string) => {
    deletePlaylist(playlistId);
    setShowOptionsFor(null);
  };

  // Get cover for playlist (first track's cover or null)
  const getPlaylistCover = (tracks: Track[]): string | null => {
    if (tracks.length > 0 && tracks[0].coverUrl) {
      return tracks[0].coverUrl;
    }
    return null;
  };

  // Get playlist icon based on name
  const getPlaylistIcon = (name: string): string => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes('favorit')) return 'favorite';
    if (lowerName.includes('gym') || lowerName.includes('treino')) return 'fitness_center';
    if (lowerName.includes('focus') || lowerName.includes('foco')) return 'headphones';
    if (lowerName.includes('night') || lowerName.includes('noite')) return 'equalizer';
    if (lowerName.includes('chill') || lowerName.includes('relax')) return 'spa';
    return 'music_note';
  };

  return (
    <div className="bg-background-light dark:bg-background-dark text-slate-900 dark:text-white font-display overflow-x-hidden antialiased selection:bg-primary selection:text-white min-h-screen">
      <div className="relative flex min-h-screen w-full flex-col pb-24">
        {/* Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md p-4 pb-2 border-b border-gray-200 dark:border-white/5">
          <h2 className="text-2xl font-bold leading-tight tracking-tight flex-1 dark:text-white text-slate-900">
            {t('library.playlists')}
          </h2>
          <div className="flex w-12 items-center justify-end">
            <button
              onClick={() => navigate('/search')}
              className="flex items-center justify-center rounded-full w-10 h-10 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <span className="material-symbols-outlined text-slate-600 dark:text-gray-300">search</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex flex-col px-4 pt-6 gap-4">
          {/* Action Buttons: New Playlist + Create from Favorites */}
          <div className="flex flex-col gap-3">
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setCreateWithFavorites(false);
                setNewPlaylistName('');
                setShowCreateDialog(true);
              }}
              className="group relative w-full overflow-hidden rounded-2xl bg-linear-to-r from-primary to-secondary p-px shadow-lg shadow-primary/20"
            >
              <div className="relative flex h-14 w-full items-center justify-center gap-3 bg-white dark:bg-[#2a1a2a] rounded-[15px] group-hover:bg-white/90 dark:group-hover:bg-[#2a1a2a]/90 transition-all">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <span className="material-symbols-outlined">add</span>
                </div>
                <span className="text-base font-bold text-slate-800 dark:text-white">{t('playlists.new_playlist')}</span>
              </div>
            </motion.button>

            {favorites.length > 0 && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={handleOpenCreateFromFavorites}
                className="flex items-center justify-center gap-2.5 w-full py-3.5 px-4 rounded-2xl bg-red-500/10 hover:bg-red-500/15 border border-red-500/30 text-red-500 font-display font-bold text-sm transition-all"
              >
                <span className="material-icons-round text-lg">favorite</span>
                <span>{t('playlists.create_from_favorites', { defaultValue: 'Criar Playlist das Favoritas' })}</span>
                <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-xs">{favorites.length}</span>
              </motion.button>
            )}
          </div>

          {/* Playlists List */}
          <div className="flex flex-col gap-2 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-gray-500 mb-1 pl-1">
              {t('playlists.your_library')}
            </h3>

            <AnimatePresence initial={false}>
              {playlists.length > 0 ? (
                playlists.map((playlist) => {
                  const playlistTracks = playlistTracksMap.get(playlist.id) || [];
                  const cover = getPlaylistCover(playlistTracks);
                  const icon = getPlaylistIcon(playlist.name);

                  return (
                    <motion.div
                      key={playlist.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="group relative flex items-center justify-between gap-4 rounded-2xl p-2.5 bg-surface-light dark:bg-surface-dark border border-gray-100 dark:border-white/5 hover:border-primary/30 transition-all cursor-pointer"
                      onClick={() => navigate(`/playlist/${playlist.id}`)}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl shadow-md">
                          {cover ? (
                            <>
                              <div className="absolute inset-0 bg-linear-to-br from-purple-600 to-blue-600 opacity-40 mix-blend-overlay"></div>
                              <img
                                alt={playlist.name}
                                className="h-full w-full object-cover"
                                src={cover}
                              />
                            </>
                          ) : (
                            <div className="h-full w-full bg-linear-to-tr from-primary/30 to-secondary/30 flex items-center justify-center">
                              <span className="material-symbols-outlined text-primary text-2xl">{icon}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col justify-center min-w-0">
                          <p className="text-sm font-bold text-slate-800 dark:text-white truncate group-hover:text-primary transition-colors">
                            {playlist.name}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="material-symbols-outlined text-xs text-primary">{icon}</span>
                            <p className="text-xs text-slate-500 dark:text-[#b99db9] truncate">
                              {t('playlists.song_count', { count: playlistTracks.length })}
                            </p>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowOptionsFor(showOptionsFor === playlist.id ? null : playlist.id);
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 hover:text-slate-600 dark:text-gray-500 dark:hover:text-white transition-colors"
                      >
                        <span className="material-symbols-outlined">more_vert</span>
                      </button>

                      {/* Options dropdown */}
                      {showOptionsFor === playlist.id && (
                        <div className="absolute right-4 top-14 bg-white dark:bg-card-dark rounded-xl shadow-xl border border-gray-200 dark:border-white/10 py-1.5 z-50">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePlaylist(playlist.id);
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-display font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2"
                          >
                            <span className="material-symbols-outlined text-base">delete</span>
                            {t('playlists.delete_playlist')}
                          </button>
                        </div>
                      )}
                    </motion.div>
                  );
                })
              ) : (
                <div className="text-center py-16 text-gray-500">
                  <span className="material-symbols-outlined text-5xl mb-4 block opacity-50">queue_music</span>
                  <p className="font-medium">{t('playlists.empty_title')}</p>
                  <p className="text-sm mt-2 opacity-70">{t('playlists.empty_subtitle')}</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Create Playlist Dialog */}
      <PromptDialog
        isOpen={showCreateDialog}
        title={createWithFavorites ? t('playlists.create_from_favorites', { defaultValue: 'Criar Playlist das Favoritas' }) : t('playlists.new_playlist')}
        value={newPlaylistName}
        placeholder={t('playlists.placeholder_name')}
        confirmLabel={t('common.create')}
        confirmDisabled={!newPlaylistName.trim()}
        onChange={setNewPlaylistName}
        onConfirm={handleCreatePlaylist}
        onCancel={() => {
          setShowCreateDialog(false);
          setNewPlaylistName('');
          setCreateWithFavorites(false);
        }}
      />

      {/* Click outside to close options */}
      {showOptionsFor && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowOptionsFor(null)}
        />
      )}
    </div>
  );
};

export default PlaylistsPage;
