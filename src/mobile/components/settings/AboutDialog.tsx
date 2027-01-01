import React from 'react';
import { useTranslation } from 'react-i18next';
import { APP_INFO } from '../../constants';

interface AboutDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const AboutDialog: React.FC<AboutDialogProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-surface-light dark:bg-surface-dark rounded-2xl shadow-2xl max-w-md w-full max-h-[80vh] overflow-hidden border border-black/10 dark:border-white/10">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-black/5 dark:border-white/5">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('settings.about')}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Logo and Title */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-20 h-20 bg-linear-to-br from-primary to-secondary rounded-2xl flex items-center justify-center mb-3 shadow-lg shadow-primary/30">
              <span className="material-symbols-outlined text-white text-4xl">music_note</span>
            </div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Fluxos</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('about_content.tagline')}</p>
          </div>

          {/* Description */}
          <p className="text-sm text-slate-900 dark:text-slate-300 mb-6 text-center">
            {t('about_content.description')}
          </p>

          {/* Features */}
          <div className="space-y-3 mb-6">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t('about_content.features_title')}</h4>

            {[
              { icon: 'speed', key: 'about_content.feature_speed' },
              { icon: 'waves', key: 'about_content.feature_reverb' },
              { icon: 'graphic_eq', key: 'about_content.feature_bass' },
              { icon: 'surround_sound', key: 'about_content.feature_8d' },
              { icon: 'tune', key: 'about_content.feature_modulation' },
              { icon: 'headphones', key: 'about_content.feature_binaural' },
            ].map(({ icon, key }) => (
              <div key={key} className="flex items-center gap-3 text-sm text-slate-900 dark:text-slate-300">
                <span className="material-symbols-outlined text-primary text-lg">{icon}</span>
                <span>{t(key)}</span>
              </div>
            ))}
          </div>

          {/* Tech Stack */}
          <div className="bg-slate-100 dark:bg-white/5 rounded-xl p-4 mb-6">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider mb-2">{t('about_content.tech_title')}</h4>
            <p className="text-xs text-slate-900 dark:text-slate-300">
              {t('about_content.tech_stack')}
            </p>
          </div>

          {/* Links */}
          <div className="flex flex-col gap-2">
            <a
              href="https://github.com/SUPERNVX/fluxos_app"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-medium"
            >
              <span className="material-symbols-outlined text-lg">code</span>
              {t('about_content.github_button')}
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-black/5 dark:border-white/5 text-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('about_content.footer_made_by')}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            MIT License • v{APP_INFO.VERSION}
          </p>
        </div>
      </div>
    </div>
  );
};

export default AboutDialog;
