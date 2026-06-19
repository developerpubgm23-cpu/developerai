import { useState, useEffect } from 'react';

export type Language = 'uz' | 'en' | 'ru';

export function useLanguage(): Language {
  const [lang, setLang] = useState<Language>(() => {
    return (localStorage.getItem('dev_ai_lang') as any) || 'uz';
  });

  useEffect(() => {
    const handleLangChange = () => {
      const current = (localStorage.getItem('dev_ai_lang') as any) || 'uz';
      setLang(current);
    };

    window.addEventListener('dev_ai_lang_changed', handleLangChange);
    return () => {
      window.removeEventListener('dev_ai_lang_changed', handleLangChange);
    };
  }, []);

  return lang;
}
