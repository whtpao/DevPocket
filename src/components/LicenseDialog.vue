<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { ChevronDown, Download, Package, Shapes, Type, Wrench } from '@lucide/vue'
import DialogBox from './DialogBox.vue'

defineEmits<{ close: [] }>()

// Read only the headings and fenced plain text emitted by scripts/notices.ts.
// Upstream licenses can contain their own Markdown. Never render it as HTML.
const source = document.querySelector<HTMLTemplateElement>('#licenses')?.content.textContent ?? ''
const paragraphs = source.split('\n\n## ', 1)[0].split('\n\n').slice(1)
type Notice = { name: string; version: string; license: string; text: string }
const groups: { title: string; entries: Notice[] }[] = []
const blocks = /^## (.+)$|^### (.+) · (.+) · (.+)\n\n~~~text\n([\s\S]*?)\n~~~$/gm
for (const [, title, name, version, license, text] of source.matchAll(blocks)) {
  if (title) groups.push({ title, entries: [] })
  else groups.at(-1)?.entries.push({ name, version, license, text })
}
const selected = ref(0)
const downloadUrl = URL.createObjectURL(new Blob([source], { type: 'text/markdown;charset=utf-8' }))
onUnmounted(() => URL.revokeObjectURL(downloadUrl))

function reveal(event: Event) {
  const item = event.target as HTMLDetailsElement
  if (item.open) item.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <DialogBox class="license-dialog" title="开源许可与版权声明" @close="$emit('close')">
    <div class="license-panel">
      <div class="intro">
        <p v-for="paragraph in paragraphs" :key="paragraph">{{ paragraph }}</p>
      </div>
      <div class="segmented categories" role="group" aria-label="许可分类">
        <button
          v-for="(group, index) in groups"
          :key="group.title"
          :aria-pressed="selected === index"
          @click="selected = index"
        >
          {{ group.title }}
          <span aria-hidden="true">{{ group.entries.length }}</span>
        </button>
      </div>
      <div v-if="groups[selected]" :key="selected" class="license-list">
        <details
          v-for="entry in groups[selected].entries"
          :key="entry.name + entry.version"
          name="license"
          @toggle="reveal"
        >
          <summary>
            <component
              :is="entry.name === '@lucide/vue' ? Shapes : [Type, Wrench, Package][selected]"
              :size="17"
              aria-hidden="true"
            />
            <span class="package-name">
              {{ entry.name }}
              <small>{{ entry.version }}</small>
            </span>
            <span class="badge">{{ entry.license }}</span>
            <ChevronDown class="chevron" :size="16" aria-hidden="true" />
          </summary>
          <pre lang="en">{{ entry.text }}</pre>
        </details>
      </div>
    </div>
    <div class="license-actions">
      <a class="button small" :href="downloadUrl" download="THIRD_PARTY_LICENSES.md">
        <Download :size="15" />
        下载完整声明
      </a>
    </div>
  </DialogBox>
</template>

<style scoped>
.license-dialog {
  width: min(728px, 100% - 28px);
  max-height: 90dvh;
}
.license-dialog :deep(.dialog-body) {
  display: flex;
  flex-direction: column;
  max-height: 90dvh;
  padding: 24px 26px 18px;
}
.license-dialog :deep(.dialog-title) {
  margin-bottom: 11px;
}
.license-panel {
  display: contents;
}
.intro {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.8;
}
.categories {
  flex: none;
  margin: 18px 0 8px;
}
.categories button {
  gap: 7px;
  height: 34px;
  font-size: 13px;
}
.categories span {
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.license-list {
  min-height: 0;
  max-height: min(48dvh, 460px);
  overflow-anchor: none;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
details + details {
  border-top: 1px solid var(--rule);
}
summary {
  list-style: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 9px;
  cursor: pointer;
  font-weight: 550;
}
details[open] summary {
  position: sticky;
  top: 0;
  background: var(--paper);
  z-index: 1;
}
summary::-webkit-details-marker {
  display: none;
}
summary:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
  border-radius: 8px;
}
summary > svg:first-child {
  color: var(--active);
}
summary:hover,
details[open] summary {
  color: var(--active);
}
.package-name {
  overflow-wrap: anywhere;
}
.package-name small {
  color: var(--muted);
  font-size: 12px;
  font-weight: 450;
  display: inline-block;
  margin-left: 5px;
}
.badge {
  flex: none;
  margin-left: auto;
  background: var(--tint);
  color: var(--strong);
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 6px;
}
.chevron {
  color: var(--muted);
}
details[open] .chevron {
  transform: rotate(180deg);
}
pre {
  padding: 16px;
  margin: 0 0 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 12px/1.7 var(--font-mono);
  background: var(--soft);
  color: var(--body);
  border-radius: 9px;
}
.license-actions {
  border-top: 1px solid var(--line);
  padding-top: 15px;
  display: flex;
  justify-content: flex-end;
}
@media (max-width: 620px) {
  .license-dialog :deep(.dialog-body) {
    padding: 17px 16px 14px;
  }
  .license-dialog :deep(.dialog-title h2) {
    font-size: 17px;
  }
  .intro {
    font-size: 12px;
    line-height: 1.6;
  }
  .intro p + p {
    margin-top: 5px;
  }
  .categories {
    margin: 14px 0 5px;
  }
  .categories button {
    padding-inline: 3px;
    font-size: 12px;
  }
  .categories span,
  summary > svg:first-child {
    display: none;
  }
  summary {
    gap: 7px;
    font-size: 13px;
    padding: 11px 2px;
  }
  .package-name small {
    display: block;
    margin-left: 0;
  }
  pre {
    padding: 12px;
  }
}
@media (max-height: 520px) {
  .license-dialog :deep(.dialog-body) {
    padding-block: 12px;
  }
  .license-dialog :deep(.dialog-title) {
    margin-bottom: 6px;
  }
  .license-panel {
    --tabs-height: 42px;
    display: block;
    overflow-y: auto;
    overscroll-behavior: contain;
    scroll-padding-top: var(--tabs-height);
  }
  .categories {
    position: sticky;
    top: 0;
    display: flex;
    height: var(--tabs-height);
    margin: 8px 0 4px;
    z-index: 2;
  }
  .license-list {
    max-height: none;
    overflow: visible;
  }
  details[open] summary {
    top: var(--tabs-height);
  }
  summary {
    padding-block: 8px;
  }
  .license-actions {
    padding-top: 8px;
  }
}
</style>
