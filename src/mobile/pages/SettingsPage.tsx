import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import AudioVisualizerDrawer from '../components/AudioVisualizerDrawer';
import ProfileEditorDrawer from '../components/ProfileEditorDrawer';
import { ProfileSection, AppearanceSection, GeneralSection, AboutDialog } from '../components/settings';
import { useFolderScan } from '../hooks/useFolderScan';
import { useTranslation } from 'react-i18next';

const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { isDarkMode, toggleDarkMode, visualizationMode, setVisualizationMode, playerStyle, setPlayerStyle, username, setUsername, neonMode, setNeonMode, coverShape, setCoverShape } = useSettings();
  const [showAboutDialog, setShowAboutDialog] = useState(false);
  const [showVisualizerDrawer, setShowVisualizerDrawer] = useState(false);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const { isScanning, scanResult, handleScanDefaultFolders, handleOpenFolderBrowser } = useFolderScan(t);

  return (
    <div className="bg-background-light dark:bg-background-dark text-slate-900 dark:text-white font-display overflow-x-hidden antialiased selection:bg-primary selection:text-white min-h-screen">
      <div className="relative flex h-auto min-h-screen w-full flex-col pb-28">
        {/* Top App Bar */}
        <header className="sticky top-0 z-30 flex flex-col gap-2 bg-background-light/90 dark:bg-background-dark/90 backdrop-blur-md px-6 pt-6 pb-2 border-b border-black/5 dark:border-white/5">
          <div className="flex items-center h-12 justify-between">
            <button onClick={() => navigate(-1)} className="flex items-center justify-center size-10 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors">
              <span className="material-symbols-outlined text-3xl">arrow_back</span>
            </button>
            <div className="flex gap-4">
              <button onClick={() => navigate('/search')} className="flex items-center justify-center size-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors">
                <span className="material-symbols-outlined">search</span>
              </button>
            </div>
          </div>
          <h1 className="text-[32px] font-bold leading-tight tracking-tight mt-2 neon-text">{t('settings.title')}</h1>
        </header>

        {/* Profile Header */}
        <ProfileSection username={username} onEditProfile={() => setShowProfileDrawer(true)} />

        {/* Settings Group: Audio */}
        <section className="mt-2">
          <h3 className="px-6 pb-3 pt-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{t('settings.audio')}</h3>
          <div className="flex flex-col gap-1 px-4">
            {/* Button: Scan Default Folders */}
            <div
              onClick={handleScanDefaultFolders}
              className="flex items-center gap-4 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5 hover:border-primary/30 transition-colors cursor-pointer group mt-1"
            >
              <div className="flex items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0 size-10 group-hover:scale-110 transition-transform">
                {isScanning ? (
                  <span className="material-symbols-outlined animate-spin">refresh</span>
                ) : (
                  <span className="material-symbols-outlined">folder_open</span>
                )}
              </div>
              <div className="flex flex-col flex-1 gap-0.5">
                <p className="text-base font-medium leading-normal text-slate-900 dark:text-white">{t('settings.scan_default')}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isScanning ? t('library.scanning') : scanResult || t('settings.default_folders')}
                </p>
              </div>
              <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-lg">chevron_right</span>
            </div>

            {/* Button: Browse Folders Visually */}
            <div
              onClick={handleOpenFolderBrowser}
              className="flex items-center gap-4 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5 hover:border-primary/30 transition-colors cursor-pointer group mt-1"
            >
              <div className="flex items-center justify-center rounded-lg bg-secondary/10 text-secondary shrink-0 size-10 group-hover:scale-110 transition-transform">
                <span className="material-symbols-outlined">folder_open</span>
              </div>
              <div className="flex flex-col flex-1 gap-0.5">
                <p className="text-base font-medium leading-normal text-slate-900 dark:text-white">{t('settings.select_folder')}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('settings.select_folder_hint')}</p>
              </div>
              <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-lg">chevron_right</span>
            </div>
          </div>
        </section>

        {/* Settings Group: Appearance */}
        <AppearanceSection
          isDarkMode={isDarkMode}
          toggleDarkMode={toggleDarkMode}
          neonMode={neonMode}
          setNeonMode={setNeonMode}
          coverShape={coverShape}
          setCoverShape={setCoverShape}
          playerStyle={playerStyle}
          setPlayerStyle={setPlayerStyle}
          visualizationMode={visualizationMode}
          onOpenVisualizer={() => setShowVisualizerDrawer(true)}
        />

        {/* Settings Group: General */}
        <GeneralSection onOpenAbout={() => setShowAboutDialog(true)} />
      </div>

      {/* About Dialog */}
      <AboutDialog isOpen={showAboutDialog} onClose={() => setShowAboutDialog(false)} />

      {/* Audio Visualizer Drawer */}
      <AudioVisualizerDrawer
        isOpen={showVisualizerDrawer}
        onClose={() => setShowVisualizerDrawer(false)}
        selectedMode={visualizationMode}
        onSelectMode={setVisualizationMode}
      />

      {/* Profile Editor Drawer */}
      <ProfileEditorDrawer
        isOpen={showProfileDrawer}
        onClose={() => setShowProfileDrawer(false)}
        currentUsername={username}
        onSaveUsername={setUsername}
      />
    </div>
  );
};

export default SettingsPage;
