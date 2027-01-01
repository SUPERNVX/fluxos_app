// src/mobile/pages/PlaylistDetailPage.tsx
// Page for viewing and managing a single playlist

import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { useLibraryContext } from '../context/LibraryContext';
import { useTranslation } from 'react-i18next';
import { convertToPlayerTrack } from '../utils/trackConverters';
import { formatTime } from '../../lib/formatTime';
import { getTotalDuration } from '../../lib/getTotalDuration';
import { ConfirmDialog, PromptDialog } from '../components/Dialogs';

const PlaylistDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { playTrack, currentTrack } = usePlayer();
  const {
    getPlaylistById,
    getPlaylistTracks,
    removeTrackFromPlaylist,
    renamePlaylist,
    deletePlaylist,
    isFavorite,
    toggleFavorite,
  } = useLibraryContext();

  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [newName, setNewName] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const playlist = id ? getPlaylistById(id) : undefined;
  const tracks = id ? getPlaylistTracks(id) : [];

  if (!playlist) {
    return (
      <div className="min-h-screen bg-background-light dark:bg-background-dark flex items-center justify-center">
        <div className="text-center">
          <span className="material-symbols-outlined text-6xl text-gray-400 mb-4 block">error</span>
          <p className="text-gray-500">{t('playlists.not_found')}</p>
          <button
            onClick={() => navigate('/playlists')}
            className="mt-4 px-4 py-2 bg-primary text-white rounded-xl"
          >
            {t('common.back')}
          </button>
        </div>
      </div>
    );
  }

  const handlePlayAll = () => {
    if (tracks.length > 0) {
      const playerTracks = tracks.map(convertToPlayerTrack);
      playTrack(playerTracks[0], playerTracks);
    }
  };

  const handlePlayTrack = (track: typeof tracks[0]) => {
    const playerTracks = tracks.map(convertToPlayerTrack);
    playTrack(convertToPlayerTrack(track), playerTracks);
  };

  const handleRemoveTrack = (trackId: string) => {
    if (id) {
      removeTrackFromPlaylist(id, trackId);
    }
  };

  const handleRename = () => {
    if (id && newName.trim()) {
      renamePlaylist(id, newName.trim());
      setShowRenameDialog(false);
      setNewName('');
    }
  };

  const handleDelete = () => {
    if (id) {
      deletePlaylist(id);
      navigate('/playlists');
    }
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark text-gray-800 dark:text-white">
      {/* Header */}
      <header className="relative bg-linear-to-b from-primary/20 to-transparent pb-6">
        <div className="px-6 pt-6">
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setNewName(playlist.name);
                  setShowRenameDialog(true);
                }}
                className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
              >
                <span className="material-symbols-outlined">edit</span>
              </button>
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-red-500"
              >
                <span className="material-symbols-outlined">delete</span>
              </button>
            </div>
          </div>

          {/* Playlist Info */}
          <div className="flex flex-col items-center text-center">
            <div className="w-40 h-40 bg-linear-to-br from-primary to-secondary rounded-2xl flex items-center justify-center mb-4 shadow-lg">
              <span className="material-symbols-outlined text-white text-6xl">queue_music</span>
            </div>
            <h1 className="text-2xl font-bold mb-1">{playlist.name}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('playlists.song_count', { count: tracks.length })} • {getTotalDuration(tracks, t)}
            </p>
          </div>

          {/* Play Button */}
          {tracks.length > 0 && (
            <button
              onClick={handlePlayAll}
              className="w-full mt-6 py-3 bg-primary text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-neon"
            >
              <span className="material-symbols-outlined">play_arrow</span>
              {t('playlists.play_all')}
            </button>
          )}
        </div>
      </header>

      {/* Track List */}
      <main className="px-6 pb-32">
        {tracks.length > 0 ? (
          <div className="space-y-3">
            {tracks.map((track, index) => (
              <div
                key={track.id}
                className={`flex items-center p-3 rounded-xl bg-surface-light dark:bg-surface-dark border transition-all ${currentTrack?.id === track.id
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-transparent hover:border-primary/30'
                  }`}
              >
                <span className="w-6 text-center text-sm text-gray-400 mr-3">{index + 1}</span>

                <div
                  onClick={() => handlePlayTrack(track)}
                  className="flex-1 flex items-center cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden mr-3 shrink-0">
                    {track.coverUrl ? (
                      <img src={track.coverUrl} alt={track.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                        <span className="material-symbols-outlined text-gray-400">music_note</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium truncate ${currentTrack?.id === track.id ? 'text-primary' : ''}`}>
                      {track.title}
                    </p>
                    <p className="text-sm text-gray-500 truncate">{track.artist}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {track.duration > 0 && (
                    <span className="text-xs text-gray-400">{formatTime(track.duration)}</span>
                  )}
                  <button
                    onClick={() => toggleFavorite(track.id)}
                    className={`p-1 ${isFavorite(track.id) ? 'text-red-500' : 'text-gray-400'}`}
                  >
                    <span className="material-symbols-outlined text-lg">
                      {isFavorite(track.id) ? 'favorite' : 'favorite_border'}
                    </span>
                  </button>
                  <button
                    onClick={() => handleRemoveTrack(track.id)}
                    className="p-1 text-gray-400 hover:text-red-500"
                  >
                    <span className="material-symbols-outlined text-lg">remove_circle_outline</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <span className="material-symbols-outlined text-5xl text-gray-400 mb-4 block">queue_music</span>
            <p className="text-gray-500">{t('playlists.empty_playlist')}</p>
            <p className="text-sm text-gray-400 mt-2">{t('playlists.add_songs_hint')}</p>
          </div>
        )}
      </main>

      {/* Rename Dialog */}
      <PromptDialog
        isOpen={showRenameDialog}
        title={t('playlists.rename_playlist')}
        value={newName}
        placeholder={t('playlists.playlist_name')}
        confirmLabel={t('common.save')}
        onChange={setNewName}
        onConfirm={handleRename}
        onCancel={() => setShowRenameDialog(false)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title={t('playlists.delete_playlist_confirm_title')}
        message={t('playlists.delete_confirm_message', { name: playlist.name })}
        destructive
        confirmLabel={t('playlists.delete')}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};

export default PlaylistDetailPage;
