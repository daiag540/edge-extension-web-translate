/**
 * Anthropic Claude provider — uses the Messages API.
 * https://docs.anthropic.com/en/api/messages
 *
 * Glossary optimization is done via prompt injection, same as OpenAI.
 */
import { BaseProvider } from './base'
import type { TranslateRequest, TranslateResult } from '@/types'
import { getLanguageName } from '@/utils/languages'
import { DEFAULT_PROMPT_TEMPLATE } from '@/types'
import { logger } from '@/utils/logger'

const CLAUDE_API_VERSION = '2023-06-01'

export class ClaudeProvider extends BaseProvider {
  readonly type = 'claude'
  readonly displayName = 'Anthropic Claude'
  readonly isLLM = true

  private get endpoint(): string {
    return this.config.apiEndpoint || 'https://api.anthropic.com/v1/messages'
  }

  async translate(request: TranslateRequest): Promise<TranslateResult> {
    const start = performance.now()
    const { text, sourceLang, targetLang, glossaryHints } = request

    const sourceLangName =
      sourceLang === 'auto' ? 'the source language (auto-detect)' : getLanguageName(sourceLang)
    const targetLangName = getLanguageName(targetLang)

    const template = this.config.promptTemplate || DEFAULT_PROMPT_TEMPLATE
    const glossarySection = this.buildGlossarySection(glossaryHints)

    const prompt = template
      .replace(/\{\{sourceLang\}\}/g, sourceLangName)
      .replace(/\{\{targetLang\}\}/g, targetLangName)
      .replace(/\{\{glossarySection\}\}/g, glossarySection)
      .replace(/\{\{text\}\}/g, text)

    logger.debug('Claude translate request:', {
      model: this.config.model,
      promptLen: prompt.length,
    })

    const body = {
      model: this.config.model || 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: 'You are a professional, accurate translator. Follow glossary instructions precisely.',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    }

    const resp = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'x-api-key': this.config.apiKey,
        'anthropic-version': CLAUDE_API_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '')
      throw new Error(`Claude API error: ${resp.status} ${resp.statusText} — ${errBody}`)
    }

    const data = await resp.json()
    const translated = data?.content?.[0]?.text?.trim() ?? ''

    logger.debug('Claude translate result:', { translated: translated.slice(0, 50) })

    return {
      text: translated,
      provider: 'claude',
      durationMs: Math.round(performance.now() - start),
    }
  }
}
