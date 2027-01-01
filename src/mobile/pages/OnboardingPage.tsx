import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { BatteryOptimizer } from '../utils/batteryOptimizer';
import { LANGUAGES } from '../constants/languages';
import { STORAGE_KEYS } from '../constants';

const OnboardingPage: React.FC = () => {
    const { t, i18n } = useTranslation();
    const [step, setStep] = useState(0);
    const [name, setName] = useState('');
    const [direction, setDirection] = useState(1);
    const systemLang = navigator.language.split('-')[0];

    const nextStep = () => {
        setDirection(1);
        setStep(prev => prev + 1);
    };

    const prevStep = () => {
        setDirection(-1);
        setStep(prev => prev - 1);
    };

    const handleLanguageSelect = (langCode: string) => {
        i18n.changeLanguage(langCode);
        localStorage.setItem(STORAGE_KEYS.APP_LANGUAGE, langCode);
        nextStep();
    };

    const handleNameSubmit = () => {
        if (name.trim()) {
            localStorage.setItem(STORAGE_KEYS.USERNAME, name.trim());
            nextStep();
        }
    };

    const finishOnboarding = async () => {
        await BatteryOptimizer.requestPermission();
        localStorage.setItem(STORAGE_KEYS.ONBOARDING_COMPLETED, 'true');
        // Force a reload to ensure App.tsx picks up the new localStorage value correctly
        // and redirects to /library
        window.location.href = '/';
    };

    const variants = {
        enter: (direction: number) => ({
            x: direction > 0 ? 1000 : -1000,
            opacity: 0
        }),
        center: {
            zIndex: 1,
            x: 0,
            opacity: 1
        },
        exit: (direction: number) => ({
            zIndex: 0,
            x: direction < 0 ? 1000 : -1000,
            opacity: 0
        })
    };

    return (
        <div className="min-h-screen bg-background-light dark:bg-background-dark text-gray-900 dark:text-white overflow-hidden flex flex-col items-center justify-center p-6 relative">
            {/* Background Blobs */}
            <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
                <div className="absolute top-[-10%] right-[-20%] w-[60%] h-[60%] bg-primary/20 rounded-full blur-[120px]"></div>
                <div className="absolute bottom-[-10%] left-[-20%] w-[60%] h-[60%] bg-secondary/20 rounded-full blur-[120px]"></div>
            </div>

            <div className="w-full max-w-md relative h-[600px]">
                <AnimatePresence initial={false} custom={direction}>
                    {step === 0 && (
                        <motion.div
                            key="step1"
                            custom={direction}
                            variants={variants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{
                                x: { type: "spring", stiffness: 300, damping: 30 },
                                opacity: { duration: 0.2 }
                            }}
                            className="absolute w-full h-full flex flex-col"
                        >
                            <div className="flex-1 flex flex-col items-center text-center pt-10">
                                <span className="material-icons-round text-6xl text-primary mb-6">translate</span>
                                <h1 className="text-3xl font-bold font-title mb-2">{t('onboarding.welcome')}</h1>
                                <p className="text-gray-500 dark:text-gray-400 mb-8">{t('onboarding.select_language')}</p>

                                <div className="grid grid-cols-2 gap-3 w-full">
                                    {LANGUAGES.map(lang => (
                                        <button
                                            key={lang.code}
                                            onClick={() => handleLanguageSelect(lang.code)}
                                            className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all shadow-sm group relative ${i18n.language === lang.code
                                                ? 'bg-primary/10 border-primary shadow-[0_0_15px_rgba(234,56,148,0.3)]'
                                                : lang.code === systemLang
                                                    ? 'bg-surface-light dark:bg-surface-dark border-primary/50 shadow-[0_0_10px_rgba(234,56,148,0.15)]'
                                                    : 'bg-surface-light dark:bg-surface-dark border-transparent hover:border-primary/50'
                                                }`}
                                        >
                                            <span className="text-2xl">{lang.flag}</span>
                                            <span className="font-medium">{lang.name}</span>
                                            {lang.code === systemLang && i18n.language !== lang.code && (
                                                <span className="absolute -top-2 -right-2 bg-primary text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shadow-sm">
                                                    Auto
                                                </span>
                                            )}
                                            {i18n.language === lang.code && (
                                                <span className="material-icons-round text-primary ml-auto">check_circle</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {step === 1 && (
                        <motion.div
                            key="step2"
                            custom={direction}
                            variants={variants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{
                                x: { type: "spring", stiffness: 300, damping: 30 },
                                opacity: { duration: 0.2 }
                            }}
                            className="absolute w-full h-full flex flex-col"
                        >
                            <div className="flex-1 flex flex-col items-center justify-center text-center">
                                <span className="material-icons-round text-6xl text-secondary mb-6">person</span>
                                <h2 className="text-3xl font-bold font-title mb-2">{t('onboarding.profile_setup')}</h2>
                                <p className="text-gray-500 dark:text-gray-400 mb-8">{t('onboarding.enter_name')}</p>

                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder={t('onboarding.name_placeholder')}
                                    className="w-full px-6 py-4 rounded-2xl bg-white dark:bg-black/40 border-2 border-gray-200 dark:border-white/10 focus:border-primary outline-none text-xl text-center font-display transition-colors mb-8 text-gray-900 dark:text-white placeholder-gray-400"
                                    autoFocus
                                />

                                <div className="flex gap-4 w-full">
                                    <button
                                        onClick={prevStep}
                                        className="flex-1 py-4 rounded-xl font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                                    >
                                        {t('common.back')}
                                    </button>
                                    <button
                                        onClick={handleNameSubmit}
                                        disabled={!name.trim()}
                                        className="flex-1 py-4 rounded-xl bg-primary text-white font-bold shadow-lg shadow-primary/30 disabled:opacity-50 disabled:shadow-none transition-all"
                                    >
                                        {t('common.next')}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {step === 2 && (
                        <motion.div
                            key="step3"
                            custom={direction}
                            variants={variants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{
                                x: { type: "spring", stiffness: 300, damping: 30 },
                                opacity: { duration: 0.2 }
                            }}
                            className="absolute w-full h-full flex flex-col"
                        >
                            <div className="flex-1 flex flex-col items-center justify-center text-center">
                                <span className="material-icons-round text-6xl text-green-500 mb-6">battery_saver</span>
                                <h2 className="text-3xl font-bold font-title mb-4">{t('onboarding.battery_title')}</h2>
                                <p className="text-gray-500 dark:text-gray-400 mb-8 leading-relaxed max-w-xs mx-auto">
                                    {t('onboarding.battery_desc')}
                                </p>

                                <div className="bg-surface-light dark:bg-surface-dark p-6 rounded-2xl border border-gray-200 dark:border-white/10 mb-8 w-full">
                                    <div className="flex items-center gap-4 mb-4">
                                        <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center text-green-500">
                                            <span className="material-icons-round">check</span>
                                        </div>
                                        <div className="text-left">
                                            <h4 className="font-bold">{t('onboarding.battery_benefit_1_title')}</h4>
                                            <p className="text-xs text-gray-500">{t('onboarding.battery_benefit_1_desc')}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center text-green-500">
                                            <span className="material-icons-round">check</span>
                                        </div>
                                        <div className="text-left">
                                            <h4 className="font-bold">{t('onboarding.battery_benefit_2_title')}</h4>
                                            <p className="text-xs text-gray-500">{t('onboarding.battery_benefit_2_desc')}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-4 w-full">
                                    <button
                                        onClick={prevStep}
                                        className="flex-1 py-4 rounded-xl font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                                    >
                                        {t('common.back')}
                                    </button>
                                    <button
                                        onClick={finishOnboarding}
                                        className="flex-2 py-4 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold shadow-lg shadow-green-500/30 transition-all"
                                    >
                                        {t('onboarding.grant_permission')}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default OnboardingPage;
