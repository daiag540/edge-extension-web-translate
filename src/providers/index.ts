/**
 * Provider factory and registry.
 *
 * Centralizes provider instantiation so the rest of the extension only
 * needs to call `getProvider(config)` without knowing concrete classes.
 */
import type { ProviderConfig, ProviderType } from '@/types'
import { BaseProvider } from './base'
import { GoogleProvider } from './google'
import { DeepLProvider } from './deepl'
import { OpenAIProvider } from './openai'
import { ClaudeProvider } from './claude'
import { CustomProvider } from './custom'

export { BaseProvider, GoogleProvider, DeepLProvider, OpenAIProvider, ClaudeProvider, CustomProvider }

const PROVIDER_FACTORIES: Record<
  ProviderType,
  (config: ProviderConfig) => BaseProvider
> = {
  google: (c) => new GoogleProvider(c),
  deepl: (c) => new DeepLProvider(c),
  openai: (c) => new OpenAIProvider(c),
  claude: (c) => new ClaudeProvider(c),
  custom: (c) => new CustomProvider(c),
}

export function getProvider(config: ProviderConfig): BaseProvider {
  const factory = PROVIDER_FACTORIES[config.type]
  if (!factory) {
    throw new Error(`Unknown provider type: ${config.type}`)
  }
  return factory(config)
}

export interface ProviderMeta {
  type: ProviderType
  displayName: string
  isLLM: boolean
  requiresApiKey: boolean
  requiresEndpoint: boolean
  supportsModel: boolean
  supportsPrompt: boolean
  description: string
}

export const PROVIDER_META: Record<ProviderType, ProviderMeta> = {
  google: {
    type: 'google',
    displayName: 'Google Translate',
    isLLM: false,
    requiresApiKey: false,
    requiresEndpoint: false,
    supportsModel: false,
    supportsPrompt: false,
    description: 'Free unofficial Google Translate endpoint. No API key needed.',
  },
  deepl: {
    type: 'deepl',
    displayName: 'DeepL',
    isLLM: false,
    requiresApiKey: true,
    requiresEndpoint: false,
    supportsModel: false,
    supportsPrompt: false,
    description: 'High-quality translation via official DeepL API. Requires API key.',
  },
  openai: {
    type: 'openai',
    displayName: 'OpenAI / Compatible LLM',
    isLLM: true,
    requiresApiKey: true,
    requiresEndpoint: true,
    supportsModel: true,
    supportsPrompt: true,
    description: 'LLM-based translation via OpenAI or any compatible endpoint (Azure, OpenRouter, local LLMs).',
  },
  claude: {
    type: 'claude',
    displayName: 'Anthropic Claude',
    isLLM: true,
    requiresApiKey: true,
    requiresEndpoint: true,
    supportsModel: true,
    supportsPrompt: true,
    description: 'LLM-based translation via Anthropic Claude Messages API.',
  },
  custom: {
    type: 'custom',
    displayName: 'Custom API',
    isLLM: false,
    requiresApiKey: false,
    requiresEndpoint: true,
    supportsModel: false,
    supportsPrompt: false,
    description: 'Any custom REST API with a simple { text, sourceLang, targetLang } contract.',
  },
}

export const ALL_PROVIDERS = Object.values(PROVIDER_META)
