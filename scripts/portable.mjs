// Self-contained build for opening DevPocket directly from disk, without a local server.
import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const result = await build({
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: 1024 * 1024,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const output = result.output
const asset = (name) => output.find((f) => f.fileName === name).source
const scripts = output.filter((f) => f.type === 'chunk')
const styles = output.filter((f) => f.fileName.endsWith('.css'))
if (scripts.length !== 1 || styles.length !== 1) throw new Error('Unexpected portable bundle structure')
const licenses = [asset('THIRD_PARTY_LICENSES.md'), asset('FONT_LICENSES.txt')].join('\n\n')
const page = asset('index.html')
  .replace(
    /<script [^>]*src="[^"]+"[^>]*><\/script>/,
    () => `<script type="module">${scripts[0].code.replace(/<\/script/gi, '<\\/script')}</script>`,
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${styles[0].source}</style>`)
  .replace(
    '</body>',
    () =>
      `<template id="licenses">${licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</template></body>`,
  )
if (/<(?:script|link) [^>]*(?:src|href)="\/assets\//.test(page) || /url\(\/assets\//.test(page)) {
  throw new Error('Unresolved asset in portable HTML')
}
await mkdir('offline', { recursive: true })
await writeFile('offline/DevPocket.html', page)
console.log('Created offline/DevPocket.html')
