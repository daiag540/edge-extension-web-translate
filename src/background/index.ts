/**
 * Background service worker — the central hub of the extension.
 *
 * Responsibilities:
 * - Initialize settings and glossary on startup
 * - Register context menu items
 * - Handle translation messages from content scripts and popup
 * - Manage translation cache lifecycle
 * - Coordinate full-page translation
 */
import { settingsStore } from '@/core/storage'
import { translator } from '@/core/translator'
import { translationCache } from '@/core/cache'
import { getGlossaryManager } from '@/glossary/manager'
import { startMessageListener, registerHandler, sendMessageToTab } from '@/core/messaging'
import { logger } from '@/utils/logger'
import type { AppSettings, GlossaryEntry, TranslateResult } from '@/types'

// ── Initialization ──────────────────────────────────────────

async function init(): Promise<void> {
  logger.info('Background service worker starting...')

  await settingsStore.load()
  await getGlossaryManager()

  setupContextMenu()
  startMessageListener()
  registerMessageHandlers()

  // Schedule cache eviction every 6 hours
  setInterval(
    () => {
      translationCache.evictExpired().catch((err) => logger.error('Cache eviction failed:', err))
    },
    6 * 60 * 60 * 1000,
  )

  // Run eviction on startup
  translationCache.evictExpired().catch(() => {})

  logger.info('Background service worker ready')
}

// ── Context Menu ────────────────────────────────────────────

function setupContextMenu(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'wt-translate-selection',
      title: chrome.i18n.getMessage('translateSelection') || 'Translate Selection',
      contexts: ['selection'],
    })
    chrome.contextMenus.create({
      id: 'wt-translate-page',
      title: chrome.i18n.getMessage('translatePage') || 'Translate Page',
      contexts: ['page'],
    })
    chrome.contextMenus.create({
      id: 'wt-restore-original',
      title: chrome.i18n.getMessage('restoreOriginal') || 'Restore Original',
      contexts: ['page'],
    })
  })
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return

  switch (info.menuItemId) {
    case 'wt-translate-selection':
      await sendMessageToTab(tab.id, 'translate', {
        text: info.selectionText,
        mode: 'selection',
      })
      break
    case 'wt-translate-page':
      await sendMessageToTab(tab.id, 'translate', { mode: 'page' })
      break
    case 'wt-restore-original':
      await sendMessageToTab(tab.id, 'restoreOriginal', {})
      break
  }
})

// ── Message Handlers ────────────────────────────────────────

function registerMessageHandlers(): void {
  registerHandler<TranslateResult>('translate', async (payload) => {
    if (!payload || typeof payload !== 'object') {
      return { success: false, error: 'Invalid payload' }
    }
    const { text } = payload as { text: string; mode?: string }
    if (!text) {
      return { success: false, error: 'No text provided' }
    }
    const result = await translator.translate(text)
    return { success: true, data: result }
  })

  registerHandler<TranslateResult[]>('translateBatch', async (payload) => {
    const texts = payload as string[]
    if (!Array.isArray(texts)) {
      return { success: false, error: 'Expected array of texts' }
    }
    const results = await translator.translateBatch(texts)
    return { success: true, data: results }
  })

  registerHandler<TranslateResult>('testProvider', async (payload) => {
    const providerType = payload as string
    const result = await translator.testProvider(providerType)
    return { success: true, data: result }
  })

  registerHandler<AppSettings>('getSettings', async () => {
    const settings = settingsStore.get()
    return { success: true, data: settings }
  })

  registerHandler<AppSettings>('saveSettings', async (payload) => {
    const partial = (payload || {}) as Partial<AppSettings>
    const settings = await settingsStore.save(partial)
    return { success: true, data: settings }
  })

  registerHandler<{ entries: GlossaryEntry[]; domains: Array<{ id: string; name: string; description?: string; color?: string }> }>(
    'getGlossary',
    async () => {
      const glossary = await getGlossaryManager()
      return {
        success: true,
        data: {
          entries: glossary.getEntries(),
          domains: glossary.getDomains(),
        },
      }
    },
  )

  registerHandler<GlossaryEntry>('saveGlossaryEntry', async (payload) => {
    const glossary = await getGlossaryManager()
    const saved = await glossary.saveEntry(payload as any)
    return { success: true, data: saved }
  })

  registerHandler<void>('deleteGlossaryEntry', async (payload) => {
    const glossary = await getGlossaryManager()
    await glossary.deleteEntry(payload as string)
    return { success: true }
  })

  registerHandler<{ added: number }>('importGlossary', async (payload) => {
    const glossary = await getGlossaryManager()
    const entries = (payload as GlossaryEntry[]) || []
    const added = await glossary.importEntries(entries)
    return { success: true, data: { added } }
  })

  registerHandler<GlossaryEntry[]>('exportGlossary', async () => {
    const glossary = await getGlossaryManager()
    const entries = glossary.exportEntries()
    return { success: true, data: entries }
  })

  registerHandler<{ count: number }>('clearCache', async () => {
    const count = await translationCache.clear()
    return { success: true, data: { count } }
  })
}

// ── Keyboard shortcut (optional) ────────────────────────────

chrome.commands?.onCommand.addListener(async (command) => {
  if (command === 'translate-selection') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tab?.id) {
      await sendMessageToTab(tab.id, 'translate', { mode: 'selection' })
    }
  }
})

// ── Lifecycle ───────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async (details) => {
  logger.info('Extension installed/updated:', details.reason)
  await init()
})

chrome.runtime.onStartup.addListener(async () => {
  await init()
})

// Also init on service worker wake
init().catch((err) => logger.error('Init failed:', err))
