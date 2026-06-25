import { defineConfig } from 'vite'
import { crx } from '@crxjs/vite-plugin'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import manifest from './src/manifest.config'

const target = process.env.TARGET || 'chrome'

export default defineConfig({
  plugins: [
    vue(),
    crx({ manifest }),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@providers': resolve(__dirname, 'src/providers'),
      '@core': resolve(__dirname, 'src/core'),
      '@glossary': resolve(__dirname, 'src/glossary'),
      '@types': resolve(__dirname, 'src/types'),
      '@utils': resolve(__dirname, 'src/utils'),
    },
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/index.html'),
        options: resolve(__dirname, 'src/options/index.html'),
      },
    },
  },
  define: {
    __TARGET__: JSON.stringify(target),
  },
})
