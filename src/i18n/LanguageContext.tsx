import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  TRANSLATIONS,
  type AppLanguage,
  type TranslationDictionary,
} from './translations';

export const LANGUAGE_STORAGE_KEY = 'parkingsabac_lang';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: TranslationDictionary;
}

function readStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'sr';
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === 'en' || raw === 'sr') {
      return raw;
    }
    return 'sr';
  } catch {
    return 'sr';
  }
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'sr',
  setLang: () => undefined,
  t: TRANSLATIONS.sr,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => readStoredLanguage());

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.title = t.meta.title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute('content', t.meta.description);
    }
  }, [lang, t]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t,
    }),
    [lang, setLang, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
