/**
 * DeepL provider — uses the official DeepL API (free or pro).
 * Users must provide their own API key.
 * https://www.deepl.com/docs-api/
 */
import { BaseProvider } from './base'
import type { TranslateRequest, TranslateResult } from '@/types'
import { mapLanguageCode } from '@/utils/languages'
import { logger } from '@/utils/logger'

export class DeepLProvider extends BaseProvider {
  readonly type = 'deepl'
  readonly displayName = 'DeepL'
  readonly isLLM = false

  private get endpoint(): string {
    // DeepL free keys end with ":fx" and use a different host
    const key = this.config.apiKey
    if (key && key.endsWith(':fx')) {
      return 'https://api-free.deepl.com/v2/translate'
    }
    return 'https://api.deepl.com/v2/translate'
  }

  async translate(request: TranslateRequest): Promise<TranslateResult> {
    const start = performance.now()
    const { text, sourceLang, targetLang } = request

    const body: Record<string, string> = {
      text,
      target_lang: mapLanguageCode(targetLang, 'deepl').toUpperCase(),
    }
    if (sourceLang !== 'auto') {
      body.source_lang = mapLanguageCode(sourceLang, 'deepl').toUpperCase()
    }

    logger.debug('DeepL translate request:', { ...body, text: body.text.slice(0, 50) })

    const resp = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `DeepL-Auth-Key ${this.config.apiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(body).toString(),
    })

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '')
      throw new Error(`DeepL API error: ${resp.status} ${resp.statusText} — ${errBody}`)
    }

    const data = await resp.json()
    const translated = data?.translations?.[0]?.text ?? ''
    const detectedSourceLang = data?.translations?.[0]?.detected_source_language?.toLowerCase()

    logger.debug('DeepL translate result:', { translated: translated.slice(0, 50) })

    return {
      text: translated,
      detectedSourceLang,
      provider: 'deepl',
      durationMs: Math.round(performance.now() - start),
    }
  }
}
