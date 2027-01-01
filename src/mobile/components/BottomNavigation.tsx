import React, { Suspense } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSettings } from '../context/SettingsContext';

const DynamicMusicIsland = React.lazy(() => import('./DynamicMusicIsland'));

const BottomNavigation: React.FC = () => {
    const { playerStyle } = useSettings();
    const location = useLocation();
    // On the player route the FAB docks into the bar (spring with a lively
    // settle); everywhere else it floats above it.
    const isPlayerRoute = location.pathname === '/player';

    const getLinkClass = ({ isActive }: { isActive: boolean }) => {
        return `flex flex-col items-center justify-center transition-colors ${isActive ? 'text-primary' : 'text-text-sub-light dark:text-text-sub-dark hover:text-primary'
            }`;
    };

    return (
        <nav className="fixed bottom-0 left-0 w-full z-50 pointer-events-none">
            <div className="relative w-full max-w-md mx-auto pointer-events-auto">
                {/* Dynamic Music Island (loaded only if selected) */}
                {playerStyle === 'island' && (
                    <Suspense fallback={null}>
                        <DynamicMusicIsland />
                    </Suspense>
                )}

                <div className="bg-white dark:bg-card-dark h-20 rounded-t-[2.5rem] shadow-[0_-5px_20px_rgba(0,0,0,0.05)] dark:shadow-[0_-5px_20px_rgba(0,0,0,0.3)] flex items-center justify-between px-8 relative">
                    <div className="flex items-center gap-8">
                        <NavLink to="/library" className={getLinkClass}>
                            <span className="material-icons-round text-2xl">home</span>
                        </NavLink>
                        <NavLink to="/search" className={({ isActive }) => `flex flex-col items-center justify-center transition-colors relative ${isActive ? 'text-primary' : 'text-text-sub-light dark:text-text-sub-dark hover:text-primary'}`}>
                            <span className="material-icons-round text-2xl">search</span>
                            {/* Active Indicator Dot */}
                            <span className="absolute -bottom-2 w-1 h-1 bg-primary rounded-full opacity-0 aria-[current=page]:opacity-100 transition-opacity" />
                        </NavLink>
                    </div>

                    {/* Spacer for FAB or Minimized Island */}
                    <div className="w-16"></div>

                    <div className="flex items-center gap-8">
                        <NavLink to="/effects" className={getLinkClass}>
                            <span className="material-icons-round text-2xl">bar_chart</span>
                        </NavLink>
                        <NavLink to="/settings" className={getLinkClass}>
                            <span className="material-icons-round text-2xl">person</span>
                        </NavLink>
                    </div>
                </div>

                {/* Floating Action Button (Player) - Only in Classic Mode.
                    Docks into the bar on /player, floats above it elsewhere. */}
                {playerStyle === 'classic' && (
                    <motion.div
                        initial={false}
                        animate={{ x: '-50%', y: isPlayerRoute ? 32 : 0 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                        className="absolute -top-6 left-1/2 w-16 h-16 z-20"
                    >
                        <NavLink
                            to="/player"
                            className="flex w-full h-full items-center justify-center rounded-full bg-vapor-gradient shadow-neon-strong text-white hover:scale-105 active:scale-95 transition-transform duration-200"
                        >
                            <span className="material-icons-round text-4xl ml-1">play_arrow</span>
                        </NavLink>
                    </motion.div>
                )}
            </div>
        </nav>
    );
};

export default BottomNavigation;
