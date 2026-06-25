# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-06-25

### Added
- **Multi-provider translation system** supporting:
  - Google Translate (free, no API key)
  - DeepL (official API)
  - OpenAI / compatible LLMs (GPT-4o, Azure, OpenRouter, local LLMs)
  - Anthropic Claude
  - Custom REST API
- **Domain-specific glossary optimization** with three modes:
  - Pre-replace: substitute source terms before translation
  - LLM Prompt Injection: inject glossary into LLM prompts
  - Post-process: correct terms in translation results
- **Built-in domain presets**: Technology, Medical, Legal, Finance, Gaming, Academic
- **Translation modes**: selection, hover (planned), full page with restore
- **Translation cache** with 7-day TTL and automatic eviction
- **Floating translation panel** using Shadow DOM for style isolation
- **Context menu integration** (right-click → translate selection/page)
- **Bilingual UI** (English / Simplified Chinese)
- **Options page** with provider configuration, glossary management, and testing
- **Import/export** glossary entries as JSON
- **20+ target languages** with auto-detection
- **Keyboard shortcut** support (Ctrl+Enter to translate)
- **Privacy-first design**: API keys stored locally, no tracking
