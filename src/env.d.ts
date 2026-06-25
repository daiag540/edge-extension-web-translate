/// <reference types="vite/client" />

declare const __TARGET__: string

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

interface Browser {
  i18n: typeof chrome.i18n
}

declare const browser: Browser
