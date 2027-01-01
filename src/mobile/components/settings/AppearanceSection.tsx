import React from 'react';
import { useTranslation } from 'react-i18next';
import type { CoverShape } from '../../context/SettingsContext';

interface AppearanceSectionProps {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  neonMode: boolean;
  setNeonMode: (value: boolean) => void;
  coverShape: CoverShape;
  setCoverShape: (shape: CoverShape) => void;
  playerStyle: 'classic' | 'island';
  setPlayerStyle: (style: 'classic' | 'island') => void;
  visualizationMode: string;
  onOpenVisualizer: () => void;
}

const COVER_SHAPES = [
  { id: 'circle', icon: 'circle' },
  { id: 'diamond', icon: 'diamond' },
  { id: 'square-round', icon: 'crop_square' },
] as const;

const AppearanceSection: React.FC<AppearanceSectionProps> = ({
  isDarkMode,
  toggleDarkMode,
  neonMode,
  setNeonMode,
  coverShape,
  setCoverShape,
  playerStyle,
  setPlayerStyle,
  visualizationMode,
  onOpenVisualizer,
}) => {
  const { t } = useTranslation();

  return (
    <section className="mt-6">
      <h3 className="px-6 pb-3 pt-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{t('settings.appearance')}</h3>
      <div className="flex flex-col gap-2 px-4">
        {/* Color Mode */}
        <div onClick={toggleDarkMode} className="flex items-center gap-4 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
          <div className="flex items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 shrink-0 size-10">
            <span className="material-symbols-outlined">palette</span>
          </div>
          <p className="text-base font-medium leading-normal flex-1 text-slate-900 dark:text-white">{t('settings.color_mode')}</p>
          <div className="flex items-center gap-2">
            <div className="size-3 rounded-full bg-linear-to-tr from-purple-500 to-primary" />
            <p className="text-sm font-normal text-slate-500 dark:text-slate-400">
              {isDarkMode ? t('settings.neon_night') : t('settings.light_vapor')}
            </p>
            <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-lg">chevron_right</span>
          </div>
        </div>

        {/* Neon Mode Toggle */}
        <div onClick={() => setNeonMode(!neonMode)} className="flex items-center gap-4 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
          <div className="flex items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400 shrink-0 size-10">
            <span className="material-symbols-outlined">blur_on</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-medium leading-normal text-slate-900 dark:text-white">{t('settings.neon_mode', 'Efeito Neon')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('settings.neon_mode_desc', 'Background animado no player')}</p>
          </div>
          <div className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${neonMode ? 'bg-cyan-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
            <span className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${neonMode ? 'translate-x-5' : 'translate-x-0'}`} />
          </div>
        </div>

        {/* Cover Shape Selector */}
        <div className="flex flex-col gap-2 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5">
          <div className="flex items-center gap-4 mb-2">
            <div className="flex items-center justify-center rounded-lg bg-orange-500/20 text-orange-400 shrink-0 size-10">
              <span className="material-symbols-outlined">shapes</span>
            </div>
            <div className="flex-1">
              <p className="text-base font-medium leading-normal text-slate-900 dark:text-white">{t('settings.cover_shape', 'Formato da Capa')}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {COVER_SHAPES.map((shape) => (
              <button
                key={shape.id}
                onClick={() => setCoverShape(shape.id as CoverShape)}
                className={`flex flex-col items-center justify-center p-2 rounded-lg border transition-all ${coverShape === shape.id
                  ? 'bg-orange-500/10 border-orange-500 text-orange-500'
                  : 'bg-black/5 dark:bg-white/5 border-transparent text-slate-500 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <span className="material-symbols-outlined text-2xl">{shape.icon}</span>
                <span className="text-[10px] uppercase font-bold mt-1">{shape.id.replace('-', ' ')}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Player Style Toggle */}
        <div onClick={() => setPlayerStyle(playerStyle === 'classic' ? 'island' : 'classic')} className="flex items-center gap-4 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
          <div className="flex items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-500 shrink-0 size-10">
            <span className="material-symbols-outlined">smart_button</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-medium leading-normal text-slate-900 dark:text-white">{t('settings.player_style')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
              {playerStyle === 'classic' ? t('settings.classic') : t('settings.island')}
            </p>
          </div>
          <div className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-all duration-300 focus:outline-none bg-slate-200 dark:bg-slate-700 active:scale-95"
            style={{
              boxShadow: playerStyle === 'island' ? '0 0 15px rgba(238, 43, 238, 0.4)' : 'none',
              borderColor: playerStyle === 'island' ? 'rgba(238, 43, 238, 0.5)' : 'transparent',
            }}>
            <span
              className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-300 ease-in-out ${playerStyle === 'island' ? 'translate-x-5' : 'translate-x-0'}`}
              style={{
                backgroundColor: playerStyle === 'island' ? '#EA3894' : '#fff',
              }}
            />
          </div>
        </div>

        {/* Audio Visualizer Options */}
        <div onClick={onOpenVisualizer} className="flex items-center gap-4 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
          <div className="flex items-center justify-center rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0 size-10">
            <span className="material-symbols-outlined">bar_chart</span>
          </div>
          <div className="flex-1">
            <p className="text-base font-medium leading-normal text-slate-900 dark:text-white">{t('settings.visualizer_options')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
              {visualizationMode === 'spectrogram' ? t('settings.spectrogram') :
                visualizationMode === 'progressBar' ? t('settings.progress_bar') : t('settings.both')}
            </p>
          </div>
          <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-lg">chevron_right</span>
        </div>
      </div>
    </section>
  );
};

export default AppearanceSection;
