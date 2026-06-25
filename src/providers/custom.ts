/**
 * Custom provider — for any REST API that accepts { text, source, target }
 * and returns { translatedText }.
 *
 * Users configure a custom endpoint, and optionally an API key and model.
 * The request/response format follows a simple convention that users can
 * adapt their backend to.
 */
import { BaseProvider } from './base'
import type { TranslateRequest, TranslateResult } from '@/types'
import { logger } from '@/utils/logger'

export class CustomProvider extends BaseProvider {
  readonly type = 'custom'
  readonly displayName = 'Custom API'
  readonly isLLM = false

  validate(): string | null {
    if (!this.config.apiEndpoint) {
      return 'API endpoint is required for Custom provider'
    }
    return null
  }

  async translate(request: TranslateRequest): Promise<TranslateResult> {
    const start = performance.now()
    const { text, sourceLang, targetLang, glossaryHints } = request

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`
    }

    const body = {
      text,
      sourceLang,
      targetLang,
      glossary: glossaryHints,
      model: this.config.model,
    }

    logger.debug('Custom translate request:', {
      endpoint: this.config.apiEndpoint,
      textLen: text.length,
    })

    const resp = await fetch(this.config.apiEndpoint!, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '')
      throw new Error(`Custom API error: ${resp.status} ${resp.statusText} — ${errBody}`)
    }

    const data = await resp.json()
    // Accept either { translatedText } or { text } or plain string
    const translated =
      data?.translatedText ?? data?.text ?? (typeof data === 'string' ? data : '')

    return {
      text: translated,
      provider: 'custom',
      durationMs: Math.round(performance.now() - start),
    }
  }
}
