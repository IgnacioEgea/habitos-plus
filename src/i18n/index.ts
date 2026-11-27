import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import es from './es.json'
import en from './en.json'
import type { Locale, Localized } from '../types'

export const LOCALES: Locale[] = ['es', 'en']

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { es: { translation: es }, en: { translation: en } },
    supportedLngs: LOCALES,
    nonExplicitSupportedLngs: true, // es-ES, es-MX → es
    fallbackLng: 'en',
    // A choice made in Settings wins; otherwise follow the phone's language.
    detection: { order: ['localStorage', 'navigator'], lookupLocalStorage: 'habitos-lang', caches: ['localStorage'] },
    interpolation: { escapeValue: false },
  })

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})
document.documentElement.lang = i18n.resolvedLanguage ?? 'en'

export function currentLocale(): Locale {
  const l = i18n.resolvedLanguage
  return l === 'es' ? 'es' : 'en'
}

export function loc(text: Localized): string {
  return text[currentLocale()]
}

export default i18n
