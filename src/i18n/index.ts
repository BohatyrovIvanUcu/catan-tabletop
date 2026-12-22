import { en } from './en';
import type { I18nDictionary, I18nKey, Locale } from './types';
import { DEFAULT_LOCALE } from './types';
import { ua } from './ua';

export { DEFAULT_LOCALE, en, ua };
export type { I18nDictionary, I18nKey, Locale };

export const dictionaries: Record<Locale, I18nDictionary> = {
  ua,
  en,
};

export function getDictionary(locale: Locale): I18nDictionary {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

export function translate(
  locale: Locale,
  key: I18nKey,
  params?: Record<string, string | number>,
): string {
  const dict = getDictionary(locale);
  const template = dict[key];
  if (!params) {
    return template;
  }

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(params, token)) {
      return String(params[token]);
    }
    return match;
  });
}

export function createTranslator(locale: Locale) {
  return (key: I18nKey, params?: Record<string, string | number>): string =>
    translate(locale, key, params);
}
