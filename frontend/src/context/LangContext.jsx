import { createContext, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../utils/translations';
import { useAuth } from './AuthContext';

const LangContext = createContext(null);

/**
 * Provides simple English/Hindi translation helper t(key) across the app.
 */
export function LangProvider({ children }) {
  const { user } = useAuth();
  const [lang, setLang] = useState(
    () => localStorage.getItem('safehood_lang') || 'en'
  );

  // Sync language preference when user logs in or updates settings
  useEffect(() => {
    if (user?.language && (user.language === 'en' || user.language === 'hi')) {
      setLang(user.language);
      localStorage.setItem('safehood_lang', user.language);
    }
  }, [user?.language]);

  function changeLanguage(newLang) {
    const safeLang = newLang === 'hi' ? 'hi' : 'en';
    setLang(safeLang);
    localStorage.setItem('safehood_lang', safeLang);
  }

  function t(key) {
    return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;
  }

  return (
    <LangContext.Provider value={{ lang, changeLanguage, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}
