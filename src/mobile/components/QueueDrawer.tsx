// src/mobile/components/QueueDrawer.tsx
// Animated bottom drawer for viewing, reordering, and managing the "Up Next" playback queue

import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { usePlayer } from '../context/PlayerContext';
import AnimatedAudioIcon from './AnimatedAudioIcon';
import { formatTime } from '../../lib/formatTime';

interface QueueDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const QueueDrawer: React.FC<QueueDrawerProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const {
    currentTrack,
    isPlaying,
    queue,
    playTrack,
    removeFromQueue,
    moveInQueue,
    clearQueue,
  } = usePlayer();

  const currentIdx = useMemo(
    () => (currentTrack ? queue.findIndex((item) => item.id === currentTrack.id) : -1),
    [queue, currentTrack]
  );

  const upcomingTracks = useMemo(() => {
    if (currentIdx === -1) return queue.map((track, index) => ({ track, index }));
    return queue.slice(currentIdx + 1).map((track, offset) => ({
      track,
      index: currentIdx + 1 + offset,
    }));
  }, [queue, currentIdx]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="queue-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-9999 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            key="queue-drawer"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="fixed bottom-0 left-0 right-0 z-10000 bg-white dark:bg-card-dark rounded-t-3xl max-h-[82vh] max-w-md mx-auto flex flex-col overflow-hidden border-t border-gray-200 dark:border-white/10 shadow-2xl"
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2 shrink-0">
              <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full" />
            </div>

            {/* Header */}
            <div className="px-6 pb-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-display font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">queue_music</span>
                  {t('queue.title', { defaultValue: 'Fila de Reprodução' })}
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-display">
                  {t('queue.tracks_count', {
                    count: upcomingTracks.length,
                    defaultValue: `${upcomingTracks.length} a seguir`,
                  })}
                </p>
              </div>
              {upcomingTracks.length > 0 && (
                <button
                  onClick={clearQueue}
                  className="px-3 py-1.5 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-500 text-xs font-display font-bold uppercase tracking-wider transition-all active:scale-95"
                >
                  {t('queue.clear', { defaultValue: 'Limpar fila' })}
                </button>
              )}
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1 p-4 space-y-4 no-scrollbar">
              {/* Now Playing */}
              {currentTrack && (
                <div>
                  <p className="text-[11px] font-display font-bold uppercase tracking-widest text-primary mb-2 px-1">
                    {t('queue.now_playing', { defaultValue: 'Tocando Agora' })}
                  </p>
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-linear-to-r from-primary/15 to-secondary/15 border border-primary/40 shadow-neon">
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-gray-900">
                      {currentTrack.coverUrl ? (
                        <img
                          src={currentTrack.coverUrl}
                          alt={currentTrack.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-linear-to-br from-primary to-secondary flex items-center justify-center">
                          <span className="material-icons-round text-white">music_note</span>
                        </div>
                      )}
                      {isPlaying && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <AnimatedAudioIcon className="text-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-display font-bold text-gray-900 dark:text-white truncate">
                        {currentTrack.title}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {currentTrack.artist}
                      </p>
                    </div>
                    {currentTrack.duration > 0 && (
                      <span className="text-xs font-mono text-primary font-bold">
                        {formatTime(currentTrack.duration)}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Up Next List */}
              <div>
                <p className="text-[11px] font-display font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2 px-1">
                  {t('queue.up_next', { defaultValue: 'A Seguir' })}
                </p>

                {upcomingTracks.length > 0 ? (
                  <div className="space-y-2">
                    <AnimatePresence initial={false}>
                      {upcomingTracks.map(({ track, index }, pos) => (
                        <motion.div
                          key={`${track.id}_${index}`}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="flex items-center gap-3 p-2.5 rounded-2xl bg-background-light dark:bg-background-dark border border-gray-100 dark:border-white/5 hover:border-primary/30 transition-all"
                        >
                          <div
                            onClick={() => playTrack(track)}
                            className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
                          >
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-gray-200 dark:bg-white/5 shrink-0 flex items-center justify-center">
                              {track.coverUrl ? (
                                <img
                                  src={track.coverUrl}
                                  alt={track.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="material-icons-round text-primary/40 text-xl">
                                  audio_file
                                </span>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-display font-bold text-gray-900 dark:text-white truncate">
                                {track.title}
                              </p>
                              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                                {track.artist}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {pos > 0 && (
                              <button
                                onClick={() => moveInQueue(index, index - 1)}
                                className="p-1.5 rounded-full text-gray-400 hover:text-primary hover:bg-gray-200/50 dark:hover:bg-white/5 transition-colors"
                              >
                                <span className="material-symbols-outlined text-base">
                                  keyboard_arrow_up
                                </span>
                              </button>
                            )}
                            {pos < upcomingTracks.length - 1 && (
                              <button
                                onClick={() => moveInQueue(index, index + 1)}
                                className="p-1.5 rounded-full text-gray-400 hover:text-primary hover:bg-gray-200/50 dark:hover:bg-white/5 transition-colors"
                              >
                                <span className="material-symbols-outlined text-base">
                                  keyboard_arrow_down
                                </span>
                              </button>
                            )}
                            <button
                              onClick={() => removeFromQueue(track.id)}
                              className="p-1.5 rounded-full text-gray-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                            >
                              <span className="material-symbols-outlined text-base">close</span>
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="text-center py-10 text-gray-500 dark:text-gray-400">
                    <span className="material-symbols-outlined text-4xl opacity-40 mb-2 block">
                      playlist_play
                    </span>
                    <p className="text-xs font-display">
                      {t('queue.empty', { defaultValue: 'Nenhuma música na fila a seguir' })}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-200 dark:border-white/10 shrink-0">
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

export default QueueDrawer;
