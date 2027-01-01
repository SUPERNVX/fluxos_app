// src/mobile/components/PlaylistSheet.tsx
// Animated bottom sheet for adding tracks to playlists or creating new playlists

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useLibraryContext } from '../context/LibraryContext';
import { useTranslation } from 'react-i18next';
import type { Track as LibraryTrack } from '../types';

interface PlaylistSheetProps {
  isOpen: boolean;
  onClose: () => void;
  trackId: string;
  trackTitle?: string;
  track?: LibraryTrack | null;
  onPlayNext?: (track: LibraryTrack) => void;
  onAddToQueue?: (track: LibraryTrack) => void;
}

const PlaylistSheet: React.FC<PlaylistSheetProps> = ({
  isOpen,
  onClose,
  trackId,
  trackTitle,
  track,
  onPlayNext,
  onAddToQueue,
}) => {
  const { t } = useTranslation();
  const {
    playlists,
    createPlaylist,
    addTrackToPlaylist,
    getPlaylistTracks,
    isFavorite,
    toggleFavorite,
  } = useLibraryContext();
  const [showCreateNew, setShowCreateNew] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setShowCreateNew(false);
      setNewPlaylistName('');
    }
  }, [isOpen]);

  const handleAddToPlaylist = (playlistId: string) => {
    addTrackToPlaylist(playlistId, trackId);
    onClose();
  };

  const handleCreateAndAdd = () => {
    if (newPlaylistName.trim()) {
      createPlaylist(newPlaylistName.trim(), trackId ? [trackId] : []);
      setNewPlaylistName('');
      setShowCreateNew(false);
      onClose();
    }
  };

  const isFav = trackId ? isFavorite(trackId) : false;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="playlist-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-9999 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            key="playlist-sheet-drawer"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="fixed bottom-0 left-0 right-0 z-10000 bg-white dark:bg-card-dark rounded-t-3xl max-h-[82vh] max-w-md mx-auto overflow-hidden border-t border-gray-200 dark:border-white/10 shadow-2xl"
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full" />
            </div>

            {/* Header */}
            <div className="px-6 pb-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-display font-bold text-gray-900 dark:text-white">
                  {t('playlists.add_to_playlist')}
                </h2>
                {trackTitle && (
                  <p className="text-xs font-display text-primary truncate mt-0.5">
                    {trackTitle}
                  </p>
                )}
              </div>
              {trackId && (
                <button
                  onClick={() => toggleFavorite(trackId)}
                  className={`p-2.5 rounded-xl border transition-all active:scale-95 ${
                    isFav
                      ? 'bg-red-500/10 border-red-500/40 text-red-500'
                      : 'bg-gray-100 dark:bg-white/5 border-transparent text-gray-400 hover:text-red-500'
                  }`}
                >
                  <span className="material-icons-round text-xl">
                    {isFav ? 'favorite' : 'favorite_border'}
                  </span>
                </button>
              )}
            </div>

            {/* Quick Queue Actions (when provided) */}
            {track && (onPlayNext || onAddToQueue) && (
              <div className="px-4 pt-3 pb-1 grid grid-cols-2 gap-2.5">
                {onPlayNext && (
                  <button
                    onClick={() => {
                      onPlayNext(track);
                      onClose();
                    }}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary font-display font-bold text-xs transition-all active:scale-95"
                  >
                    <span className="material-symbols-outlined text-lg">queue_play_next</span>
                    <span>{t('queue.play_next', { defaultValue: 'Tocar a seguir' })}</span>
                  </button>
                )}
                {onAddToQueue && (
                  <button
                    onClick={() => {
                      onAddToQueue(track);
                      onClose();
                    }}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-secondary/10 hover:bg-secondary/20 text-secondary font-display font-bold text-xs transition-all active:scale-95"
                  >
                    <span className="material-symbols-outlined text-lg">add_to_queue</span>
                    <span>{t('queue.add_to_queue', { defaultValue: 'Adicionar à fila' })}</span>
                  </button>
                )}
              </div>
            )}

            {/* Content */}
            <div className="overflow-y-auto max-h-[50vh] p-4 space-y-2 no-scrollbar">
              {/* Create New Playlist */}
              <AnimatePresence mode="wait">
                {showCreateNew ? (
                  <motion.div
                    key="create-form"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-4 bg-gray-50 dark:bg-white/5 rounded-2xl border border-primary/30 space-y-3 overflow-hidden"
                  >
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      placeholder={t('playlists.new_playlist_name_placeholder', { defaultValue: 'Nome da nova playlist...' })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-sm font-display placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && handleCreateAndAdd()}
                    />
                    <div className="flex gap-2.5">
                      <button
                        onClick={() => {
                          setShowCreateNew(false);
                          setNewPlaylistName('');
                        }}
                        className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 text-xs font-display font-bold uppercase tracking-wider hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        onClick={handleCreateAndAdd}
                        disabled={!newPlaylistName.trim()}
                        className="flex-1 py-2.5 rounded-xl bg-linear-to-r from-primary to-secondary text-white text-xs font-display font-bold uppercase tracking-wider shadow-neon disabled:opacity-40 transition-all active:scale-95"
                      >
                        {t('playlists.create_and_add')}
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.button
                    key="create-btn"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setShowCreateNew(true)}
                    className="w-full flex items-center gap-3.5 p-3 rounded-2xl bg-linear-to-r from-primary/10 to-secondary/10 border border-primary/20 hover:border-primary/50 transition-all"
                  >
                    <div className="w-12 h-12 rounded-xl bg-linear-to-br from-primary to-secondary text-white flex items-center justify-center shadow-neon">
                      <span className="material-symbols-outlined text-2xl">add</span>
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-display font-bold text-sm text-gray-900 dark:text-white">
                        {t('playlists.create_new_playlist', { defaultValue: 'Criar Nova Playlist' })}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t('playlists.create_and_add')}
                      </p>
                    </div>
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Existing Playlists */}
              {playlists.length > 0 && (
                <div className="space-y-2 pt-1">
                  {playlists.map((playlist) => {
                    const playlistTracks = getPlaylistTracks(playlist.id);
                    const isInPlaylist = playlistTracks.some(tItem => tItem.id === trackId);
                    const trackCount = playlistTracks.length;
                    const cover = playlistTracks[0]?.coverUrl;

                    return (
                      <motion.button
                        key={playlist.id}
                        whileTap={{ scale: isInPlaylist ? 1 : 0.98 }}
                        onClick={() => !isInPlaylist && handleAddToPlaylist(playlist.id)}
                        disabled={isInPlaylist}
                        className={`w-full flex items-center gap-3.5 p-3 rounded-2xl border transition-all ${
                          isInPlaylist
                            ? 'bg-primary/5 border-primary/30 opacity-75 cursor-default'
                            : 'bg-background-light dark:bg-background-dark border-transparent hover:border-primary/30 hover:bg-gray-100 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-linear-to-br from-primary/20 to-secondary/20 flex items-center justify-center shrink-0">
                          {cover ? (
                            <img src={cover} alt={playlist.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="material-symbols-outlined text-primary text-2xl">queue_music</span>
                          )}
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <p className="font-display font-bold text-sm text-gray-900 dark:text-white truncate">
                            {playlist.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {t('playlists.song_count', { count: trackCount, defaultValue: `${trackCount} músicas` })}
                          </p>
                        </div>
                        {isInPlaylist ? (
                          <span className="material-symbols-outlined text-primary text-xl">check_circle</span>
                        ) : (
                          <span className="material-symbols-outlined text-gray-400 text-xl">add_circle</span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {playlists.length === 0 && !showCreateNew && (
                <div className="text-center py-6 text-gray-500 dark:text-gray-400">
                  <span className="material-symbols-outlined text-4xl opacity-40 mb-1 block">queue_music</span>
                  <p className="text-xs font-display">
                    {t('playlists.no_playlists_yet', { defaultValue: 'Nenhuma playlist criada ainda' })}
                  </p>
                </div>
              )}
            </div>

            {/* Cancel Button */}
            <div className="p-4 border-t border-gray-200 dark:border-white/10">
              <button
                onClick={onClose}
                className="w-full py-3 rounded-xl border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200 font-display font-semibold text-sm bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
              >
                {t('common.close')}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default PlaylistSheet;
