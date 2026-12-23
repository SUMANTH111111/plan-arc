import { createContext, useContext, useMemo, useState } from 'react';
import { translations } from '../text/translations';

const STORAGE_KEY = 'plan_arc_lang';
const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: translations.en,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved && translations[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  function setLang(next) {
    const valid = translations[next] ? next : 'en';
    setLangState(valid);
    try {
      window.localStorage.setItem(STORAGE_KEY, valid);
    } catch {
      // ignore storage errors
    }
  }

  const value = useMemo(
    () => ({ lang, setLang, t: translations[lang] || translations.en }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
