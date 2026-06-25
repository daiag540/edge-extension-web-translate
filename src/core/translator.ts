/**
 * Translation orchestrator — the central coordinator that ties together
 * providers, glossary optimization, and caching.
 *
 * Flow:
 * 1. Resolve the active provider from settings
 * 2. Check cache (if enabled)
 * 3. Apply glossary optimization based on the configured mode:
 *    - 'replace': pre-replace source terms → send to provider
 *    - 'prompt':  build glossary hints → inject into LLM prompt
 *    - 'post':    translate normally → post-process result
 * 4. Call the provider's translate() method
 * 5. Cache the result (if enabled)
 * 6. Return the final translation
 */
import type { TranslateRequest, TranslateResult, GlossaryHint } from '@/types'
import { getProvider } from '@/providers'
import { getGlossaryManager } from '@/glossary/manager'
import { settingsStore } from './storage'
import { translationCache } from './cache'
import { logger } from '@/utils/logger'

export class Translator {
  /**
   * Translate a single text string.
   */
  async translate(text: string): Promise<TranslateResult> {
    const settings = settingsStore.get()
    const providerConfig = settingsStore.getActiveProviderConfig()

    // Validate provider configuration
    const provider = getProvider(providerConfig)
    const validationError = provider.validate()
    if (validationError) {
      throw new Error(validationError)
    }

    // Check cache
    if (settings.cacheEnabled) {
      const cached = await translationCache.get(
        text,
        settings.activeProvider,
        settings.sourceLang,
        settings.targetLang,
      )
      if (cached !== null) {
        return {
          text: cached,
          provider: settings.activeProvider,
          cached: true,
          durationMs: 0,
        }
      }
    }

    // Prepare glossary
    const glossary = await getGlossaryManager()
    glossary.setEnabledDomains(settings.glossary.enabledDomains)
    const glossaryMode = settings.glossary.mode
    let textToTranslate = text
    let glossaryHints: GlossaryHint[] | undefined

    if (glossaryMode !== 'off' && glossary.hasActiveEntries(glossaryMode)) {
      if (glossaryMode === 'replace') {
        // Pre-replace mode: substitute source terms before translation
        const { text: replaced, replaced: hints } = glossary.preReplace(text)
        textToTranslate = replaced
        logger.debug(`Glossary pre-replace: ${hints.length} terms`)
      } else if (glossaryMode === 'prompt' && provider.isLLM) {
        // Prompt injection mode: build hints for the LLM prompt
        glossaryHints = glossary.getHintsForText(text)
        logger.debug(`Glossary prompt injection: ${glossaryHints.length} hints`)
      }
      // 'post' mode is handled after translation
    }

    // Build request
    const request: TranslateRequest = {
      text: textToTranslate,
      sourceLang: settings.sourceLang,
      targetLang: settings.targetLang,
      provider: providerConfig,
      glossaryHints,
    }

    // Translate
    const result = await provider.translate(request)

    // Post-process glossary (if enabled)
    if (
      glossaryMode === 'post' ||
      (glossaryMode === 'prompt' && glossary.hasActiveEntries('post'))
    ) {
      result.text = glossary.postProcess(result.text)
    }

    // Cache result
    if (settings.cacheEnabled && !result.cached) {
      await translationCache.set(
        text,
        result.text,
        settings.activeProvider,
        settings.sourceLang,
        settings.targetLang,
      )
    }

    return result
  }

  /**
   * Translate a batch of texts (sequential to avoid rate limits).
   */
  async translateBatch(texts: string[]): Promise<TranslateResult[]> {
    const results: TranslateResult[] = []
    for (const text of texts) {
      try {
        const result = await this.translate(text)
        results.push(result)
      } catch (err) {
        logger.error('Batch translate error for text:', text.slice(0, 50), err)
        results.push({
          text: text, // Fallback to original
          provider: settingsStore.get().activeProvider,
          durationMs: 0,
        })
      }
    }
    return results
  }

  /**
   * Test a provider configuration with a sample text.
   */
  async testProvider(providerType: string, sampleText?: string): Promise<TranslateResult> {
    const settings = settingsStore.get()
    const providerConfig = settings.providers[providerType as keyof typeof settings.providers]
    if (!providerConfig) {
      throw new Error(`Unknown provider: ${providerType}`)
    }

    const provider = getProvider(providerConfig)
    const error = provider.validate()
    if (error) throw new Error(error)

    const text = sampleText || 'Hello, world! This is a translation test.'
    const request: TranslateRequest = {
      text,
      sourceLang: 'auto',
      targetLang: settings.targetLang,
      provider: providerConfig,
      glossaryHints: provider.isLLM
        ? [
            { source: 'Hello', target: '你好', domain: 'test' },
          ]
        : undefined,
    }

    return provider.translate(request)
  }
}

export const translator = new Translator()
