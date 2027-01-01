import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import pt from './locales/pt.json';
import { STORAGE_KEYS } from '../mobile/constants';

const SUPPORTED_LANGUAGES = ['pt', 'en', 'es', 'ru', 'fr', 'de', 'zh', 'ja'] as const;
type SupportedLang = (typeof SUPPORTED_LANGUAGES)[number];

const savedLanguage = localStorage.getItem(STORAGE_KEYS.APP_LANGUAGE);
const deviceLanguage = navigator.language.split('-')[0];
const defaultLanguage: SupportedLang = (
  savedLanguage && SUPPORTED_LANGUAGES.includes(savedLanguage as SupportedLang)
    ? savedLanguage
    : SUPPORTED_LANGUAGES.includes(deviceLanguage as SupportedLang)
      ? deviceLanguage
      : 'en'
) as SupportedLang;

const localeLoaders: Record<Exclude<SupportedLang, 'en' | 'pt'>, () => Promise<{ default: Record<string, unknown> }>> = {
  es: () => import('./locales/es.json'),
  ru: () => import('./locales/ru.json'),
  fr: () => import('./locales/fr.json'),
  de: () => import('./locales/de.json'),
  zh: () => import('./locales/zh.json'),
  ja: () => import('./locales/ja.json'),
};

async function ensureLanguageLoaded(lng: string): Promise<void> {
  const code = lng.split('-')[0] as SupportedLang;
  if (code === 'en' || code === 'pt') return;
  if (i18n.hasResourceBundle(code, 'translation')) return;

  const loader = localeLoaders[code as Exclude<SupportedLang, 'en' | 'pt'>];
  if (!loader) return;

  try {
    const mod = await loader();
    i18n.addResourceBundle(code, 'translation', mod.default, true, true);
  } catch (err) {
    console.warn(`Failed to load locale ${code}:`, err);
  }
}

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      pt: { translation: pt },
    },
    lng: defaultLanguage === 'en' || defaultLanguage === 'pt' ? defaultLanguage : 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

const originalChangeLanguage = i18n.changeLanguage.bind(i18n);
i18n.changeLanguage = async (lng?: string, callback?: Parameters<typeof i18n.changeLanguage>[1]) => {
  if (lng) {
    await ensureLanguageLoaded(lng);
  }
  return originalChangeLanguage(lng, callback);
};

if (defaultLanguage !== 'en' && defaultLanguage !== 'pt') {
  void i18n.changeLanguage(defaultLanguage);
}

export default i18n;