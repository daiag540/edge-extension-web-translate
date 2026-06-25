<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { sendMessage } from '@/core/messaging'
import { LANGUAGES, TARGET_LANGUAGES } from '@/utils/languages'
import { ALL_PROVIDERS } from '@/providers'
import type { AppSettings, TranslateResult } from '@/types'

const inputText = ref('')
const resultText = ref('')
const isLoading = ref(false)
const error = ref('')
const settings = ref<AppSettings | null>(null)
const lastResult = ref<TranslateResult | null>(null)

onMounted(async () => {
  const response = await sendMessage('getSettings')
  if (response.success && response.data) {
    settings.value = response.data as AppSettings
  }
})

async function doTranslate() {
  if (!inputText.value.trim()) return
  isLoading.value = true
  error.value = ''
  resultText.value = ''

  const response = await sendMessage('translate', { text: inputText.value })
  isLoading.value = false

  if (response.success && response.data) {
    lastResult.value = response.data as TranslateResult
    resultText.value = lastResult.value.text
  } else {
    error.value = response.error || 'Translation failed'
  }
}

async function translatePage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id) {
    await chrome.tabs.sendMessage(tab.id, { action: 'translate', payload: { mode: 'page' } })
    window.close()
  }
}

async function saveLangSettings() {
  if (settings.value) {
    await sendMessage('saveSettings', settings.value)
  }
}

async function restorePage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id) {
    await chrome.tabs.sendMessage(tab.id, { action: 'restoreOriginal' })
  }
}

function openOptions() {
  chrome.runtime.openOptionsPage()
}

function copyResult() {
  if (resultText.value) {
    navigator.clipboard.writeText(resultText.value)
  }
}

const activeProviderName = computed(() => {
  if (!settings.value) return ''
  const p = ALL_PROVIDERS.find((p) => p.type === settings.value!.activeProvider)
  return p?.displayName || settings.value.activeProvider
})
</script>

<template>
  <div class="popup-container">
    <div class="popup-header">
      <div style="display:flex;align-items:center;gap:8px;">
        <div class="icon">T</div>
        <h1>Web Translator</h1>
      </div>
      <span class="settings-link" @click="openOptions">Settings</span>
    </div>

    <!-- Quick Actions -->
    <div class="quick-actions">
      <div class="quick-action" @click="translatePage">
        Translate Page
      </div>
      <div class="quick-action" @click="restorePage">
        Restore Original
      </div>
    </div>

    <!-- Language Selection -->
    <div class="lang-bar" v-if="settings">
      <select v-model="settings.sourceLang" @change="saveLangSettings">
        <option v-for="lang in LANGUAGES" :key="lang.code" :value="lang.code">
          {{ lang.nativeName }}
        </option>
      </select>
      <span class="arrow">→</span>
      <select v-model="settings.targetLang" @change="saveLangSettings">
        <option v-for="lang in TARGET_LANGUAGES" :key="lang.code" :value="lang.code">
          {{ lang.nativeName }}
        </option>
      </select>
    </div>

    <!-- Translation Box -->
    <div class="translate-box">
      <textarea
        v-model="inputText"
        placeholder="Enter text to translate..."
        @keydown.ctrl.enter="doTranslate"
      ></textarea>

      <div v-if="error" class="error-msg">{{ error }}</div>

      <div v-if="resultText" class="result" @click="copyResult" style="cursor:pointer;">
        {{ resultText }}
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="btn-row">
      <button class="btn btn-primary" @click="doTranslate" :disabled="isLoading || !inputText.trim()">
        <span v-if="isLoading" class="spinner"></span>
        {{ isLoading ? 'Translating...' : 'Translate' }}
      </button>
      <button v-if="resultText" class="btn" @click="copyResult">Copy</button>
    </div>
  </div>

  <div class="popup-footer" v-if="settings">
    <span class="provider-badge" :class="{ cached: lastResult?.cached }">
      {{ lastResult?.cached ? activeProviderName + ' · Cached' : activeProviderName }}
    </span>
    <span class="settings-link" @click="openOptions">⚙ Options</span>
  </div>
</template>
