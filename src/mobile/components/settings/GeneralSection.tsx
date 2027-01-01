import React from 'react';
import { useTranslation } from 'react-i18next';
import { APP_INFO } from '../../constants';

interface GeneralSectionProps {
  onOpenAbout: () => void;
}

const GeneralSection: React.FC<GeneralSectionProps> = ({ onOpenAbout }) => {
  const { t } = useTranslation();

  return (
    <section className="mt-6 mb-4">
      <h3 className="px-6 pb-3 pt-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{t('settings.general')}</h3>
      <div className="flex flex-col gap-2 px-4">
        <div
          onClick={onOpenAbout}
          className="flex items-center gap-4 bg-surface-light dark:bg-surface-dark p-4 rounded-xl border border-black/5 dark:border-white/5 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center justify-center rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0 size-10">
            <span className="material-symbols-outlined">info</span>
          </div>
          <p className="text-base font-medium leading-normal flex-1 text-slate-900 dark:text-white">{t('settings.about')}</p>
          <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-lg">chevron_right</span>
        </div>
      </div>
      <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-8 mb-4">{t('settings.version')} {APP_INFO.VERSION} (Build {APP_INFO.BUILD})</p>
    </section>
  );
};

export default GeneralSection;
