import { currentLocale } from '../i18n'

/** Locale-aware number: 52.5 → "52,5" in Spanish, 19623 → "19.623". */
export function fmt(n: number): string {
  return new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 2 }).format(n)
}
