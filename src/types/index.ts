/**
 * Core type definitions for the Web Translator extension.
 */

// ── Provider Types ──────────────────────────────────────────────

export type ProviderType = 'google' | 'deepl' | 'openai' | 'claude' | 'custom'

export interface ProviderConfig {
  type: ProviderType
  apiKey: string
  apiEndpoint?: string
  model?: string
  promptTemplate?: string
}

export interface TranslateRequest {
  text: string
  sourceLang: string
  targetLang: string
  provider: ProviderConfig
  glossaryHints?: GlossaryHint[]
}

export interface TranslateResult {
  text: string
  detectedSourceLang?: string
  provider: ProviderType
  cached?: boolean
  durationMs: number
}

export interface GlossaryHint {
  source: string
  target: string
  domain?: string
}

// ── Glossary Types ──────────────────────────────────────────────

export interface GlossaryEntry {
  id: string
  source: string
  target: string
  domain: string
  enabled: boolean
  createdAt: number
  updatedAt: number
}

export interface GlossaryDomain {
  id: string
  name: string
  description?: string
  color?: string
}

export type GlossaryMode = 'off' | 'replace' | 'prompt' | 'post'

export interface GlossaryConfig {
  mode: GlossaryMode
  enabledDomains: string[]
}

// ── Settings Types ──────────────────────────────────────────────

export type TranslationMode = 'selection' | 'hover' | 'page'

export interface AppSettings {
  activeProvider: ProviderType
  providers: Record<ProviderType, ProviderConfig>
  sourceLang: string
  targetLang: string
  translationMode: TranslationMode
  cacheEnabled: boolean
  glossary: GlossaryConfig
}

export const DEFAULT_PROMPT_TEMPLATE = `You are a professional translator. Translate the following text from {{sourceLang}} to {{targetLang}}.
{{glossarySection}}
Return ONLY the translated text without any explanation or additional formatting.

Text to translate:
{{text}}`

export const DEFAULT_SETTINGS: AppSettings = {
  activeProvider: 'google',
  providers: {
    google: { type: 'google', apiKey: '' },
    deepl: { type: 'deepl', apiKey: '' },
    openai: {
      type: 'openai',
      apiKey: '',
      apiEndpoint: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      promptTemplate: DEFAULT_PROMPT_TEMPLATE,
    },
    claude: {
      type: 'claude',
      apiKey: '',
      apiEndpoint: 'https://api.anthropic.com/v1/messages',
      model: 'claude-sonnet-4-20250514',
      promptTemplate: DEFAULT_PROMPT_TEMPLATE,
    },
    custom: { type: 'custom', apiKey: '', apiEndpoint: '', model: '' },
  },
  sourceLang: 'auto',
  targetLang: 'zh-CN',
  translationMode: 'selection',
  cacheEnabled: true,
  glossary: {
    mode: 'prompt',
    enabledDomains: [],
  },
}

// ── Messaging Types ─────────────────────────────────────────────

export type MessageAction =
  | 'translate'
  | 'translateBatch'
  | 'testProvider'
  | 'getSettings'
  | 'saveSettings'
  | 'getGlossary'
  | 'saveGlossaryEntry'
  | 'deleteGlossaryEntry'
  | 'importGlossary'
  | 'exportGlossary'
  | 'clearCache'
  | 'restoreOriginal'
  | 'translationComplete'

export interface Message<T = unknown> {
  action: MessageAction
  payload?: T
  id?: string
}

export interface MessageResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

// ── Language Types ──────────────────────────────────────────────

export interface Language {
  code: string
  name: string
  nativeName: string
  flag?: string
}
