/**
 * Supported language list for source/target selection.
 */
import type { Language } from '@/types'

export const LANGUAGES: Language[] = [
  { code: 'auto', name: 'Auto Detect', nativeName: '自动检测' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '简体中文' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文' },
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
]

export const TARGET_LANGUAGES = LANGUAGES.filter((l) => l.code !== 'auto')

export function getLanguageName(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.name ?? code
}

export function getLanguageNativeName(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.nativeName ?? code
}

/**
 * Maps our internal language codes to provider-specific codes.
 */
export function mapLanguageCode(code: string, provider: string): string {
  if (code === 'auto') return ''

  const mapping: Record<string, Record<string, string>> = {
    'zh-CN': { deepl: 'ZH' },
    'zh-TW': { deepl: 'ZH' },
    en: { deepl: 'EN' },
    ja: { deepl: 'JA' },
    ko: { deepl: 'KO' },
    fr: { deepl: 'FR' },
    de: { deepl: 'DE' },
    es: { deepl: 'ES' },
    pt: { deepl: 'PT' },
    ru: { deepl: 'RU' },
    it: { deepl: 'IT' },
    nl: { deepl: 'NL' },
    pl: { deepl: 'PL' },
    tr: { deepl: 'TR' },
  }

  return mapping[code]?.[provider] ?? code
}
