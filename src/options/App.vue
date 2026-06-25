<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { sendMessage } from '@/core/messaging'
import { ALL_PROVIDERS, PROVIDER_META } from '@/providers'
import { LANGUAGES, TARGET_LANGUAGES } from '@/utils/languages'
import { PRESET_DOMAINS } from '@/glossary/presets'
import type {
  AppSettings,
  ProviderType,
  GlossaryEntry,
} from '@/types'

// ── State ───────────────────────────────────────────────────

const settings = ref<AppSettings | null>(null)
const activeTab = ref<ProviderType>('google')
const glossaryEntries = ref<GlossaryEntry[]>([])
const glossaryFilter = ref('all')
const toast = ref('')
const testResult = ref<{ success: boolean; text: string } | null>(null)
const isTesting = ref(false)
const isSaving = ref(false)
const importInput = ref<HTMLInputElement | null>(null)

const newEntry = reactive({
  source: '',
  target: '',
  domain: 'tech',
})

// ── Lifecycle ───────────────────────────────────────────────

onMounted(async () => {
  await loadSettings()
  await loadGlossary()
})

async function loadSettings() {
  const resp = await sendMessage('getSettings')
  if (resp.success && resp.data) {
    settings.value = resp.data as AppSettings
    activeTab.value = settings.value.activeProvider
  }
}

async function loadGlossary() {
  const resp = await sendMessage('getGlossary')
  if (resp.success && resp.data) {
    glossaryEntries.value = (resp.data as any).entries
  }
}

// ── Settings Actions ────────────────────────────────────────

async function saveSettings() {
  if (!settings.value) return
  isSaving.value = true
  const resp = await sendMessage('saveSettings', settings.value)
  isSaving.value = false
  if (resp.success) {
    showToast('Settings saved')
  } else {
    showToast('Failed to save: ' + resp.error)
  }
}

async function setActiveProvider(type: ProviderType) {
  if (!settings.value) return
  activeTab.value = type
  settings.value.activeProvider = type
  await saveSettings()
}

// ── Provider Test ───────────────────────────────────────────

async function testProvider() {
  if (!settings.value) return
  // Save first to ensure the test uses current config
  await saveSettings()

  isTesting.value = true
  testResult.value = null

  const resp = await sendMessage('testProvider', activeTab.value)
  isTesting.value = false

  if (resp.success && resp.data) {
    const data = resp.data as { text: string; durationMs: number }
    testResult.value = {
      success: true,
      text: `✓ Result: "${data.text}" (${data.durationMs}ms)`,
    }
  } else {
    testResult.value = { success: false, text: `✗ ${resp.error}` }
  }
}

// ── Glossary Actions ────────────────────────────────────────

async function addGlossaryEntry() {
  if (!newEntry.source || !newEntry.target) return
  await sendMessage('saveGlossaryEntry', {
    source: newEntry.source,
    target: newEntry.target,
    domain: newEntry.domain,
    enabled: true,
  })
  newEntry.source = ''
  newEntry.target = ''
  await loadGlossary()
  showToast('Term added')
}

async function deleteEntry(id: string) {
  await sendMessage('deleteGlossaryEntry', id)
  await loadGlossary()
  showToast('Term deleted')
}

async function toggleEntry(entry: GlossaryEntry) {
  await sendMessage('saveGlossaryEntry', {
    ...entry,
    enabled: !entry.enabled,
  })
  await loadGlossary()
}

function exportGlossary() {
  const data = JSON.stringify(glossaryEntries.value, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'glossary-export.json'
  a.click()
  URL.revokeObjectURL(url)
}

async function importGlossary(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const text = await file.text()
  try {
    const entries = JSON.parse(text)
    const resp = await sendMessage('importGlossary', entries)
    if (resp.success) {
      await loadGlossary()
      showToast(`Imported ${(resp.data as any)?.added || 0} terms`)
    }
  } catch {
    showToast('Invalid JSON file')
  }
}

// ── Cache Actions ───────────────────────────────────────────

async function clearCache() {
  const resp = await sendMessage('clearCache')
  if (resp.success) {
    showToast(`Cache cleared (${(resp.data as any)?.count || 0} entries)`)
  }
}

// ── Helpers ─────────────────────────────────────────────────

const filteredEntries = computed(() => {
  if (glossaryFilter.value === 'all') return glossaryEntries.value
  return glossaryEntries.value.filter((e) => e.domain === glossaryFilter.value)
})

const activeProviderMeta = computed(() => PROVIDER_META[activeTab.value])

function showToast(msg: string) {
  toast.value = msg
  setTimeout(() => (toast.value = ''), 2500)
}

function getDomainColor(domainId: string): string {
  return PRESET_DOMAINS.find((d) => d.id === domainId)?.color || '#64748b'
}

function getDomainName(domainId: string): string {
  return PRESET_DOMAINS.find((d) => d.id === domainId)?.name || domainId
}
</script>

<template>
  <div class="options-container" v-if="settings">
    <!-- Header -->
    <div class="options-header">
      <h1>Web Translator Settings</h1>
      <p>Configure translation providers, glossary, and preferences.</p>
    </div>

    <!-- Provider Configuration -->
    <div class="card">
      <div class="card-header">
        <h2>Translation Provider</h2>
      </div>

      <!-- Provider Tabs -->
      <div class="provider-tabs">
        <button
          v-for="p in ALL_PROVIDERS"
          :key="p.type"
          class="provider-tab"
          :class="{ active: activeTab === p.type }"
          @click="setActiveProvider(p.type)"
        >
          {{ p.displayName }}
        </button>
      </div>

      <p style="font-size:13px;color:#64748b;margin-bottom:16px;">
        {{ activeProviderMeta?.description }}
      </p>

      <!-- API Key -->
      <div class="form-group" v-if="PROVIDER_META[activeTab].requiresApiKey">
        <label>API Key</label>
        <input
          type="password"
          class="form-control"
          v-model="settings.providers[activeTab].apiKey"
          placeholder="Enter your API key"
        />
        <div class="hint">Your key is stored locally and never sent to any server except the provider.</div>
      </div>

      <!-- API Endpoint -->
      <div class="form-group" v-if="PROVIDER_META[activeTab].requiresEndpoint">
        <label>API Endpoint</label>
        <input
          type="text"
          class="form-control"
          v-model="settings.providers[activeTab].apiEndpoint"
          placeholder="https://api.example.com/v1/..."
        />
      </div>

      <!-- Model -->
      <div class="form-group" v-if="PROVIDER_META[activeTab].supportsModel">
        <label>Model</label>
        <input
          type="text"
          class="form-control"
          v-model="settings.providers[activeTab].model"
          placeholder="e.g. gpt-4o-mini"
        />
      </div>

      <!-- Prompt Template -->
      <div class="form-group" v-if="PROVIDER_META[activeTab].supportsPrompt">
        <label>Prompt Template</label>
        <textarea
          class="form-control"
          v-model="settings.providers[activeTab].promptTemplate"
          rows="6"
        ></textarea>
        <div class="hint">
          Variables: &#123;&#123;sourceLang&#125;&#125;, &#123;&#123;targetLang&#125;&#125;, &#123;&#123;glossarySection&#125;&#125;, &#123;&#123;text&#125;&#125;
        </div>
      </div>

      <!-- Test & Save -->
      <div class="btn-row">
        <button class="btn btn-primary" @click="testProvider" :disabled="isTesting">
          {{ isTesting ? 'Testing...' : 'Test Translation' }}
        </button>
        <button class="btn" @click="saveSettings" :disabled="isSaving">Save</button>
      </div>

      <div v-if="testResult" class="test-result" :class="testResult.success ? 'success' : 'error'">
        {{ testResult.text }}
      </div>
    </div>

    <!-- Language Settings -->
    <div class="card">
      <div class="card-header">
        <h2>Language Settings</h2>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label>Source Language</label>
          <select class="form-control" v-model="settings.sourceLang">
            <option v-for="lang in LANGUAGES" :key="lang.code" :value="lang.code">
              {{ lang.name }} ({{ lang.nativeName }})
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>Target Language</label>
          <select class="form-control" v-model="settings.targetLang">
            <option v-for="lang in TARGET_LANGUAGES" :key="lang.code" :value="lang.code">
              {{ lang.name }} ({{ lang.nativeName }})
            </option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label>Translation Mode</label>
        <select class="form-control" v-model="settings.translationMode">
          <option value="selection">Selection Only — translate selected text</option>
          <option value="hover">Hover — translate on hover</option>
          <option value="page">Full Page — translate entire page</option>
        </select>
      </div>

      <div class="btn-row">
        <button class="btn btn-primary" @click="saveSettings">Save</button>
      </div>
    </div>

    <!-- Glossary / Domain Optimization -->
    <div class="card">
      <div class="card-header">
        <h2>Domain Glossary</h2>
        <span class="badge" :class="settings.glossary.mode === 'off' ? 'badge-api' : 'badge-llm'">
          {{ settings.glossary.mode === 'off' ? 'Disabled' : 'Active' }}
        </span>
      </div>

      <p style="font-size:13px;color:#64748b;margin-bottom:16px;">
        Custom domain-specific term mappings for translation optimization.
        The glossary ensures consistent terminology across translations.
      </p>

      <!-- Glossary Mode -->
      <div class="form-group">
        <label>Optimization Mode</label>
        <select class="form-control" v-model="settings.glossary.mode">
          <option value="off">Disabled — no glossary optimization</option>
          <option value="replace">Pre-replace — substitute terms before translation (best for traditional APIs)</option>
          <option value="prompt">LLM Prompt Injection — inject glossary into prompt (best for LLMs)</option>
          <option value="post">Post-process — replace terms in result (universal fallback)</option>
        </select>
        <div class="hint">
          Pre-replace works with all providers. Prompt injection is most accurate but only works with LLMs.
        </div>
      </div>

      <!-- Glossary Table -->
      <div class="glossary-toolbar">
        <select v-model="glossaryFilter">
          <option value="all">All Domains</option>
          <option v-for="d in PRESET_DOMAINS" :key="d.id" :value="d.id">{{ d.name }}</option>
        </select>
        <button class="btn btn-sm" @click="importInput?.click()">Import</button>
        <button class="btn btn-sm" @click="exportGlossary">Export</button>
        <input
          ref="importInput"
          type="file"
          accept=".json"
          style="display:none"
          @change="importGlossary"
        />
      </div>

      <!-- Add New Entry -->
      <div class="form-row" style="margin-bottom:16px;">
        <div class="form-group">
          <input class="form-control" v-model="newEntry.source" placeholder="Source term" />
        </div>
        <div class="form-group">
          <input class="form-control" v-model="newEntry.target" placeholder="Target translation" />
        </div>
        <div class="form-group" style="flex:0.5;">
          <select class="form-control" v-model="newEntry.domain">
            <option v-for="d in PRESET_DOMAINS" :key="d.id" :value="d.id">{{ d.name }}</option>
          </select>
        </div>
        <div class="form-group" style="flex:0.3;">
          <button class="btn btn-primary" @click="addGlossaryEntry" style="width:100%;">Add</button>
        </div>
      </div>

      <!-- Entries Table -->
      <table class="glossary-table" v-if="filteredEntries.length > 0">
        <thead>
          <tr>
            <th>Source</th>
            <th>Target</th>
            <th>Domain</th>
            <th>Enabled</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in filteredEntries.slice(0, 100)" :key="entry.id">
            <td>{{ entry.source }}</td>
            <td>{{ entry.target }}</td>
            <td>
              <span class="domain-tag" :style="{ background: getDomainColor(entry.domain) + '20', color: getDomainColor(entry.domain) }">
                {{ getDomainName(entry.domain) }}
              </span>
            </td>
            <td>
              <label class="toggle">
                <input type="checkbox" :checked="entry.enabled" @change="toggleEntry(entry)" />
                <span class="slider"></span>
              </label>
            </td>
            <td>
              <button class="btn btn-sm btn-danger" @click="deleteEntry(entry.id)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-else style="text-align:center;color:#94a3b8;padding:20px;">
        No glossary entries. Add terms above or import a JSON file.
      </p>
      <p v-if="filteredEntries.length > 100" style="text-align:center;color:#94a3b8;font-size:12px;margin-top:8px;">
        Showing first 100 of {{ filteredEntries.length }} entries. Use export to view all.
      </p>
    </div>

    <!-- Cache & Advanced -->
    <div class="card">
      <div class="card-header">
        <h2>Cache & Advanced</h2>
      </div>

      <div class="toggle-row" style="margin-bottom:16px;">
        <div>
          <label style="font-weight:500;color:#475569;">Enable Translation Cache</label>
          <div class="hint">Cache translations for 7 days to speed up repeated translations.</div>
        </div>
        <label class="toggle">
          <input type="checkbox" v-model="settings.cacheEnabled" />
          <span class="slider"></span>
        </label>
      </div>

      <div class="btn-row">
        <button class="btn btn-danger" @click="clearCache">Clear Cache</button>
        <button class="btn btn-primary" @click="saveSettings">Save All Settings</button>
      </div>
    </div>
  </div>

  <!-- Toast -->
  <div class="toast" v-if="toast">{{ toast }}</div>
</template>
