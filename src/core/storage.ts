/**
 * Settings storage — manages app settings in chrome.storage.sync
 * (synced across devices) with fallback to local storage.
 */
import type { AppSettings, ProviderConfig, ProviderType } from '@/types'
import { DEFAULT_SETTINGS } from '@/types'
import { logger } from '@/utils/logger'

const SETTINGS_KEY = 'wt_settings'

/**
 * Deep-merge user settings with defaults so new fields are always present.
 */
function mergeSettings(stored: Partial<AppSettings> | undefined): AppSettings {
  if (!stored) return { ...DEFAULT_SETTINGS }

  const merged: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...stored,
    providers: { ...DEFAULT_SETTINGS.providers },
    glossary: { ...DEFAULT_SETTINGS.glossary },
  }

  // Deep-merge provider configs
  for (const key of Object.keys(DEFAULT_SETTINGS.providers) as ProviderType[]) {
    merged.providers[key] = {
      ...DEFAULT_SETTINGS.providers[key],
      ...(stored.providers?.[key] || {}),
    }
  }

  // Deep-merge glossary config
  if (stored.glossary) {
    merged.glossary = {
      ...DEFAULT_SETTINGS.glossary,
      ...stored.glossary,
    }
  }

  return merged
}

export class SettingsStore {
  private settings: AppSettings = { ...DEFAULT_SETTINGS }
  private loaded = false

  async load(): Promise<AppSettings> {
    if (this.loaded) return this.settings

    // Try sync storage first, fall back to local
    let stored: Partial<AppSettings> | undefined
    try {
      const syncResult = await chrome.storage.sync.get(SETTINGS_KEY)
      stored = syncResult[SETTINGS_KEY] as Partial<AppSettings> | undefined
    } catch {
      // sync may not be available in all contexts
    }

    if (!stored) {
      const localResult = await chrome.storage.local.get(SETTINGS_KEY)
      stored = localResult[SETTINGS_KEY] as Partial<AppSettings> | undefined
    }

    this.settings = mergeSettings(stored)
    this.loaded = true
    logger.info('Settings loaded:', { activeProvider: this.settings.activeProvider })
    return this.settings
  }

  async save(settings: Partial<AppSettings>): Promise<AppSettings> {
    this.settings = { ...this.settings, ...settings }
    this.loaded = true

    try {
      await chrome.storage.sync.set({ [SETTINGS_KEY]: this.settings })
    } catch {
      await chrome.storage.local.set({ [SETTINGS_KEY]: this.settings })
    }

    logger.info('Settings saved')
    return this.settings
  }

  get(): AppSettings {
    return this.settings
  }

  getActiveProviderConfig(): ProviderConfig {
    return this.settings.providers[this.settings.activeProvider]
  }

  async updateProviderConfig(type: ProviderType, config: Partial<ProviderConfig>): Promise<void> {
    this.settings.providers[type] = {
      ...this.settings.providers[type],
      ...config,
    }
    await this.save({})
  }
}

export const settingsStore = new SettingsStore()
