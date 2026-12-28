import { copyFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { metadataFile, notices } from './scripts/notices.ts'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    notices(),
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
    license: { fileName: metadataFile },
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
