<script setup lang="ts">
import { computed, ref, nextTick, watch, onDeactivated } from 'vue'
import {
  FileText,
  Trash2,
  Maximize,
  Minimize,
  ChevronDown,
  ListTree,
  AlignLeft,
  WrapText,
  Minimize2,
  Quote,
  RemoveFormatting,
  CircleCheck,
  CircleAlert,
  ArrowLeftToLine,
  ChevronsDownUp,
  ChevronsUpDown,
  Braces,
  Info,
  TriangleAlert,
} from '@lucide/vue'
import JsonEditor from '../components/JsonEditor.vue'
import JsonTree from '../components/JsonTree.vue'
import CopyButton from '../components/CopyButton.vue'
import { transformJson, type Mode } from '../lib/json'

const text = ref('')
const mode = ref<Mode>('format')
const indent = ref<2 | 4>(2)
const preserve = ref(true)
const asTree = ref(false)
const activePane = ref<'source' | 'result'>('source')
const full = ref(false)
const editor = ref<InstanceType<typeof JsonEditor>>()
const tree = ref<InstanceType<typeof JsonTree>>()
const modes = [
  { id: 'format', label: '格式化', icon: WrapText },
  { id: 'minify', label: '压缩', icon: Minimize2 },
  { id: 'escape', label: '转义', icon: Quote },
  { id: 'unescape', label: '反转义', icon: RemoveFormatting },
] as const
const result = computed(() => transformJson(text.value, mode.value, indent.value, preserve.value))
const issue = computed(() => result.value.error ?? result.value.warning)
const plainMode = computed(() => mode.value === 'escape' || mode.value === 'unescape')
const successText = computed(() => {
  if (mode.value === 'escape') return '已转成 JSON 字符串'
  if (mode.value === 'unescape') return '已还原一层转义'
  return 'JSON 校验通过'
})
const size = computed(() => {
  const bytes = new TextEncoder().encode(text.value).length
  if (bytes > 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  return bytes > 1024 ? (bytes / 1024).toFixed(1) + ' KB' : bytes + ' B'
})
const lines = computed(() => text.value.split('\n').length)
function load(value: string) {
  mode.value = 'format'
  text.value = value
  asTree.value = false
  activePane.value = 'source'
}
function sample() {
  load(
    '{"project":"DevPocket","id":9007199254740993,"tools":["Crontab","时间戳","JSON"],"settings":{"local":true,"language":"\\u4e2d\\u6587","version":null}}',
  )
}
function selectMode(next: Mode) {
  mode.value = next
  asTree.value = false
  if (text.value && !result.value.error) activePane.value = 'result'
}
async function locate() {
  if (!issue.value) return
  activePane.value = 'source'
  await nextTick()
  editor.value?.reveal(issue.value.at)
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') full.value = false
}
watch(full, (value) => {
  if (value) window.addEventListener('keydown', onKey)
  else window.removeEventListener('keydown', onKey)
})
onDeactivated(() => {
  full.value = false
})
</script>

<template>
  <div class="json-page" :class="{ full }">
    <div class="page-title">
      <h1>JSON 工具</h1>
      <div class="json-actions">
        <button class="text-btn" @click="sample">
          <FileText :size="16" />
          载入示例
        </button>
        <button class="text-btn" :disabled="!text" @click="load('')">
          <Trash2 :size="16" />
          清空
        </button>
        <button
          class="icon-btn"
          :aria-label="full ? '退出全屏' : '全屏'"
          :title="full ? '退出全屏' : '全屏'"
          @click="full = !full"
        >
          <Minimize v-if="full" :size="17" />
          <Maximize v-else :size="17" />
        </button>
      </div>
    </div>
    <section class="card json-card">
      <div class="json-bar">
        <div class="json-modes segmented" role="group" aria-label="处理方式">
          <button v-for="m in modes" :key="m.id" :aria-pressed="m.id === mode" @click="selectMode(m.id)">
            <component :is="m.icon" :size="16" />
            {{ m.label }}
          </button>
        </div>
        <div class="json-options">
          <label class="preserve" :class="{ dim: plainMode }">
            <input v-model="preserve" :disabled="plainMode" type="checkbox" />
            保留转义
          </label>
          <label class="select-wrap small" :class="{ dim: mode !== 'format' }">
            {{ indent }} 空格
            <ChevronDown :size="14" />
            <select v-model="indent" aria-label="缩进" :disabled="mode !== 'format'">
              <option :value="2">2 空格</option>
              <option :value="4">4 空格</option>
            </select>
          </label>
          <CopyButton
            class="primary"
            :text="result.output"
            label="复制结果"
            show-label
            :disabled="!text || !!result.error"
          />
        </div>
      </div>
      <div class="mobile-tabs segmented compact" role="group" aria-label="切换编辑区">
        <button :aria-pressed="activePane === 'source'" @click="activePane = 'source'">原文</button>
        <button :aria-pressed="activePane === 'result'" @click="activePane = 'result'">结果</button>
      </div>
      <div class="panes">
        <div class="pane" :class="{ inactive: activePane !== 'source' }">
          <div class="pane-head">
            <span class="pane-heading">
              <FileText :size="15" />
              原文
            </span>
            <span class="muted text-xs">{{ lines }} 行 · {{ size }}</span>
          </div>
          <JsonEditor
            ref="editor"
            :value="text"
            label="JSON 原文"
            :indent="indent"
            :error-at="result.error?.at"
            hint="在这里粘贴或输入 JSON…"
            @change="(v) => (text = v)"
          />
        </div>
        <div class="pane" :class="{ inactive: activePane !== 'result' }">
          <div class="pane-head">
            <span class="pane-heading result-heading">
              <Braces :size="15" />
              结果
            </span>
            <div class="view-switch">
              <button :aria-pressed="!asTree" @click="asTree = false">
                <AlignLeft :size="15" />
                文本
              </button>
              <button :aria-pressed="asTree" :disabled="!result.tree" @click="asTree = true">
                <ListTree :size="16" />
                树形
              </button>
            </div>
            <div v-if="asTree && result.tree" class="flex gap-2">
              <button class="text-btn" @click="tree?.all(true)">
                <ChevronsUpDown :size="15" />
                展开全部
              </button>
              <button class="text-btn" @click="tree?.all(false)">
                <ChevronsDownUp :size="15" />
                折叠全部
              </button>
            </div>
            <button
              v-else
              class="text-btn"
              :disabled="!text || !!result.error"
              title="将当前结果填入左侧原文"
              @click="load(result.output)"
            >
              <ArrowLeftToLine :size="15" />
              用作原文
            </button>
          </div>
          <div v-if="!text || result.error" class="json-empty">
            <template v-if="result.error">
              <CircleAlert :size="32" class="error" />
              <button class="text-btn" @click="locate">查看第 {{ result.error.line }} 行的错误</button>
            </template>
            <template v-else>
              <svg class="empty-art" viewBox="0 0 130 94" aria-hidden="true" fill="none">
                <ellipse cx="65" cy="80" rx="49" ry="5" fill="var(--well)" />
                <g transform="rotate(-12,62,51)">
                  <rect
                    x="27"
                    y="16"
                    width="61"
                    height="62"
                    rx="8"
                    fill="var(--tint)"
                    stroke="currentColor"
                    stroke-opacity=".32"
                  />
                  <path
                    d="M35 27h38M35 34h18M35 41h27"
                    stroke="currentColor"
                    opacity=".5"
                    stroke-linecap="round"
                    stroke-width="2"
                  />
                </g>
                <rect
                  x="42"
                  y="12"
                  width="61"
                  height="67"
                  rx="8"
                  fill="var(--paper)"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path
                  d="M42 29h61M49 21h.5m5 0h.5m5 0h.5"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                />
                <g stroke="currentColor" stroke-width="2.7" stroke-linecap="round">
                  <path d="M67 42c-7 0-1 10-7 11 6 1 0 11 7 11m11-22c7 0 1 10 7 11-6 1 0 11-7 11" />
                </g>
                <path
                  d="M116 18v10m-5-5h10M18 52v8m-4-4h8"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                />
              </svg>
              <span>处理结果会显示在这里</span>
              <button class="text-btn positive" @click="sample">试用示例 JSON</button>
            </template>
          </div>
          <JsonTree v-else-if="asTree && result.tree" ref="tree" :node="result.tree" :preserve="preserve" />
          <JsonEditor
            v-else
            :value="result.output"
            :indent="indent"
            readonly
            label="JSON 结果"
            hint="结果为空字符串"
          />
        </div>
      </div>
      <div class="json-status" aria-live="polite">
        <button v-if="issue" :class="result.error ? 'error' : 'warning'" title="定位到原文" @click="locate">
          <CircleAlert v-if="result.error" :size="16" />
          <TriangleAlert v-else :size="16" />
          <span>第 {{ issue.line }} 行，第 {{ issue.column }} 列 · {{ issue.message }}</span>
        </button>
        <span v-else-if="text" class="positive">
          <CircleCheck :size="16" />
          {{ successText }}
        </span>
        <span v-else class="muted">
          <Info :size="15" />
          {{ plainMode ? '输入后自动处理' : '输入后自动校验 JSON' }}
        </span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.json-page {
  display: flex;
  flex-direction: column;
  height: calc(100dvh - var(--bar-h) - var(--main-top) - var(--footer-height));
  min-height: 545px;
}
.json-page.full {
  position: fixed;
  inset: 0;
  z-index: 14;
  background: var(--bg);
  padding: 16px;
  height: 100dvh;
  min-height: 0;
  overflow-y: auto;
}
.full .page-title {
  margin-bottom: 10px;
}
.full h1 {
  font-size: 20px;
}
.json-card {
  overflow: hidden;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 440px;
}
.json-bar,
.json-actions,
.json-options,
.preserve,
.pane-head,
.view-switch,
.json-status,
.json-status :is(span, button),
.view-switch button {
  display: flex;
  align-items: center;
}
.json-actions {
  gap: 20px;
}
.json-actions .text-btn {
  font-size: 13px;
  color: var(--body);
}
.json-actions .text-btn:hover {
  color: var(--active);
}
.json-bar {
  padding: 14px 18px;
  border-bottom: 1px solid var(--line);
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.json-modes button {
  padding: 0 11px;
}
.json-options .button.primary {
  padding-inline: 12px;
}
.json-options {
  gap: 12px;
}
.preserve {
  gap: 7px;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.dim {
  opacity: 0.55;
}
.mobile-tabs {
  display: none;
}
.panes {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: minmax(0, 1fr);
}
.pane {
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.pane + .pane {
  border-left: 1px solid var(--line);
}
.pane-head {
  background: var(--soft);
  min-height: 41px;
  padding: 0 20px;
  border-bottom: 1px solid var(--rule);
  justify-content: space-between;
  gap: 10px;
}
.pane:focus-within .pane-head {
  box-shadow: inset 0 -2px var(--accent);
}
.pane:nth-child(2) .pane-head {
  background: var(--output);
}
.pane:last-child .editor,
.pane:last-child .json-empty {
  background: color-mix(in srgb, var(--output) 40%, var(--paper));
}
.pane:last-child .editor :deep(.cm-gutters) {
  background: transparent;
}
.pane-heading {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 620;
}
.pane-heading svg {
  color: var(--active);
}
.result-heading {
  margin-right: 5px;
  padding-right: 14px;
  border-right: 1px solid var(--input);
}
.view-switch {
  margin-right: auto;
  gap: 12px;
}
@media (max-width: 1250px) {
  .result-heading {
    display: none;
  }
}
.view-switch button {
  gap: 5px;
  height: 41px;
  font-size: 13px;
  color: var(--body);
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}
.view-switch button[aria-pressed='true'] {
  color: var(--active);
  border-color: var(--accent);
  font-weight: 600;
}
.json-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 7px;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  font-size: 14px;
}
.empty-art {
  width: 112px;
  height: auto;
  color: var(--active);
  flex: none;
  margin-bottom: 8px;
}
.json-empty .positive {
  color: var(--active);
  padding: 0 12px;
  background: var(--tint);
  border-radius: 8px;
  font-weight: 550;
}
.json-empty .positive:hover {
  color: var(--strong);
}
.json-status {
  padding: 9px 20px;
  border-top: 1px solid var(--line);
  min-height: 40px;
  font-size: 13px;
}
.json-status :is(span, button) {
  gap: 7px;
  max-width: 100%;
  min-width: 0;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}
.json-status button:hover span {
  text-decoration: underline;
}
.warning {
  color: var(--warning);
}
@media (max-width: 900px) {
  .json-bar {
    padding: 13px 14px;
  }
  .json-modes button {
    padding-inline: 9px;
  }
  .json-options {
    gap: 10px;
  }
  .pane-head {
    padding-inline: 12px;
  }
  .view-switch {
    gap: 11px;
  }
  .pane-head .text-btn {
    gap: 3px;
    font-size: 12px;
  }
}
@media (max-width: 790px) {
  .json-bar {
    gap: 10px;
  }
  .json-modes button {
    padding-inline: 9px;
    font-size: 13px;
  }
  .json-modes,
  .json-options {
    width: 100%;
  }
  .json-options .primary {
    height: 34px;
    gap: 4px;
    font-size: 13px;
    padding-inline: 10px;
    margin-left: auto;
  }
}
@media (max-width: 740px) {
  .json-bar {
    padding: 11px 12px;
  }
  .empty-art {
    width: 80px;
  }
  .json-page.full h1 {
    font-size: 18px;
  }
  .json-page.full {
    height: 100dvh;
    padding: 12px;
  }
  .page-title {
    gap: 4px;
  }
  .json-actions {
    gap: 12px;
  }
  .json-actions .text-btn {
    font-size: 13px;
    gap: 4px;
  }
  .json-actions .icon-btn {
    width: 24px;
  }
  .mobile-tabs {
    display: flex;
    margin: 10px 12px;
  }
  .panes {
    grid-template-columns: minmax(0, 1fr);
  }
  .pane.inactive {
    display: none;
  }
  .pane + .pane {
    border-left: 0;
  }
  .pane-head {
    min-height: 37px;
  }
  .pane:first-child .pane-head {
    display: none;
  }
  .view-switch button {
    height: 37px;
  }
  .json-modes button {
    padding-inline: 3px;
    gap: 4px;
  }
  .json-modes button svg {
    width: 14px;
  }
  .json-status {
    padding: 10px 13px;
  }
}
@media (max-width: 410px) {
  .json-modes button svg {
    display: none;
  }
  .json-options {
    gap: 7px;
  }
  .json-options .primary {
    font-size: 12px;
    padding-inline: 8px;
  }
  .json-options .select-wrap {
    padding-inline: 8px;
    font-size: 12px;
    gap: 2px;
  }
  .preserve {
    font-size: 12px;
    gap: 4px;
  }
  .json-bar {
    padding: 11px 9px;
  }
  .json-actions {
    gap: 8px;
  }
  .pane-head .text-btn svg {
    display: none;
  }
}
</style>
