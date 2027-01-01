import React from 'react';
import { useTranslation } from 'react-i18next';

interface ProfileSectionProps {
  username: string;
  onEditProfile: () => void;
}

const ProfileSection: React.FC<ProfileSectionProps> = ({ username, onEditProfile }) => {
  const { t } = useTranslation();

  return (
    <section className="px-4 py-6">
      <div className="flex flex-col gap-6 bg-surface-light dark:bg-surface-dark p-6 rounded-2xl shadow-sm border border-black/5 dark:border-white/5">
        <div className="flex items-center gap-5">
          <div className="relative shrink-0">
            <div className="bg-linear-to-br from-primary to-secondary rounded-full h-20 w-20 ring-4 ring-primary/20 flex items-center justify-center">
              <span className="material-symbols-outlined text-white text-4xl">person</span>
            </div>
          </div>
          <div className="flex flex-col justify-center flex-1">
            <p className="text-xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white font-title">{username}</p>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">{t('settings.member_since')}</p>
          </div>
        </div>
        <button onClick={onEditProfile} className="flex w-full cursor-pointer items-center justify-center rounded-xl h-11 px-4 bg-primary hover:bg-primary/90 text-white font-bold tracking-wide transition-all shadow-neon-md hover:shadow-neon-strong">
          <span>{t('settings.edit_profile')}</span>
        </button>
      </div>
    </section>
  );
};

export default ProfileSection;
