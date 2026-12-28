import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'

export const metadataFile = '.vite/licenses.json'
const noticesFile = 'THIRD_PARTY_LICENSES.md'

interface Entry {
  name: string
  version: string
  identifier: string
  text: string
}

const introduction = `# DevPocket 开源许可与版权声明

各项许可仅适用于对应的第三方组件。DevPocket 自有代码及图形的版权归各自权利人所有。

GitHub 和 Invertocat 标识是 GitHub, Inc. 的商标。本站仅使用该标识链接到项目仓库。`

// Styles, fonts and build helpers are not part of Vite's JavaScript module inventory.
async function installed(pkg: string, title = pkg, files = ['LICENSE']): Promise<Entry> {
  const read = (file: string) => readFile(join('node_modules', pkg, file), 'utf8')
  const { version, license } = JSON.parse(await read('package.json'))
  const texts = await Promise.all(files.map(read))
  return { name: title, version, identifier: license, text: texts.join('\n\n') }
}

function section(title: string, entries: Entry[]) {
  const rows = entries.map(({ name, version, identifier, text }) => {
    if (!name || !version || !identifier || !text?.trim() || /^\s*~~~+/m.test(text)) {
      throw new Error(`Missing or unsupported license text for ${name}@${version}`)
    }
    // Fenced text protects upstream Markdown, including links, quotes and headings.
    const original = text
      .trim()
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+$/gm, '')
    return `### ${name} · ${version} · ${identifier}\n\n~~~text\n${original}\n~~~`
  })
  return [`## ${title}`, ...rows].join('\n\n')
}

async function collect(runtime: Entry[]) {
  const fonts = await Promise.all([
    installed('@fontsource-variable/inter', 'Inter'),
    installed('@fontsource-variable/jetbrains-mono', 'JetBrains Mono'),
  ])
  const tools = await Promise.all([
    installed('tailwindcss', 'Tailwind CSS'),
    installed('vite', 'Vite', ['LICENSE.md']),
    installed('rolldown', 'Rolldown', ['LICENSE', 'THIRD-PARTY-LICENSE']),
    installed('@tailwindcss/vite'),
    installed('@vitejs/plugin-vue'),
  ])
  // Lucide includes a separate MIT notice for icons derived from Feather.
  const icons = runtime
    .filter((entry) => entry.name === '@lucide/vue')
    .map((entry) => ({
      ...entry,
      identifier: entry.text?.includes('Feather project') ? 'ISC + MIT' : entry.identifier,
    }))
  const libraries = runtime.filter((entry) => entry.name !== '@lucide/vue')
  const doc = [
    introduction,
    section('字体与图标', [...fonts, ...icons]),
    section('构建工具', tools),
    section('运行时依赖', libraries),
  ].join('\n\n')
  return { document: doc + '\n', fonts: fonts.map((font) => font.text).join('\n\n') }
}

function embed(html: string, markdown: string) {
  // Inert text. Never let a package license inject markup or terminate the template.
  if (!html.includes('</body>')) throw new Error('Cannot embed license text without a body')
  const escaped = markdown.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  return html.replace('</body>', () => `<template id="licenses">${escaped}</template></body>`)
}

export function notices(): Plugin {
  return {
    name: 'devpocket-notices',
    transformIndexHtml: async (html, context) => {
      // The development server has no production bundle to inspect.
      if (context.server) return embed(html, await readFile(noticesFile, 'utf8'))
    },
    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const metadata = bundle[metadataFile]
        const page = bundle['index.html']
        if (metadata?.type !== 'asset' || page?.type !== 'asset') {
          throw new Error('Missing Vite license metadata or index.html')
        }
        const { document, fonts } = await collect(JSON.parse(String(metadata.source)))
        delete bundle[metadataFile]
        this.emitFile({ type: 'asset', fileName: noticesFile, source: document })
        this.emitFile({ type: 'asset', fileName: 'FONT_LICENSES.txt', source: fonts })
        page.source = embed(String(page.source), document)
      },
    },
  }
}
