import { useStore } from '@/lib/store';
import ro, { TranslationKey, Translations } from './ro';
import en from './en';
import de from './de';
import fr from './fr';
import es from './es';
import it from './it';
import pt from './pt';
import nl from './nl';

export const LANGUAGES = {
  ro: { name: 'Română', flag: '🇷🇴' },
  en: { name: 'English', flag: '🇬🇧' },
  de: { name: 'Deutsch', flag: '🇩🇪' },
  fr: { name: 'Français', flag: '🇫🇷' },
  es: { name: 'Español', flag: '🇪🇸' },
  it: { name: 'Italiano', flag: '🇮🇹' },
  pt: { name: 'Português', flag: '🇵🇹' },
  nl: { name: 'Nederlands', flag: '🇳🇱' },
} as const;

export type LanguageCode = keyof typeof LANGUAGES;

const translationDict: Record<LanguageCode, Translations> = {
  ro,
  en,
  de,
  fr,
  es,
  it,
  pt,
  nl,
};

/**
 * Translates a key based on the currently selected language in the store.
 * Supports template values using `{variableName}` syntax.
 */
export function translate(key: TranslationKey, params?: Record<string, string | number>): string {
  const language = useStore.getState().language as LanguageCode;
  const translations = translationDict[language] || ro;
  let text = translations[key] || ro[key] || String(key);

  if (params) {
    Object.entries(params).forEach(([paramKey, value]) => {
      text = text.replace(new RegExp(`{${paramKey}}`, 'g'), String(value));
    });
  }

  return text;
}

export function useTranslation() {
  const language = useStore((state) => state.language) as LanguageCode;

  const t = (key: TranslationKey, params?: Record<string, string | number>) => {
    const translations = translationDict[language] || ro;
    let text = translations[key] || ro[key] || String(key);

    if (params) {
      Object.entries(params).forEach(([paramKey, value]) => {
        text = text.replace(new RegExp(`{${paramKey}}`, 'g'), String(value));
      });
    }

    return text;
  };

  return { t, language };
}
