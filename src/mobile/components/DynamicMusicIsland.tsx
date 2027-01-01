// src/mobile/components/DynamicMusicIsland.tsx
// A Dynamic Island style music player component

import React from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { useVisibility } from '../hooks/useVisibility';

const DynamicMusicIsland: React.FC = () => {
    const navigate = useNavigate();
    const { currentTrack, isPlaying, togglePlay, nextTrack, prevTrack } = usePlayer();
    const isInBackground = useVisibility();
    const [isMinimized, setIsMinimized] = React.useState(false);

    const variants = {
        expanded: {
            width: "92vw",
            y: 0,
            bottom: "96px",
            height: "64px",
            borderRadius: "40px",
            opacity: 1,
        },
        minimized: {
            width: "140px",
            y: 72,
            bottom: "96px",
            height: "48px",
            borderRadius: "24px",
            opacity: 1,
        }
    };

    const handleDragEnd = (_: unknown, info: PanInfo) => {
        if (info.offset.y > 20) {
            setIsMinimized(true);
        } else if (info.offset.y < -20) {
            setIsMinimized(false);
        }
    };

    if (!currentTrack) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial="expanded"
                animate={isMinimized ? "minimized" : "expanded"}
                variants={variants}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 80 }}
                onDragEnd={handleDragEnd}
                onClick={() => isMinimized ? setIsMinimized(false) : navigate('/player')}
                className="fixed inset-x-0 mx-auto z-60 cursor-pointer shadow-2xl overflow-hidden rounded-full"
            >
                <div className="bg-black/95 dark:bg-black/90 text-white w-full h-full p-1.5 flex items-center justify-between border border-white/10 backdrop-blur-xl overflow-hidden rounded-full">

                    {/* Left side: Cover art */}
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className={`relative shrink-0 bg-gray-800 shadow-lg border border-white/5 overflow-hidden transition-all duration-500 ${isMinimized ? 'w-9 h-9 rounded-full' : 'w-11 h-11 rounded-full'}`}>
                            {currentTrack.coverUrl ? (
                                <img
                                    src={currentTrack.coverUrl}
                                    alt={currentTrack.title}
                                    className={`w-full h-full object-cover ${isPlaying && !isInBackground ? 'animate-[spin_8s_linear_infinite]' : ''}`}
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-primary/20">
                                    <span className="material-icons-round text-primary text-lg">music_note</span>
                                </div>
                            )}
                        </div>

                        {/* Song Info */}
                        <div className="flex flex-col min-w-0 flex-1 ml-1">
                            <h4 className={`font-bold truncate text-white leading-tight transition-all ${isMinimized ? 'text-[11px]' : 'text-sm'}`}>
                                {currentTrack.title}
                            </h4>
                            {!isMinimized && (
                                <p className="text-[11px] text-gray-400 truncate leading-tight">
                                    {currentTrack.artist}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Right side: Controls (Hidden when minimized) */}
                    {!isMinimized && (
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex items-center gap-1 shrink-0"
                        >
                            <button
                                onClick={(e) => { e.stopPropagation(); prevTrack(); }}
                                className="p-2 text-gray-300 hover:text-white active:scale-90 transition-all"
                            >
                                <span className="material-icons-round text-2xl">skip_previous</span>
                            </button>

                            <button
                                onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white active:scale-90 transition-all hover:bg-white/20"
                            >
                                <span className="material-icons-round text-2xl">
                                    {isPlaying ? 'pause' : 'play_arrow'}
                                </span>
                            </button>

                            <button
                                onClick={(e) => { e.stopPropagation(); nextTrack(); }}
                                className="p-2 text-gray-300 hover:text-white active:scale-90 transition-all"
                            >
                                <span className="material-icons-round text-2xl">skip_next</span>
                            </button>
                        </motion.div>
                    )}

                    {/* Minimal indicator when minimized (visual cue) */}
                    {isMinimized && isPlaying && (
                        <div className="mr-2 flex items-center">
                            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        </div>
                    )}
                </div>
            </motion.div>
        </AnimatePresence>
    );
};

export default DynamicMusicIsland;
