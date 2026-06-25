/**
 * Abstract base class for all translation providers.
 *
 * Every provider — whether a traditional REST API (Google, DeepL) or an
 * LLM-based endpoint (OpenAI, Claude) — implements this interface.
 */
import type { ProviderConfig, TranslateRequest, TranslateResult, GlossaryHint } from '@/types'

export abstract class BaseProvider {
  protected config: ProviderConfig

  constructor(config: ProviderConfig) {
    this.config = config
  }

  /** Provider type identifier, e.g. 'google', 'openai'. */
  abstract readonly type: string

  /** Human-readable provider name. */
  abstract readonly displayName: string

  /** Whether this provider uses an LLM (affects glossary strategy). */
  abstract readonly isLLM: boolean

  /**
   * Perform a single text translation.
   * @throws Error with a descriptive message on failure.
   */
  abstract translate(request: TranslateRequest): Promise<TranslateResult>

  /**
   * Validate that the provider is properly configured (e.g. has an API key).
   * Returns an error message string if invalid, or null if valid.
   */
  validate(): string | null {
    if (!this.config.apiKey) {
      return 'API key is required for ' + this.displayName
    }
    return null
  }

  /**
   * Build a glossary section string for LLM prompt injection.
   * Traditional providers typically ignore this.
   */
  protected buildGlossarySection(hints: GlossaryHint[] | undefined): string {
    if (!hints || hints.length === 0) return ''

    const lines = hints.map((h) => `  "${h.source}" → "${h.target}"`)
    return `\nGlossary (use these exact translations for the following terms):\n${lines.join('\n')}\n`
  }
}
