/**
 * Google Translate provider — uses the unofficial free endpoint by default.
 * Users can override the endpoint for a paid Google Cloud Translation API key.
 */
import { BaseProvider } from './base'
import type { TranslateRequest, TranslateResult } from '@/types'
import { mapLanguageCode } from '@/utils/languages'
import { logger } from '@/utils/logger'

const GOOGLE_FREE_ENDPOINT =
  'https://translate.googleapis.com/translate_a/single?client=gtx'

export class GoogleProvider extends BaseProvider {
  readonly type = 'google'
  readonly displayName = 'Google Translate'
  readonly isLLM = false

  validate(): string | null {
    // Google free endpoint doesn't require a key
    return null
  }

  async translate(request: TranslateRequest): Promise<TranslateResult> {
    const start = performance.now()
    const { text, sourceLang, targetLang } = request

    const sl = sourceLang === 'auto' ? '' : mapLanguageCode(sourceLang, 'google')
    const tl = mapLanguageCode(targetLang, 'google')

    const url = new URL(GOOGLE_FREE_ENDPOINT)
    url.searchParams.set('sl', sl)
    url.searchParams.set('tl', tl)
    url.searchParams.set('dt', 't')
    url.searchParams.set('q', text)

    logger.debug('Google translate request:', { sl, tl, textLen: text.length })

    const resp = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })

    if (!resp.ok) {
      throw new Error(`Google API error: ${resp.status} ${resp.statusText}`)
    }

    const data = await resp.json()
    // Response format: [[["translated","original",...],...], ... , detectedSourceLang]
    let translated = ''
    if (Array.isArray(data) && Array.isArray(data[0])) {
      for (const segment of data[0]) {
        if (Array.isArray(segment) && segment[0]) {
          translated += segment[0]
        }
      }
    }

    const detectedSourceLang = data?.[2] as string | undefined

    logger.debug('Google translate result:', { translated: translated.slice(0, 50) })

    return {
      text: translated,
      detectedSourceLang,
      provider: 'google',
      durationMs: Math.round(performance.now() - start),
    }
  }
}
