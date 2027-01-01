import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { StorageService } from '../services/StorageService';

// Define types for settings
export type VisualizationMode = 'spectrogram' | 'progressBar' | 'both';
export type PlayerStyle = 'classic' | 'island';
export type CoverShape = 'circle' | 'diamond' | 'square-round';

const VALID_COVER_SHAPES: readonly CoverShape[] = ['circle', 'diamond', 'square-round'];

const SETTINGS_KEYS = {
  DARK_MODE: 'darkMode',
  VISUALIZATION_MODE: 'visualizationMode',
  PLAYER_STYLE: 'playerStyle',
  USERNAME: 'username',
  NEON_MODE: 'neonMode',
  COVER_SHAPE: 'coverShape',
} as const;


export interface SettingsContextType {
    isDarkMode: boolean;
    toggleDarkMode: () => void;
    visualizationMode: VisualizationMode;
    setVisualizationMode: (mode: VisualizationMode) => void;
    playerStyle: PlayerStyle;
    setPlayerStyle: (style: PlayerStyle) => void;
    username: string;
    setUsername: (name: string) => void;
    neonMode: boolean;
    setNeonMode: (enabled: boolean) => void;
    coverShape: CoverShape;
    setCoverShape: (shape: CoverShape) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // Dark mode state
    const [isDarkMode, setIsDarkMode] = useState(() => {
        return StorageService.get<boolean>(SETTINGS_KEYS.DARK_MODE, false);
    });

    // Visualization mode state
    const [visualizationMode, setVisualizationMode] = useState<VisualizationMode>(() => {
        return StorageService.get<VisualizationMode>(SETTINGS_KEYS.VISUALIZATION_MODE, 'both');
    });

    // Player style state
    const [playerStyle, setPlayerStyle] = useState<PlayerStyle>(() => {
        return StorageService.get<PlayerStyle>(SETTINGS_KEYS.PLAYER_STYLE, 'island');
    });

    // Username state
    const [username, setUsername] = useState(() => {
        return StorageService.get<string>(SETTINGS_KEYS.USERNAME, '');
    });

    // Neon Mode state (new)
    const [neonMode, setNeonMode] = useState(() => {
        return StorageService.get<boolean>(SETTINGS_KEYS.NEON_MODE, true);
    });

    const [coverShape, setCoverShape] = useState<CoverShape>(() => {
        const stored = StorageService.get<CoverShape>(SETTINGS_KEYS.COVER_SHAPE, 'circle');
        // Migration: shapes removed from the app (hexagon/stars) fall back to circle
        return VALID_COVER_SHAPES.includes(stored) ? stored : 'circle';
    });

    // Effects to persist settings
    useEffect(() => {
        StorageService.set(SETTINGS_KEYS.DARK_MODE, isDarkMode);
        if (isDarkMode) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [isDarkMode]);

    useEffect(() => {
        StorageService.set(SETTINGS_KEYS.VISUALIZATION_MODE, visualizationMode);
    }, [visualizationMode]);

    useEffect(() => {
        StorageService.set(SETTINGS_KEYS.PLAYER_STYLE, playerStyle);
    }, [playerStyle]);

    useEffect(() => {
        StorageService.set(SETTINGS_KEYS.USERNAME, username);
    }, [username]);

    useEffect(() => {
        StorageService.set(SETTINGS_KEYS.NEON_MODE, neonMode);
    }, [neonMode]);

    useEffect(() => {
        StorageService.set(SETTINGS_KEYS.COVER_SHAPE, coverShape);
    }, [coverShape]);

    const toggleDarkMode = useCallback(() => {
        setIsDarkMode(prev => !prev);
    }, []);

    const contextValue: SettingsContextType = useMemo(() => ({
        isDarkMode,
        toggleDarkMode,
        visualizationMode,
        setVisualizationMode,
        playerStyle,
        setPlayerStyle,
        username,
        setUsername,
        neonMode,
        setNeonMode,
        coverShape,
        setCoverShape,
    }), [
        isDarkMode, toggleDarkMode, visualizationMode, setVisualizationMode,
        playerStyle, setPlayerStyle, username, setUsername,
        neonMode, setNeonMode, coverShape, setCoverShape,
    ]);

    return (
        <SettingsContext.Provider value={contextValue}>
            {children}
        </SettingsContext.Provider>
    );
};

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (context === undefined) {
        throw new Error('useSettings must be used within a SettingsProvider');
    }
    return context;
};
