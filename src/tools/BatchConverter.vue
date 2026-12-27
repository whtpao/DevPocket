<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { FileText, Trash2 } from '@lucide/vue'
import CopyButton from '../components/CopyButton.vue'
import UnitPicker from '../components/UnitPicker.vue'
import { convertLines, shiftZone, type Direction, type InputUnit, type Unit } from '../lib/time'
import { zone } from '../lib/ui'

const direction = ref<Direction>('toDate')
const unit = ref<InputUnit>('auto')
const target = ref<Unit>('ms')
const inputPane = ref<HTMLTextAreaElement>()
const outputPane = ref<HTMLDivElement>()
const rowHeight = 36
const scrollTop = ref(0)
function syncRows(from?: HTMLElement, to?: HTMLElement) {
  scrollTop.value = outputPane.value?.scrollTop ?? 0
  if (
    from &&
    to &&
    window.matchMedia('(min-width: 761px)').matches &&
    Math.abs(from.scrollTop - to.scrollTop) > 1
  ) {
    to.scrollTop = from.scrollTop
  }
}
const sources = ref({ toDate: '', toStamp: '' })
const text = computed({
  get: () => sources.value[direction.value],
  set: (v) => {
    sources.value[direction.value] = v
  },
})
const rows = computed(() => convertLines(text.value, direction.value, unit.value, target.value, zone.value))
const firstRow = computed(() =>
  Math.max(0, Math.min(rows.value.length - 16, Math.floor(scrollTop.value / rowHeight) - 8)),
)
const windowRows = computed(() => rows.value.slice(firstRow.value, firstRow.value + 32))
const success = computed(() => rows.value.filter((row) => !row.error).length)
const output = computed(() => rows.value.map((r) => r.data ?? `错误：${r.error}`).join('\n'))
function pasteColumn(event: ClipboardEvent) {
  const raw = event.clipboardData?.getData('text/plain')
  const pane = inputPane.value
  if (!pane || !raw || raw.length < 10000) return
  // A large multi-line insertion can be very slow through the browser's editable text pipeline.
  // Replace only the selected range and send one change to Vue.
  event.preventDefault()
  const entire = pane.selectionStart === 0 && pane.selectionEnd === pane.value.length
  pane.setRangeText(raw.replace(/\r\n?/g, '\n'), pane.selectionStart, pane.selectionEnd, 'end')
  text.value = pane.value
  if (entire) {
    pane.scrollTop = 0
    if (outputPane.value) outputPane.value.scrollTop = 0
    scrollTop.value = 0
  }
}
const example = () => {
  if (direction.value === 'toDate') {
    unit.value = 'auto'
    text.value = '1798378730\n1798378730123\n1704067200'
  } else {
    text.value = '2026-12-27 21:38:50\n2026-12-27 21:38:50.123\n2024-01-01 08:00:00'
  }
}
watch(zone, (next, prev) => {
  sources.value.toStamp = sources.value.toStamp
    .split('\n')
    .map((line) => shiftZone(line, prev, next))
    .join('\n')
})
</script>
<template>
  <section class="card batch" :style="{ '--row-height': rowHeight + 'px' }">
    <div class="batch-tools">
      <div class="segmented compact" role="group" aria-label="批量转换方向">
        <button :aria-pressed="direction === 'toDate'" @click="direction = 'toDate'">时间戳转日期</button>
        <button :aria-pressed="direction === 'toStamp'" @click="direction = 'toStamp'">日期转时间戳</button>
      </div>
      <div class="unit-group flex items-center gap-2 text-sm muted">
        {{ direction === 'toDate' ? '输入单位' : '输出单位' }}
        <UnitPicker
          v-if="direction === 'toDate'"
          v-model="unit"
          label="批量输入单位"
          allow-auto
          class="small"
        />
        <UnitPicker v-else v-model="target" label="批量输出单位" class="small" />
      </div>
    </div>
    <div class="batch-panes">
      <div>
        <div class="batch-head">
          <label for="lines">批量输入</label>
          <div class="flex gap-4">
            <button class="text-btn" @click="example">
              <FileText :size="15" />
              载入示例
            </button>
            <button class="text-btn" :disabled="!text" @click="text = ''">
              <Trash2 :size="15" />
              清空
            </button>
          </div>
        </div>
        <textarea
          id="lines"
          ref="inputPane"
          v-model="text"
          class="mono control w-full"
          autocomplete="off"
          spellcheck="false"
          wrap="off"
          @scroll="syncRows(inputPane, outputPane)"
          @paste="pasteColumn"
          :placeholder="
            direction === 'toDate'
              ? '每行输入一个时间戳，支持秒和毫秒'
              : '每行输入一个日期时间，如 2026-12-27 21:38:50'
          "
        />
      </div>
      <div>
        <div class="batch-head">
          <span v-if="!rows.length">转换结果</span>
          <div v-else class="flex gap-3" aria-live="polite">
            <span class="positive">成功 {{ success }}</span>
            <span :class="success !== rows.length ? 'error' : 'muted'">失败 {{ rows.length - success }}</span>
          </div>
          <CopyButton :text="output" show-label label="复制整列" :disabled="!rows.length" class="small" />
        </div>
        <div ref="outputPane" class="batch-result" @scroll="syncRows(outputPane, inputPane)">
          <p v-if="!rows.length" class="muted p-4">结果会按原行号显示在这里</p>
          <div
            v-else
            :style="{ height: rows.length * rowHeight + 'px', paddingTop: firstRow * rowHeight + 'px' }"
          >
            <div v-for="r of windowRows" :key="r.line" class="batch-line">
              <span class="line-no">{{ r.line }}</span>
              <span :class="r.error ? 'error' : 'mono'" :title="r.error || undefined">
                {{ r.error ?? r.data }}
              </span>
              <CopyButton :text="r.error ?? r.data ?? ''" :label="`复制第 ${r.line} 行`" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
<style scoped>
.batch {
  padding: var(--pad);
}
.batch-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.batch-panes {
  margin-top: 21px;
  display: grid;
  gap: var(--gap);
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.batch-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 560;
  margin-bottom: 10px;
}
.batch textarea,
.batch-result {
  font-size: 14px;
  height: 285px;
  overflow: auto;
  line-height: var(--row-height);
  resize: none;
}
.batch-result {
  background: var(--soft);
  border-radius: 9px;
  padding-block: 11px;
}
.batch-line {
  display: flex;
  align-items: center;
  gap: 10px;
  line-height: 1.35;
  height: var(--row-height);
  border-bottom: 1px solid var(--line);
  padding-inline: 10px;
}
.batch-line .error {
  font-size: 12px;
}
.batch-line .icon-btn {
  margin-left: auto;
}
.line-no {
  min-width: 26px;
  color: var(--muted);
  font-size: 13px;
  text-align: center;
}
@media (max-width: 760px) {
  .batch-panes {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 12px;
  }
  .batch textarea,
  .batch-result {
    height: 170px;
    font-size: 13px;
  }
  .batch-line {
    padding-inline: 4px;
    gap: 4px;
    font-size: 12px;
  }
  .batch-line span {
    overflow-wrap: anywhere;
  }
  .batch-tools .segmented {
    flex: 1 1 100%;
  }
  .unit-group {
    font-size: 13px;
    width: 100%;
    justify-content: space-between;
  }
}
</style>
