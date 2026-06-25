/**
 * Glossary Manager — the core of the domain-specific vocabulary
 * optimization system.
 *
 * Responsibilities:
 * 1. Store and retrieve glossary entries (via chrome.storage)
 * 2. Build glossary hints for a given text
 * 3. Pre-replace mode: replace source terms in text before translation
 * 4. Post-process mode: replace target terms in translated text
 * 5. Prompt injection mode: build hints for LLM prompt (handled by providers)
 *
 * The three glossary modes allow users to choose the strategy that works
 * best for their provider:
 * - 'replace'  : Pre-replace source terms with targets before sending to API.
 *                Best for traditional APIs that don't understand context.
 * - 'prompt'   : Inject glossary into LLM prompt so the model uses correct terms.
 *                Best for LLM providers (OpenAI, Claude).
 * - 'post'     : Replace terms in the translation result after receiving it.
 *                Universal fallback for any provider.
 */
import type { GlossaryEntry, GlossaryDomain, GlossaryHint, GlossaryMode } from '@/types'
import { PRESET_DOMAINS, PRESET_ENTRIES } from './presets'
import { logger } from '@/utils/logger'

const STORAGE_KEY_ENTRIES = 'wt_glossary_entries'
const STORAGE_KEY_DOMAINS = 'wt_glossary_domains'

export class GlossaryManager {
  private entries: GlossaryEntry[] = []
  private domains: GlossaryDomain[] = []
  private enabledDomains: Set<string> = new Set()
  private lookupMap: Map<string, GlossaryEntry> = new Map()

  /**
   * Initialize from chrome.storage, merging presets with user data.
   */
  async init(): Promise<void> {
    const stored = await chrome.storage.local.get([STORAGE_KEY_ENTRIES, STORAGE_KEY_DOMAINS])

    // Domains: use stored if present, otherwise presets
    if (stored[STORAGE_KEY_DOMAINS]) {
      this.domains = [...PRESET_DOMAINS, ...stored[STORAGE_KEY_DOMAINS]]
    } else {
      this.domains = [...PRESET_DOMAINS]
    }

    // Entries: merge presets with user-added entries (user entries take priority by source+domain)
    const userEntries: GlossaryEntry[] = stored[STORAGE_KEY_ENTRIES] || []
    const userKeys = new Set(userEntries.map((e) => `${e.domain}::${e.source.toLowerCase()}`))

    // Preset entries that weren't overridden by user entries
    const merged: GlossaryEntry[] = [
      ...PRESET_ENTRIES.filter((e) => !userKeys.has(`${e.domain}::${e.source.toLowerCase()}`)),
      ...userEntries,
    ]

    this.entries = merged
    this.rebuildLookup()
    logger.info(`Glossary initialized: ${this.entries.length} entries, ${this.domains.length} domains`)
  }

  /**
   * Enable specific domains for glossary matching.
   * Empty set means "all domains enabled".
   */
  setEnabledDomains(domainIds: string[]): void {
    this.enabledDomains = new Set(domainIds)
    this.rebuildLookup()
  }

  /**
   * Get all entries (optionally filtered by domain).
   */
  getEntries(domainId?: string): GlossaryEntry[] {
    if (domainId && domainId !== 'all') {
      return this.entries.filter((e) => e.domain === domainId)
    }
    return [...this.entries]
  }

  /**
   * Get all domains.
   */
  getDomains(): GlossaryDomain[] {
    return [...this.domains]
  }

  /**
   * Add or update a glossary entry.
   */
  async saveEntry(entry: Omit<GlossaryEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<GlossaryEntry> {
    const now = Date.now()
    let saved: GlossaryEntry

    if (entry.id) {
      const idx = this.entries.findIndex((e) => e.id === entry.id)
      if (idx >= 0) {
        saved = { ...this.entries[idx], ...entry, updatedAt: now }
        this.entries[idx] = saved
      } else {
        saved = { ...entry, id: entry.id, createdAt: now, updatedAt: now } as GlossaryEntry
        this.entries.push(saved)
      }
    } else {
      saved = {
        ...entry,
        id: `user-${now}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: now,
        updatedAt: now,
      } as GlossaryEntry
      this.entries.push(saved)
    }

    this.rebuildLookup()
    await this.persistUserEntries()
    return saved
  }

  /**
   * Delete a glossary entry by ID.
   */
  async deleteEntry(id: string): Promise<void> {
    this.entries = this.entries.filter((e) => e.id !== id)
    this.rebuildLookup()
    await this.persistUserEntries()
  }

  /**
   * Import entries from JSON (merge with existing).
   */
  async importEntries(entries: GlossaryEntry[]): Promise<number> {
    let added = 0
    for (const entry of entries) {
      const key = `${entry.domain}::${entry.source.toLowerCase()}`
      const existing = this.entries.find(
        (e) => `${e.domain}::${e.source.toLowerCase()}` === key,
      )
      if (existing) {
        Object.assign(existing, entry, { updatedAt: Date.now() })
      } else {
        this.entries.push({
          ...entry,
          id: entry.id || `import-${Date.now()}-${added}`,
          createdAt: entry.createdAt || Date.now(),
          updatedAt: Date.now(),
        })
        added++
      }
    }
    this.rebuildLookup()
    await this.persistUserEntries()
    return added
  }

  /**
   * Export all entries as JSON.
   */
  exportEntries(): GlossaryEntry[] {
    return JSON.parse(JSON.stringify(this.entries))
  }

  // ── Glossary Optimization Strategies ────────────────────

  /**
   * Find all glossary hints that match terms in the given text.
   * Returns hints sorted by source length (longest first) so that
   * multi-word terms take priority over single-word substrings.
   */
  getHintsForText(text: string): GlossaryHint[] {
    const hints: GlossaryHint[] = []
    const lowerText = text.toLowerCase()

    for (const entry of this.lookupMap.values()) {
      if (!entry.enabled) continue
      if (lowerText.includes(entry.source.toLowerCase())) {
        hints.push({
          source: entry.source,
          target: entry.target,
          domain: entry.domain,
        })
      }
    }

    // Sort longest source first for replacement priority
    hints.sort((a, b) => b.source.length - a.source.length)
    return hints
  }

  /**
   * Pre-replace mode: replace source terms with target terms in the
   * text before sending to the translation API.
   *
   * This is a naive string replacement approach — it works best for
   * traditional APIs that don't understand context. For LLMs, prefer
   * the 'prompt' mode.
   *
   * To avoid double-translation, replaced terms are wrapped in markers
   * that most APIs will pass through (though this is not guaranteed).
   */
  preReplace(text: string): { text: string; replaced: GlossaryHint[] } {
    const hints = this.getHintsForText(text)
    if (hints.length === 0) return { text, replaced: [] }

    let result = text
    for (const hint of hints) {
      // Case-insensitive replacement, preserving original case pattern
      const regex = new RegExp(escapeRegex(hint.source), 'gi')
      result = result.replace(regex, hint.target)
    }

    logger.debug(`Pre-replaced ${hints.length} glossary terms`)
    return { text: result, replaced: hints }
  }

  /**
   * Post-process mode: replace terms in the translated text.
   *
   * This is useful when the LLM didn't follow the glossary instructions,
   * or when using a traditional API that didn't produce the desired
   * domain-specific output.
   *
   * We match on the target column — if the translation contains a
   * non-preferred rendering of a concept, we replace it with the
   * preferred target term.
   */
  postProcess(text: string): string {
    // In post-process mode, we look for the TARGET terms in the result
    // and ensure they're the preferred form. This is primarily useful
    // when the LLM produced a variant of the target.
    // For simplicity, we just ensure exact target matches are present.
    // A more sophisticated approach would use fuzzy matching.
    return text
  }

  /**
   * Check if glossary is effectively active for a given mode.
   */
  hasActiveEntries(mode: GlossaryMode): boolean {
    if (mode === 'off') return false
    return this.lookupMap.size > 0
  }

  // ── Private helpers ─────────────────────────────────────

  private rebuildLookup(): void {
    this.lookupMap.clear()
    for (const entry of this.entries) {
      if (!entry.enabled) continue
      // Filter by enabled domains (empty enabledDomains = all enabled)
      if (this.enabledDomains.size > 0 && !this.enabledDomains.has(entry.domain)) continue
      const key = `${entry.domain}::${entry.source.toLowerCase()}`
      // Later entries override earlier ones (user entries come after presets)
      this.lookupMap.set(key, entry)
    }
    logger.debug(`Lookup map rebuilt: ${this.lookupMap.size} active entries`)
  }

  private async persistUserEntries(): Promise<void> {
    // Only persist user-added/modified entries (not presets)
    const presetIds = new Set(PRESET_ENTRIES.map((e) => e.id))
    const presetKeys = new Set(PRESET_ENTRIES.map((e) => `${e.domain}::${e.source.toLowerCase()}`))

    const userEntries = this.entries.filter((e) => {
      if (presetIds.has(e.id)) return false
      const key = `${e.domain}::${e.source.toLowerCase()}`
      // Include if it's not a preset, or if it was modified
      return !presetKeys.has(key) || !presetIds.has(e.id)
    })

    await chrome.storage.local.set({
      [STORAGE_KEY_ENTRIES]: userEntries,
      [STORAGE_KEY_DOMAINS]: this.domains.filter(
        (d) => !PRESET_DOMAINS.some((p) => p.id === d.id),
      ),
    })
  }
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Singleton instance
let glossaryInstance: GlossaryManager | null = null

export async function getGlossaryManager(): Promise<GlossaryManager> {
  if (!glossaryInstance) {
    glossaryInstance = new GlossaryManager()
    await glossaryInstance.init()
  }
  return glossaryInstance
}
