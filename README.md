# Web Translator

A powerful browser extension for web translation that supports **both traditional translation APIs and LLM-based translation**, with a built-in **domain-specific glossary optimization system** for vertical industries.

## Features

### Multi-Provider Translation
- **Google Translate** — free, no API key required
- **DeepL** — high-quality translation via official API
- **OpenAI / Compatible LLMs** — GPT-4o, Azure OpenAI, OpenRouter, local LLMs
- **Anthropic Claude** — Claude 3.5 Sonnet and other models
- **Custom API** — any REST endpoint with a simple `{ text, sourceLang, targetLang }` contract

### Domain-Specific Glossary Optimization
The core differentiator: ensure consistent, accurate terminology for specialized fields.

| Mode | Description | Best For |
|------|-------------|----------|
| **Pre-replace** | Substitute source terms before translation | Traditional APIs (Google, DeepL) |
| **LLM Prompt Injection** | Inject glossary into the prompt | LLM providers (OpenAI, Claude) |
| **Post-process** | Replace terms in the translation result | Universal fallback |
| **Disabled** | No glossary optimization | — |

**Built-in domain presets:**
- Technology / IT
- Medical / Healthcare
- Legal
- Finance / Business
- Gaming
- Academic / Research

Users can add custom terms, import/export glossaries as JSON, and toggle individual entries.

### Translation Modes
- **Selection** — translate selected text in a floating panel
- **Hover** — translate on mouse hover *(planned)*
- **Full Page** — translate the entire page, with one-click restore

### Additional Features
- Translation caching (7-day TTL, auto-eviction)
- 20+ target languages with auto-detection
- Context menu integration (right-click → translate)
- Keyboard shortcut support
- Bilingual UI (English / Chinese)
- Privacy-first: API keys stored locally, never sent to third parties
- Shadow DOM panel — immune to page CSS interference

## Installation

### From Source (Development)

```bash
# Clone the repository
git clone https://github.com/your-username/web-translator.git
cd web-translator

# Install dependencies
npm install

# Build the extension
npm run build

# Load in Chrome:
# 1. Open chrome://extensions
# 2. Enable "Developer mode" (top right)
# 3. Click "Load unpacked"
# 4. Select the `dist/` directory
```

### Package for Distribution

```bash
npm run release
# Output: dist-zip/web-translator-v1.0.0.zip
```

## Configuration

### 1. Choose a Provider
Open the extension options (right-click the extension icon → Options, or click the gear icon in the popup).

Select your preferred provider tab and enter the required credentials:

| Provider | API Key | Endpoint | Model | Prompt Template |
|----------|---------|----------|-------|-----------------|
| Google | Not required | — | — | — |
| DeepL | Required ([get key](https://www.deepl.com/pro-api)) | Auto (free/pro) | — | — |
| OpenAI | Required ([get key](https://platform.openai.com/api-keys)) | Configurable | Configurable | Configurable |
| Claude | Required ([get key](https://console.anthropic.com/)) | Configurable | Configurable | Configurable |
| Custom | Optional | Required | Optional | — |

### 2. Set Languages
Choose your source language (or auto-detect) and target language.

### 3. Configure Glossary
Navigate to the **Domain Glossary** section in options:
1. Select an optimization mode (recommended: **LLM Prompt Injection** for LLMs, **Pre-replace** for traditional APIs)
2. Browse built-in domain presets or add custom terms
3. Toggle individual terms on/off
4. Import/export glossaries as JSON for sharing

### 4. Test
Click **Test Translation** to verify your provider configuration works correctly.

## Usage

### Translate Selected Text
1. Select text on any web page
2. Right-click → **Translate Selection** (or use the popup)
3. A floating panel shows the translation

### Translate Full Page
1. Right-click → **Translate Page**
2. All text nodes are translated in-place
3. Right-click → **Restore Original** to revert

### Quick Translate
1. Click the extension icon
2. Type or paste text in the popup
3. Click **Translate** (or press Ctrl+Enter)

## Architecture

```
web-translator/
├── src/
│   ├── background/          # Service worker (message routing, context menu)
│   │   └── index.ts
│   ├── content/             # Content script (panel UI, page translation)
│   │   ├── index.ts
│   │   └── content.css
│   ├── popup/               # Browser action popup
│   │   ├── App.vue
│   │   ├── main.ts
│   │   └── style.css
│   ├── options/             # Settings page
│   │   ├── App.vue
│   │   ├── main.ts
│   │   └── style.css
│   ├── providers/           # Translation provider implementations
│   │   ├── base.ts          # Abstract base class
│   │   ├── google.ts        # Google Translate (free endpoint)
│   │   ├── deepl.ts         # DeepL API
│   │   ├── openai.ts        # OpenAI / compatible LLMs
│   │   ├── claude.ts        # Anthropic Claude
│   │   ├── custom.ts        # Custom REST API
│   │   └── index.ts         # Factory & registry
│   ├── glossary/            # Domain glossary system
│   │   ├── manager.ts       # Glossary manager (3 optimization modes)
│   │   ├── presets.ts       # Built-in domain presets
│   │   └── index.ts
│   ├── core/                # Core orchestration
│   │   ├── translator.ts    # Translation orchestrator
│   │   ├── cache.ts         # Translation cache
│   │   ├── storage.ts       # Settings storage
│   │   └── messaging.ts     # Type-safe messaging
│   ├── types/               # TypeScript type definitions
│   │   └── index.ts
│   ├── utils/               # Utilities
│   │   ├── languages.ts     # Language definitions & mapping
│   │   └── logger.ts        # Logger
│   ├── assets/              # Icons
│   ├── _locales/            # i18n messages
│   │   ├── en/
│   │   └── zh_CN/
│   ├── manifest.config.ts   # Manifest V3 config
│   └── env.d.ts
├── scripts/
│   └── zip.mjs              # Packaging script
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

### Translation Flow

```
User selects text
       │
       ▼
Content Script ──sendMessage──▶ Background Service Worker
                                       │
                                       ▼
                                 Translator
                                       │
                              ┌────────┴────────┐
                              │                 │
                         Cache Check      Glossary Manager
                              │            (pre-replace / prompt / post)
                              │                 │
                         Cache Miss           Provider
                              │            (Google/DeepL/OpenAI/Claude)
                              │                 │
                         Cache Write      Translate Result
                              │                 │
                              └────────┬────────┘
                                       │
                              sendResponse ◀── Content Script
                                                       │
                                                  Show Panel
```

### Glossary Optimization Strategies

```
┌─────────────────────────────────────────────────────────────┐
│                    Glossary Mode: replace                     │
│  "The deployment failed" → "The 部署 failed" → API → Result  │
│  (Source terms replaced before translation)                  │
├─────────────────────────────────────────────────────────────┤
│                    Glossary Mode: prompt                      │
│  "The deployment failed" + glossary hints → LLM → Result     │
│  (Glossary injected into the prompt for LLM to follow)       │
├─────────────────────────────────────────────────────────────┤
│                    Glossary Mode: post                        │
│  "The deployment failed" → API → "部署失败" → check glossary  │
│  (Terms verified/corrected in the translation result)        │
└─────────────────────────────────────────────────────────────┘
```

## Custom API Contract

If you're using the **Custom API** provider, your endpoint should accept:

```json
POST your-endpoint
Content-Type: application/json
Authorization: Bearer <optional-api-key>

{
  "text": "Hello world",
  "sourceLang": "auto",
  "targetLang": "zh-CN",
  "glossary": [{ "source": "Hello", "target": "你好" }],
  "model": "your-model-name"
}
```

And return one of:
```json
{ "translatedText": "你好世界" }
// or
{ "text": "你好世界" }
// or
"你好世界"
```

## Prompt Template Variables

For LLM providers (OpenAI, Claude), you can customize the prompt template:

| Variable | Description |
|----------|-------------|
| `{{sourceLang}}` | Source language name (e.g., "English") |
| `{{targetLang}}` | Target language name (e.g., "Chinese (Simplified)") |
| `{{glossarySection}}` | Auto-generated glossary instructions (empty if no hints) |
| `{{text}}` | The text to translate |

**Default template:**
```
You are a professional translator. Translate the following text from {{sourceLang}} to {{targetLang}}.
{{glossarySection}}
Return ONLY the translated text without any explanation or additional formatting.

Text to translate:
{{text}}
```

## Development

```bash
# Install dependencies
npm install

# Start dev server with HMR
npm run dev

# Type check
npm run type-check

# Lint
npm run lint
npm run lint:fix

# Format code
npm run format

# Build for production
npm run build

# Build for Firefox
npm run build:firefox

# Create distributable zip
npm run zip
```

### Tech Stack
- **Manifest V3** — modern Chrome extension standard
- **TypeScript** — full type safety
- **Vue 3** — popup and options UI
- **Vite** — fast build with HMR
- **@crxjs/vite-plugin** — Chrome extension Vite integration
- **Shadow DOM** — isolated translation panel

## Browser Compatibility

| Browser | Status |
|--------|--------|
| Chrome | ✅ Fully supported (Manifest V3) |
| Edge | ✅ Fully supported (Manifest V3) |
| Brave | ✅ Fully supported |
| Firefox | ⚠️ Requires `build:firefox` (uses polyfills) |

## Privacy

- API keys are stored in `chrome.storage.sync` (synced to your Google account) or `chrome.storage.local`
- Translation text is sent **only** to the configured provider's API
- No analytics, no tracking, no third-party services
- Translation cache is stored locally in `chrome.storage.local`

## License

[MIT](LICENSE)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Areas for Contribution
- More language pairs in preset glossaries
- Additional translation providers (Yandex, Bing, Baidu, etc.)
- Hover translation mode
- Firefox compatibility testing
- UI/UX improvements
- Performance optimizations

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for release history.
