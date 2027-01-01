// src/mobile/components/AudioVisualizerDrawer.tsx
// Drawer for selecting audio visualization options

import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';

export type VisualizationMode = 'spectrogram' | 'progressBar' | 'both';

interface AudioVisualizerDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    selectedMode: VisualizationMode;
    onSelectMode: (mode: VisualizationMode) => void;
}

const AudioVisualizerDrawer: React.FC<AudioVisualizerDrawerProps> = ({
    isOpen,
    onClose,
    selectedMode,
    onSelectMode,
}) => {
    const { t } = useTranslation();

    const options: Array<{ mode: VisualizationMode; title: string; description: string; icon: string }> = [
        {
            mode: 'spectrogram',
            title: t('visualizer.spectrogram'),
            description: t('visualizer.spectrogram_desc'),
            icon: 'graphic_eq',
        },
        {
            mode: 'progressBar',
            title: t('visualizer.progress_bar'),
            description: t('visualizer.progress_bar_desc'),
            icon: 'horizontal_rule',
        },
        {
            mode: 'both',
            title: t('visualizer.both'),
            description: t('visualizer.both_desc'),
            icon: 'dashboard',
        },
    ];

    const handleClose = () => {
        onClose();
    };

    const handleSelect = (mode: VisualizationMode) => {
        onSelectMode(mode);
        handleClose();
    };

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        key="backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 z-9999 bg-black/60 backdrop-blur-sm"
                        onClick={handleClose}
                    />

                    {/* Drawer */}
                    <motion.div
                        key="drawer"
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                        className="fixed bottom-0 left-0 right-0 z-10000 bg-card-light dark:bg-card-dark rounded-t-3xl max-h-[85vh] overflow-hidden"
                    >
                        {/* Handle */}
                        <div className="flex justify-center pt-3 pb-2">
                            <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full" />
                        </div>

                        {/* Header */}
                        <div className="px-6 pb-4 border-b border-gray-200 dark:border-white/10">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                {t('visualizer.options_title')}
                            </h2>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                {t('visualizer.options_subtitle')}
                            </p>
                        </div>

                        {/* Content */}
                        <div className="overflow-y-auto max-h-[60vh] p-4">
                            <div className="space-y-2">
                                {options.map((option) => {
                                    const isSelected = selectedMode === option.mode;

                                    let activeStyle = '';
                                    let iconStyle = '';

                                    switch (option.mode) {
                                        case 'spectrogram':
                                            activeStyle = isSelected
                                                ? 'bg-primary/10 border-2 border-primary shadow-[0_0_15px_rgba(234,56,148,0.2)]'
                                                : '';
                                            iconStyle = isSelected
                                                ? 'bg-primary text-white shadow-[0_0_10px_rgba(234,56,148,0.3)]'
                                                : '';
                                            break;
                                        case 'progressBar':
                                            activeStyle = isSelected
                                                ? 'bg-secondary/10 border-2 border-secondary shadow-[0_0_15px_rgba(139,92,246,0.3)]'
                                                : '';
                                            iconStyle = isSelected
                                                ? 'bg-secondary text-white shadow-[0_0_10px_rgba(139,92,246,0.3)]'
                                                : '';
                                            break;
                                        case 'both':
                                            activeStyle = isSelected
                                                ? 'bg-cyan-500/10 border-2 border-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.3)]'
                                                : '';
                                            iconStyle = isSelected
                                                ? 'bg-cyan-500 text-white shadow-[0_0_10px_rgba(6,182,212,0.3)]'
                                                : '';
                                            break;
                                    }

                                    const textColors = isSelected
                                        ? (option.mode === 'spectrogram' ? 'text-primary' : option.mode === 'progressBar' ? 'text-secondary' : 'text-cyan-500')
                                        : 'text-gray-900 dark:text-white';

                                    const iconTextColors = isSelected
                                        ? (option.mode === 'spectrogram' ? 'text-primary' : option.mode === 'progressBar' ? 'text-secondary' : 'text-cyan-500')
                                        : '';

                                    return (
                                        <button
                                            key={option.mode}
                                            onClick={() => handleSelect(option.mode)}
                                            className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all ${isSelected
                                                ? activeStyle
                                                : 'bg-background-light dark:bg-background-dark border-2 border-transparent hover:bg-gray-100 dark:hover:bg-white/10'
                                                }`}
                                        >
                                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${isSelected
                                                ? iconStyle
                                                : 'bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-gray-400'
                                                }`}>
                                                <span className="material-symbols-outlined text-2xl">{option.icon}</span>
                                            </div>

                                            <div className="flex-1 text-left">
                                                <p className={`font-bold transition-colors ${textColors}`}>
                                                    {option.title}
                                                </p>
                                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                                    {option.description}
                                                </p>
                                            </div>

                                            {isSelected && (
                                                <span className={`material-symbols-outlined text-2xl ${iconTextColors}`}>
                                                    check_circle
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Cancel Button */}
                        <div className="p-4 border-t border-gray-200 dark:border-white/10">
                            <button
                                onClick={handleClose}
                                className="w-full py-3 rounded-xl border border-gray-300 dark:border-white/10 text-gray-700 dark:text-gray-200 font-medium bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors"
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

export default AudioVisualizerDrawer;
