/**
 * Content script — runs in the context of web pages.
 *
 * Responsibilities:
 * - Listen for translation requests from background/popup
 * - Show a floating translation panel near selected text
 * - Support full-page translation (replace text nodes with translations)
 * - Restore original text when requested
 *
 * The content script communicates with the background service worker
 * via chrome.runtime.sendMessage for all translation work.
 */
import { sendMessage } from '@/core/messaging'
import { logger } from '@/utils/logger'
import './content.css'

interface TranslatePanelPayload {
  text?: string
  mode?: 'selection' | 'hover' | 'page'
}

// ── Translation Panel ───────────────────────────────────────

let panel: HTMLElement | null = null
let panelShadow: ShadowRoot | null = null
let originalTextMap: Map<Element, { text: string; translated: boolean }> = new Map()

interface PendingRequest {
  text: string
  timestamp: number
}
let pendingRequest: PendingRequest | null = null

/**
 * Create the floating translation panel using Shadow DOM
 * to avoid style interference from the host page.
 */
function createPanel(): void {
  if (panel) return

  panel = document.createElement('div')
  panel.id = 'wt-translator-panel'
  panel.style.cssText = 'position:fixed;z-index:2147483647;display:none;'

  panelShadow = panel.attachShadow({ mode: 'closed' })
  panelShadow.innerHTML = `
    <style>
      :host {
        all: initial;
      }
      .wt-panel {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.12);
        max-width: 420px;
        min-width: 200px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 14px;
        color: #1e293b;
        overflow: hidden;
      }
      .wt-panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 12px;
        background: #f1f5f9;
        border-bottom: 1px solid #e2e8f0;
        font-size: 12px;
        color: #64748b;
      }
      .wt-panel-body {
        padding: 12px 16px;
        max-height: 300px;
        overflow-y: auto;
        line-height: 1.6;
      }
      .wt-panel-body.loading {
        color: #94a3b8;
        font-style: italic;
      }
      .wt-panel-body .wt-source {
        color: #64748b;
        font-size: 12px;
        margin-bottom: 8px;
        padding-bottom: 8px;
        border-bottom: 1px solid #f1f5f9;
      }
      .wt-panel-body .wt-result {
        color: #1e293b;
      }
      .wt-panel-footer {
        display: flex;
        gap: 8px;
        padding: 8px 12px;
        border-top: 1px solid #f1f5f9;
      }
      .wt-btn {
        padding: 4px 12px;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        background: white;
        color: #475569;
        font-size: 12px;
        cursor: pointer;
        transition: all 0.15s;
      }
      .wt-btn:hover {
        background: #f1f5f9;
        border-color: #cbd5e1;
      }
      .wt-btn-primary {
        background: #3b82f6;
        color: white;
        border-color: #3b82f6;
      }
      .wt-btn-primary:hover {
        background: #2563eb;
      }
      .wt-provider-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 10px;
        background: #e0e7ff;
        color: #4338ca;
        font-size: 11px;
        font-weight: 500;
      }
      .wt-provider-badge.cached {
        background: #d1fae5;
        color: #065f46;
      }
      .wt-spinner {
        display: inline-block;
        width: 14px;
        height: 14px;
        border: 2px solid #cbd5e1;
        border-top-color: #3b82f6;
        border-radius: 50%;
        animation: wt-spin 0.6s linear infinite;
        vertical-align: middle;
        margin-right: 6px;
      }
      @keyframes wt-spin { to { transform: rotate(360deg); } }
    </style>
    <div class="wt-panel">
      <div class="wt-panel-header">
        <span id="wt-badge" class="wt-provider-badge">Translating...</span>
        <span id="wt-close" style="cursor:pointer;color:#94a3b8;font-size:16px;line-height:1;">&times;</span>
      </div>
      <div class="wt-panel-body loading" id="wt-body">
        <span class="wt-spinner"></span>Translating...
      </div>
      <div class="wt-panel-footer" id="wt-footer" style="display:none;">
        <button class="wt-btn" id="wt-copy">Copy</button>
        <button class="wt-btn" id="wt-close-btn">Close</button>
      </div>
    </div>
  `

  document.body.appendChild(panel)

  // Wire up close buttons
  const closeEl = panelShadow.getElementById('wt-close')
  const closeBtn = panelShadow.getElementById('wt-close-btn')
  closeEl?.addEventListener('click', hidePanel)
  closeBtn?.addEventListener('click', hidePanel)

  const copyBtn = panelShadow.getElementById('wt-copy')
  copyBtn?.addEventListener('click', () => {
    const body = panelShadow?.getElementById('wt-body')
    const result = body?.querySelector('.wt-result')?.textContent
    if (result) {
      navigator.clipboard.writeText(result).then(() => {
        if (copyBtn) copyBtn.textContent = 'Copied!'
        setTimeout(() => {
          if (copyBtn) copyBtn.textContent = 'Copy'
        }, 1500)
      })
    }
  })
}

function showPanel(x: number, y: number, _sourceText: string): void {
  createPanel()
  if (!panel || !panelShadow) return

  // Position panel, ensuring it stays on screen
  const panelWidth = 420
  const panelHeight = 200
  const left = Math.min(x, window.innerWidth - panelWidth - 20)
  const top = Math.min(y + 10, window.innerHeight - panelHeight - 20)

  panel.style.left = `${Math.max(10, left)}px`
  panel.style.top = `${Math.max(10, top)}px`
  panel.style.display = 'block'

  // Reset to loading state
  const body = panelShadow.getElementById('wt-body')
  const footer = panelShadow.getElementById('wt-footer')
  const badge = panelShadow.getElementById('wt-badge')
  if (body) {
    body.className = 'wt-panel-body loading'
    body.innerHTML = '<span class="wt-spinner"></span>Translating...'
  }
  if (footer) footer.style.display = 'none'
  if (badge) {
    badge.textContent = 'Translating...'
    badge.className = 'wt-provider-badge'
  }
}

function hidePanel(): void {
  if (panel) {
    panel.style.display = 'none'
  }
  pendingRequest = null
}

function updatePanelContent(result: {
  text: string
  provider: string
  cached?: boolean
  durationMs: number
}): void {
  if (!panelShadow) return

  const body = panelShadow.getElementById('wt-body')
  const footer = panelShadow.getElementById('wt-footer')
  const badge = panelShadow.getElementById('wt-badge')

  if (body) {
    body.className = 'wt-panel-body'
    body.innerHTML = `<div class="wt-result">${escapeHtml(result.text)}</div>`
  }
  if (footer) footer.style.display = 'flex'
  if (badge) {
    const providerName = result.provider.charAt(0).toUpperCase() + result.provider.slice(1)
    badge.textContent = result.cached ? `${providerName} · Cached` : providerName
    badge.className = result.cached
      ? 'wt-provider-badge cached'
      : 'wt-provider-badge'
  }
}

function escapeHtml(text: string): string {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

// ── Selection Translation ───────────────────────────────────

async function translateSelection(): Promise<void> {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed) return

  const text = selection.toString().trim()
  if (!text || text.length < 1) return

  // Get selection position
  const range = selection.getRangeAt(0)
  const rect = range.getBoundingClientRect()

  showPanel(rect.left, rect.bottom, text)

  // Track this request (to ignore stale responses)
  const requestTimestamp = Date.now()
  pendingRequest = { text, timestamp: requestTimestamp }

  const response = await sendMessage('translate', { text })
  if (!pendingRequest || pendingRequest.timestamp !== requestTimestamp) return

  if (response.success && response.data) {
    updatePanelContent(response.data as any)
  } else {
    if (panelShadow) {
      const body = panelShadow.getElementById('wt-body')
      if (body) {
        body.className = 'wt-panel-body'
        body.innerHTML = `<div style="color:#ef4444;">${escapeHtml(response.error || 'Translation failed')}</div>`
      }
      const footer = panelShadow.getElementById('wt-footer')
      if (footer) footer.style.display = 'flex'
    }
  }
}

// ── Full Page Translation ───────────────────────────────────

/**
 * Walk the DOM and translate text nodes. We avoid elements inside
 * our own panel, script/style tags, and elements with contenteditable.
 */
async function translatePage(): Promise<void> {
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node: Text): number {
        const parent = node.parentElement
        if (!parent) return NodeFilter.FILTER_REJECT
        // Skip non-translatable elements
        const tag = parent.tagName.toLowerCase()
        if (['script', 'style', 'noscript', 'textarea', 'input'].includes(tag)) {
          return NodeFilter.FILTER_REJECT
        }
        if (parent.closest('#wt-translator-panel')) return NodeFilter.FILTER_REJECT
        if (parent.isContentEditable) return NodeFilter.FILTER_REJECT
        // Skip empty or whitespace-only nodes
        if (!node.textContent || !node.textContent.trim()) {
          return NodeFilter.FILTER_REJECT
        }
        return NodeFilter.FILTER_ACCEPT
      },
    },
  )

  const textNodes: Text[] = []
  let node: Node | null
  while ((node = walker.nextNode())) {
    textNodes.push(node as Text)
  }

  logger.info(`Full page translation: ${textNodes.length} text nodes found`)

  // Batch translate (collect texts, send as batch, apply results)
  const texts = textNodes.map((n) => n.textContent!.trim())
  const response = await sendMessage('translateBatch', texts)

  if (response.success && Array.isArray(response.data)) {
    const results = response.data as Array<{ text: string }>
    for (let i = 0; i < textNodes.length && i < results.length; i++) {
      const textNode = textNodes[i]
      const result = results[i]
      if (result.text && result.text !== texts[i]) {
        // Save original for restore
        originalTextMap.set(textNode.parentElement!, {
          text: textNode.textContent!,
          translated: true,
        })
        textNode.textContent = result.text
      }
    }
    logger.info(`Full page translation complete: ${results.length} nodes translated`)
  } else {
    logger.error('Full page translation failed:', response.error)
  }
}

/**
 * Restore all translated text nodes to their original content.
 */
function restoreOriginal(): void {
  for (const [element, { text }] of originalTextMap) {
    // Find the text node within this element
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    let textNode: Node | null
    while ((textNode = walker.nextNode())) {
      if (textNode.textContent && textNode.textContent.trim()) {
        textNode.textContent = text
        break
      }
    }
  }
  originalTextMap.clear()
  hidePanel()
  logger.info('Original text restored')
}

// ── Message Listener ────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'translate') {
    const payload = message.payload as TranslatePanelPayload
    if (payload?.mode === 'page') {
      translatePage()
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }))
    } else if (payload?.text) {
      // Translate specific text (from context menu with selection)
      const rect = window.getSelection()?.getRangeAt(0)?.getBoundingClientRect()
      showPanel(rect?.left || 100, rect?.bottom || 100, payload.text)
      sendMessage('translate', { text: payload.text })
        .then((response) => {
          if (response.success && response.data) {
            updatePanelContent(response.data as any)
          }
        })
        .catch((err) => logger.error('Translation error:', err))
      sendResponse({ success: true })
    } else {
      translateSelection()
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }))
    }
    return true // async response
  }

  if (message.action === 'restoreOriginal') {
    restoreOriginal()
    sendResponse({ success: true })
    return false
  }

  if (message.action === 'translationComplete') {
    if (message.payload) {
      updatePanelContent(message.payload)
    }
    sendResponse({ success: true })
    return false
  }

  return false
})

// ── Keyboard shortcut: Escape to close panel ───────────────

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && panel && panel.style.display !== 'none') {
    hidePanel()
  }
})

// Click outside to close panel
document.addEventListener('click', (e) => {
  if (panel && panel.style.display !== 'none') {
    if (!panel.contains(e.target as Node)) {
      hidePanel()
    }
  }
})

logger.info('Content script loaded')
