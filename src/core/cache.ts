/**
 * Translation cache — stores results in chrome.storage.local with a
 * composite key of (provider, sourceLang, targetLang, textHash).
 *
 * Cache entries expire after CACHE_TTL_MS. The cache is bounded to
 * MAX_ENTRIES to prevent unbounded storage growth.
 */
import { logger } from '@/utils/logger'

const CACHE_PREFIX = 'wt_cache_'
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const MAX_ENTRIES = 5000

interface CacheEntry {
  text: string
  provider: string
  timestamp: number
}

async function hashText(text: string): Promise<string> {
  // Simple hash for cache key (not cryptographic, just for uniqueness)
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash |= 0
  }
  return Math.abs(hash).toString(36)
}

function buildKey(provider: string, sourceLang: string, targetLang: string, hash: string): string {
  return `${CACHE_PREFIX}${provider}_${sourceLang}_${targetLang}_${hash}`
}

export class TranslationCache {
  /**
   * Get a cached translation if it exists and hasn't expired.
   */
  async get(
    text: string,
    provider: string,
    sourceLang: string,
    targetLang: string,
  ): Promise<string | null> {
    const hash = await hashText(text)
    const key = buildKey(provider, sourceLang, targetLang, hash)
    const result = await chrome.storage.local.get(key)
    const entry = result[key] as CacheEntry | undefined

    if (!entry) return null

    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
      await chrome.storage.local.remove(key)
      return null
    }

    logger.debug('Cache hit:', { provider, textLen: text.length })
    return entry.text
  }

  /**
   * Store a translation in the cache.
   */
  async set(
    text: string,
    translated: string,
    provider: string,
    sourceLang: string,
    targetLang: string,
  ): Promise<void> {
    const hash = await hashText(text)
    const key = buildKey(provider, sourceLang, targetLang, hash)
    const entry: CacheEntry = {
      text: translated,
      provider,
      timestamp: Date.now(),
    }
    await chrome.storage.local.set({ [key]: entry })
  }

  /**
   * Remove all cached translations.
   */
  async clear(): Promise<number> {
    const all = await chrome.storage.local.get(null)
    const keys = Object.keys(all).filter((k) => k.startsWith(CACHE_PREFIX))
    if (keys.length > 0) {
      await chrome.storage.local.remove(keys)
    }
    logger.info(`Cache cleared: ${keys.length} entries removed`)
    return keys.length
  }

  /**
   * Evict expired entries and enforce max size.
   * Called periodically by the background script.
   */
  async evictExpired(): Promise<void> {
    const all = await chrome.storage.local.get(null)
    const cacheEntries: Array<{ key: string; entry: CacheEntry }> = []

    for (const [key, value] of Object.entries(all)) {
      if (!key.startsWith(CACHE_PREFIX)) continue
      const entry = value as CacheEntry
      if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
        await chrome.storage.local.remove(key)
      } else {
        cacheEntries.push({ key, entry })
      }
    }

    // Enforce max size — remove oldest entries
    if (cacheEntries.length > MAX_ENTRIES) {
      cacheEntries.sort((a, b) => a.entry.timestamp - b.entry.timestamp)
      const toRemove = cacheEntries
        .slice(0, cacheEntries.length - MAX_ENTRIES)
        .map((e) => e.key)
      await chrome.storage.local.remove(toRemove)
      logger.debug(`Evicted ${toRemove.length} cache entries (size limit)`)
    }
  }
}

export const translationCache = new TranslationCache()
