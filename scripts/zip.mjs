/**
 * Zip the dist/ directory for distribution.
 * Usage: node scripts/zip.mjs
 */
import { createWriteStream, existsSync } from 'fs'
import { mkdir } from 'fs/promises'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import archiver from 'archiver'
import pkg from '../package.json' with { type: 'json' }

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(__dirname, '..')
const distDir = resolve(projectRoot, 'dist')
const outputDir = resolve(projectRoot, 'dist-zip')
const outputFile = resolve(outputDir, `web-translator-v${pkg.version}.zip`)

async function main() {
  if (!existsSync(distDir)) {
    console.error('Error: dist/ directory not found. Run "npm run build" first.')
    process.exit(1)
  }

  await mkdir(outputDir, { recursive: true })

  const output = createWriteStream(outputFile)
  const archive = archiver('zip', { zlib: { level: 9 } })

  archive.pipe(output)
  archive.directory(distDir, false)

  await archive.finalize()

  console.log(`\n✓ Package created: dist-zip/web-translator-v${pkg.version}.zip`)
}

main().catch((err) => {
  console.error('Failed to create zip:', err)
  process.exit(1)
})
