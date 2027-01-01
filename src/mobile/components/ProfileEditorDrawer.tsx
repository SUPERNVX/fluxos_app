// src/mobile/components/ProfileEditorDrawer.tsx
// Drawer for editing user profile

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../constants/languages';
import { STORAGE_KEYS } from '../constants';

interface ProfileEditorDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    currentUsername: string;
    onSaveUsername: (username: string) => void;
}

const ProfileEditorDrawer: React.FC<ProfileEditorDrawerProps> = ({
    isOpen,
    onClose,
    currentUsername,
    onSaveUsername,
}) => {
    const { t, i18n } = useTranslation();
    const [username, setUsername] = useState(currentUsername);
    const [showLanguages, setShowLanguages] = useState(false);

    // The drawer stays mounted (returns null when closed), so hooks state
    // survives close/open — resync the draft whenever it opens.
    useEffect(() => {
        if (isOpen) {
            setUsername(currentUsername);
            setShowLanguages(false);
        }
    }, [isOpen, currentUsername]);

    const currentLang = LANGUAGES.find(l => l.code === i18n.language) || LANGUAGES[0];

    const changeLanguage = (code: string) => {
        i18n.changeLanguage(code);
        localStorage.setItem(STORAGE_KEYS.APP_LANGUAGE, code);
        setShowLanguages(false);
    };

    if (!isOpen) return null;

    const handleSave = () => {
        if (username.trim()) {
            onSaveUsername(username.trim());
            onClose();
        }
    };

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-fadeIn"
                onClick={onClose}
            />

            {/* Drawer */}
            <div className="fixed bottom-0 left-0 right-0 z-50 bg-card-light dark:bg-card-dark rounded-t-3xl max-h-[70vh] overflow-hidden animate-slideUp">
                {/* Handle */}
                <div className="flex justify-center pt-3 pb-2">
                    <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full" />
                </div>

                {/* Header */}
                <div className="px-6 pb-4 border-b border-gray-200 dark:border-white/10">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                        {t('common.profile')}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        {t('onboarding.profile_setup')}
                    </p>
                </div>

                {/* Content */}
                <div className="overflow-y-auto max-h-[45vh] p-6">
                    <div className="space-y-6">
                        {/* Username Field */}
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                                {t('onboarding.enter_name')}
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 dark:border-gray-600 bg-background-light dark:bg-background-dark text-gray-900 dark:text-white focus:outline-none focus:border-primary transition-colors font-title text-lg"
                                placeholder={t('onboarding.name_placeholder')}
                                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                            />
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                                {t('profile.name_description')}
                            </p>
                        </div>

                        {/* Language Selector */}
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                                {t('common.language')}
                            </label>

                            {!showLanguages ? (
                                <button
                                    onClick={() => setShowLanguages(true)}
                                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 border-gray-300 dark:border-gray-600 bg-background-light dark:bg-background-dark hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="text-2xl">{currentLang.flag}</span>
                                        <span className="text-gray-900 dark:text-white font-medium">{currentLang.name}</span>
                                    </div>
                                    <span className="material-icons-round text-gray-400">chevron_right</span>
                                </button>
                            ) : (
                                <div className="space-y-2 animate-fadeIn">
                                    {LANGUAGES.map(lang => (
                                        <button
                                            key={lang.code}
                                            onClick={() => changeLanguage(lang.code)}
                                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-colors ${i18n.language === lang.code
                                                ? 'border-primary bg-primary/5'
                                                : 'border-transparent hover:bg-gray-100 dark:hover:bg-white/5'
                                                }`}
                                        >
                                            <span className="text-2xl">{lang.flag}</span>
                                            <span className={`font-medium ${i18n.language === lang.code ? 'text-primary' : 'text-gray-900 dark:text-white'
                                                }`}>
                                                {lang.name}
                                            </span>
                                            {i18n.language === lang.code && (
                                                <span className="material-icons-round text-primary ml-auto">check</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="p-4 border-t border-gray-200 dark:border-white/10 flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 rounded-xl border border-gray-300 dark:border-gray-600 font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={!username.trim()}
                        className="flex-1 py-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold tracking-wide transition-all shadow-neon-md hover:shadow-neon-strong disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {t('common.save')}
                    </button>
                </div>
            </div >
        </>
    );
};

export default ProfileEditorDrawer;
