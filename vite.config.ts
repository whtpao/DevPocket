import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    {
      name: 'font-notices',
      async generateBundle() {
        const texts = await Promise.all(
          ['inter', 'jetbrains-mono'].map((name) =>
            readFile(`node_modules/@fontsource-variable/${name}/LICENSE`, 'utf8'),
          ),
        )
        this.emitFile({ type: 'asset', fileName: 'FONT_LICENSES.txt', source: texts.join('\n\n') })
      },
    },
    {
      name: 'static-tool-routes',
      async writeBundle({ dir }) {
        if (!dir) return
        for (const name of ['crontab', 'timestamp', 'json']) {
          await mkdir(join(dir, name), { recursive: true })
          await copyFile(join(dir, 'index.html'), join(dir, name, 'index.html'))
        }
      },
    },
  ],
  build: {
    license: { fileName: 'THIRD_PARTY_LICENSES.md' },
    rolldownOptions: {
      output: {
        // Separate stable vendor code for caching. All tools still load upfront for offline use.
        codeSplitting: {
          groups: [
            { name: 'editor', test: /node_modules\/(@codemirror|@lezer)\// },
            { name: 'time', test: /node_modules\/(@js-temporal|jsbi)\// },
          ],
        },
      },
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
})
