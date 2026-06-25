/**
 * OpenAI provider — uses any OpenAI-compatible chat completion endpoint.
 *
 * Supports custom base URLs (Azure, local LLMs, OpenRouter, etc.) by
 * overriding apiEndpoint in ProviderConfig.
 *
 * Glossary optimization is done via prompt injection: a glossary section
 * is inserted into the system/user prompt to guide the LLM to use the
 * correct domain-specific terminology.
 */
import { BaseProvider } from './base'
import type { TranslateRequest, TranslateResult } from '@/types'
import { getLanguageName } from '@/utils/languages'
import { DEFAULT_PROMPT_TEMPLATE } from '@/types'
import { logger } from '@/utils/logger'

export class OpenAIProvider extends BaseProvider {
  readonly type = 'openai'
  readonly displayName = 'OpenAI / Compatible LLM'
  readonly isLLM = true

  private get endpoint(): string {
    return this.config.apiEndpoint || 'https://api.openai.com/v1/chat/completions'
  }

  async translate(request: TranslateRequest): Promise<TranslateResult> {
    const start = performance.now()
    const { text, sourceLang, targetLang, glossaryHints } = request

    const sourceLangName =
      sourceLang === 'auto' ? 'the source language (auto-detect)' : getLanguageName(sourceLang)
    const targetLangName = getLanguageName(targetLang)

    // Build prompt from template
    const template = this.config.promptTemplate || DEFAULT_PROMPT_TEMPLATE
    const glossarySection = this.buildGlossarySection(glossaryHints)

    const prompt = template
      .replace(/\{\{sourceLang\}\}/g, sourceLangName)
      .replace(/\{\{targetLang\}\}/g, targetLangName)
      .replace(/\{\{glossarySection\}\}/g, glossarySection)
      .replace(/\{\{text\}\}/g, text)

    logger.debug('OpenAI translate request:', {
      model: this.config.model,
      promptLen: prompt.length,
    })

    const body = {
      model: this.config.model || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a professional, accurate translator. Follow glossary instructions precisely.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
    }

    const resp = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '')
      throw new Error(`OpenAI API error: ${resp.status} ${resp.statusText} — ${errBody}`)
    }

    const data = await resp.json()
    const translated = data?.choices?.[0]?.message?.content?.trim() ?? ''

    logger.debug('OpenAI translate result:', { translated: translated.slice(0, 50) })

    return {
      text: translated,
      provider: 'openai',
      durationMs: Math.round(performance.now() - start),
    }
  }
}
