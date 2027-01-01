// src/mobile/components/TrackItem.tsx
// Reusable track list item component

import React from 'react';
import type { Track } from '../types';
import AnimatedAudioIcon from './AnimatedAudioIcon';
import { formatTime } from '../../lib/formatTime';

interface TrackItemProps {
  track: Track;
  isPlaying?: boolean;
  isFavorite?: boolean;
  showDuration?: boolean;
  showArtist?: boolean;
  showOptions?: boolean;
  onPlay?: () => void;
  onFavoriteToggle?: () => void;
  onOptionsClick?: () => void;
}

/**
 * TrackItem - Reusable track list item component
 */
const TrackItem: React.FC<TrackItemProps> = ({
  track,
  isPlaying = false,
  isFavorite = false,
  showDuration = true,
  showArtist = true,
  showOptions = true,
  onPlay,
  onFavoriteToggle,
  onOptionsClick,
}) => {
  return (
    <div
      onClick={onPlay}
      className={`group flex items-center p-3 rounded-2xl bg-surface-light dark:bg-surface-dark border transition-all duration-300 shadow-sm hover:shadow-md cursor-pointer ${isPlaying
          ? 'border-primary/50 bg-primary/5 dark:bg-primary/10 animate-borderGlow'
          : 'border-gray-100 dark:border-white/5 hover:border-primary/30 dark:hover:border-primary/30'
        }`}
    >
      {/* Cover */}
      <div className="relative w-14 h-14 shrink-0 mr-3">
        {track.coverUrl ? (
          <img
            src={track.coverUrl}
            alt={track.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover rounded-xl"
          />
        ) : (
          <div className="w-full h-full bg-gray-200 dark:bg-white/5 rounded-xl flex items-center justify-center">
            <span className="material-icons-round text-primary/50 text-2xl">audio_file</span>
          </div>
        )}
        {/* Play overlay */}
        <div className={`absolute inset-0 bg-black/40 rounded-xl flex items-center justify-center transition-opacity ${isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}>
          {isPlaying ? (
            <AnimatedAudioIcon className="text-white" />
          ) : (
            <span className="material-icons-round text-white text-lg">play_arrow</span>
          )}
        </div>
      </div>

      {/* Track Info */}
      <div className="flex-1 min-w-0">
        <h3 className={`text-sm font-bold truncate ${isPlaying ? 'text-primary' : 'text-gray-900 dark:text-white'
          }`}>
          {track.title}
        </h3>
        {showArtist && (
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
            {track.artist}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-0.5 ml-1.5">
        {/* Duration */}
        {showDuration && track.duration > 0 && (
          <span className="text-xs text-gray-400 font-mono mr-1">
            {formatTime(track.duration, '--:--')}
          </span>
        )}

        {/* Favorite Button */}
        {onFavoriteToggle && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onFavoriteToggle();
            }}
            className={`p-1.5 rounded-full transition-colors ${isFavorite
                ? 'text-red-500 hover:bg-red-500/10'
                : 'text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-white/5'
              }`}
          >
            <span className="material-icons-round text-base">
              {isFavorite ? 'favorite' : 'favorite_border'}
            </span>
          </button>
        )}

        {/* Options Button */}
        {showOptions && onOptionsClick && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOptionsClick();
            }}
            className="p-2 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
          >
            <span className="material-icons-round text-lg">more_vert</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default React.memo(TrackItem);
