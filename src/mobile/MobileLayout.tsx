import React from 'react';
import { Outlet } from 'react-router-dom';
import BottomNavigation from './components/BottomNavigation';
import AudioSilenceKeeper from './components/AudioSilenceKeeper';
import { usePlayer } from './context/PlayerContext';

const MobileLayout: React.FC = () => {
    const { isPlaying } = usePlayer();

    return (
        <div className="bg-background-light dark:bg-background-dark text-text-main-light dark:text-text-main-dark transition-colors duration-300 antialiased font-body min-h-screen relative overflow-hidden">
            {/* Global Background Blobs */}
            <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-300/30 dark:bg-purple-900/20 rounded-full blur-[100px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-pink-300/30 dark:bg-pink-900/20 rounded-full blur-[100px]"></div>
            </div>

            {/* Content Area */}
            <div className="max-w-md mx-auto h-full min-h-screen pb-28 relative">
                <Outlet />
            </div>

            {/* Keeps audio alive in background on mobile */}
            <AudioSilenceKeeper isPlaying={isPlaying} />

            <BottomNavigation />
        </div>
    );
};

export default MobileLayout;
