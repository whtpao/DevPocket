<script setup lang="ts">
import { computed, nextTick, ref, watch, onActivated, onDeactivated } from 'vue'
import {
  BookOpen,
  Zap,
  Play,
  Terminal,
  X,
  ListOrdered,
  ScanText,
  CircleAlert,
  CalendarClock,
  Info,
} from '@lucide/vue'
import { bounds, dialectNames, fieldOrder, label, parseCron, type Dialect } from '../lib/cron/parse'
import { nextRuns, type Execution } from '../lib/cron/next'
import { defaultCron, describe, describeField, presets } from '../lib/cron/describe'
import { clockText, parseClock, shiftZone, tryValue } from '../lib/time'
import { currentZone, zone } from '../lib/ui'
import CopyButton from '../components/CopyButton.vue'
import DateBox from '../components/DateBox.vue'
import ZonePicker from '../components/ZonePicker.vue'
import DialogBox from '../components/DialogBox.vue'
import CalendarArt from '../components/CalendarArt.vue'

const dialect = ref<Dialect>('linux')
const expressions = ref({ ...defaultCron })
const input = ref<HTMLInputElement>()
const runTable = ref<HTMLTableElement>()
const expression = computed({
  get: () => expressions.value[dialect.value],
  set: (value) => {
    expressions.value[dialect.value] = value
  },
})
const start = ref('')
const now = ref(Date.now())
const attempted = ref(true)
const syntax = ref(false)
const order = computed(() => fieldOrder(dialect.value, true))
const parsed = computed(() => tryValue(() => parseCron(expression.value, dialect.value)))
const origin = computed(() =>
  tryValue(() => (start.value.trim() ? parseClock(start.value, zone.value) : now.value)),
)
const output = computed(() =>
  tryValue(() => {
    if (!parsed.value.data || origin.value.data === null) return []
    return nextRuns(parsed.value.data, origin.value.data, zone.value)
  }),
)
const error = computed(() => parsed.value.error || origin.value.error || output.value.error)
const runs = computed(() => output.value.data ?? [])
const summary = computed(() => (parsed.value.data && !output.value.error ? describe(parsed.value.data) : ''))
const baseTime = computed(() => (origin.value.data !== null ? clockText(origin.value.data, zone.value) : ''))
const visible = computed(() => parsed.value.data?.visible ?? [])
const dateText = (row: Execution) => `${row.date} ${row.time}`
const containsFold = computed(() => {
  const values = runs.value.map(dateText)
  return new Set(values).size !== values.length
})
const copyText = (row: Execution) => dateText(row) + (containsFold.value ? ` UTC${row.offset}` : '')

function distance(ms: number) {
  let seconds = Math.ceil((ms - (origin.value.data ?? now.value)) / 1000)
  const parts: string[] = []
  for (const [size, name] of [
    [86400, '天'],
    [3600, '小时'],
    [60, '分'],
    [1, '秒'],
  ] as const) {
    const count = Math.floor(seconds / size)
    if (count) parts.push(`${count} ${name}`)
    seconds %= size
    if (parts.length === 2) break
  }
  return parts.join(' ')
}
function switchDialect(next: Dialect) {
  if (next === dialect.value) return
  const preset = presets.find((p) => p[dialect.value] === expression.value)
  if (
    preset &&
    (expressions.value[next] === defaultCron[next] ||
      presets.some((p) => p[next] === expressions.value[next]))
  ) {
    expressions.value[next] = preset[next]
  }
  dialect.value = next
  calculate()
}
function calculate() {
  attempted.value = true
  now.value = Date.now()
  if (!expression.value.trim()) input.value?.focus()
}
async function submit() {
  calculate()
  await nextTick()
  // Only explicit submissions may move the viewport. Live edits keep the input in place.
  runTable.value?.scrollIntoView({ block: 'nearest' })
}
function fill(value: string) {
  expression.value = value
  calculate()
}
function clear() {
  expression.value = ''
  attempted.value = false
  input.value?.focus()
}
function onEdit() {
  attempted.value = !!expression.value.trim()
  now.value = Date.now()
}
watch(start, () => {
  now.value = Date.now()
})
watch(zone, (next, prev) => {
  start.value = shiftZone(start.value, prev, next)
  now.value = Date.now()
})
// Keep previews current without changing the reference time for a custom start.
let ticking: ReturnType<typeof setInterval>
onActivated(() => {
  now.value = Date.now()
  ticking = setInterval(() => {
    if (!start.value.trim() && runs.value.length && runs.value[0].ms <= Date.now()) now.value = Date.now()
  }, 1000)
})
onDeactivated(() => clearInterval(ticking))

const hints = [
  ['*', '匹配所在字段的所有值'],
  [',', '列出多个值，例如 1,3,5'],
  ['-', '限定范围，例如 MON-FRI'],
  ['/', '指定步长，例如 */5 表示每 5 个单位'],
  ['?', '用于日期或星期字段，表示不指定'],
  ['L', '月末，或某月最后一个指定的星期几'],
  ['W', '最近的周一至周五，例如 15W'],
  ['#', '第几个星期几，例如 FRI#3 表示第三个周五'],
]
</script>

<template>
  <div class="cron-page">
    <div class="page-title">
      <h1>Crontab 执行时间计算</h1>
      <ZonePicker />
    </div>
    <div class="cron-grid" :class="{ 'has-next': runs.length }">
      <form class="card cron-form" @submit.prevent="submit">
        <div class="form-head">
          <div class="segmented dialect-tabs" role="group" aria-label="表达式类型">
            <button
              v-for="(name, key) in dialectNames"
              :key="key"
              type="button"
              :aria-pressed="dialect === key"
              @click="switchDialect(key)"
            >
              {{ key === 'linux' ? name : 'Java (' + name + ')' }}
            </button>
          </div>
          <div class="origin">
            <span>起始时间</span>
            <DateBox v-model="start" label="起始时间" placeholder="从现在开始" :invalid="!!origin.error" />
          </div>
        </div>
        <div class="expr-row">
          <div class="control expression" :class="{ invalid: attempted && (parsed.error || output.error) }">
            <Terminal :size="22" />
            <input
              ref="input"
              v-model="expression"
              aria-label="Cron 表达式"
              autocomplete="off"
              :spellcheck="false"
              class="mono"
              placeholder="输入 Cron 表达式"
              :aria-invalid="attempted && !!parsed.error"
              @input="onEdit"
            />
            <button v-if="expression" type="button" aria-label="清空表达式" class="icon-btn" @click="clear">
              <X :size="17" />
            </button>
            <CopyButton :text="expression" label="复制表达式" :disabled="!expression.trim()" />
          </div>
          <button type="submit" class="button primary compute">
            <Play :size="17" />
            计算时间
          </button>
        </div>
        <p
          v-if="error && attempted"
          role="alert"
          class="flex items-center gap-2 error mt-3 text-sm break-all"
        >
          <CircleAlert :size="16" />
          {{ error }}
        </p>
        <div class="shortcuts">
          <span class="quick-label">
            <Zap :size="15" />
            常用
          </span>
          <button
            v-for="p in presets"
            :key="p.title"
            type="button"
            class="preset"
            :aria-pressed="expression === p[dialect]"
            @click="fill(p[dialect])"
          >
            {{ p.title }}
          </button>
          <button type="button" class="text-btn help-link" @click="syntax = true">
            <BookOpen :size="16" />
            语法速查
          </button>
        </div>
      </form>

      <section class="card run-card">
        <div class="section-title">
          <h2>
            <ListOrdered :size="20" />
            未来 {{ runs.length || 7 }} 次执行时间
          </h2>
          <CopyButton
            :text="runs.map(copyText).join('\n')"
            label="复制全部"
            show-label
            class="small"
            :disabled="!runs.length"
          />
        </div>
        <template v-if="runs.length">
          <table ref="runTable" class="runs" aria-label="执行时间列表">
            <thead>
              <tr>
                <th>
                  执行时间
                  <span class="small-zone">/ {{ currentZone.title }}</span>
                </th>
                <th>星期</th>
                <th :title="baseTime">距起始时间</th>
                <th><span class="sr-only">复制</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) of runs" :key="row.ms">
                <td>
                  <div class="run-time">
                    <span>{{ row.date }}</span>
                    <strong>{{ row.time }}</strong>
                    <small v-if="containsFold">UTC{{ row.offset }}</small>
                  </div>
                </td>
                <td>{{ row.weekday }}</td>
                <td :title="baseTime">{{ distance(row.ms) }}</td>
                <td><CopyButton :text="copyText(row)" :label="`复制第 ${i + 1} 次执行时间`" /></td>
              </tr>
            </tbody>
          </table>
          <p v-if="runs.length < 7" class="empty-note">
            <Info :size="15" />
            指定范围内已无后续执行时间
          </p>
        </template>
        <div v-else class="run-empty">
          <CalendarClock :size="32" />
          <span>{{ error && attempted ? '修正输入后即可预览执行时间' : '输入表达式或选择常用规则' }}</span>
        </div>
      </section>

      <section v-if="runs.length" class="card next-event time-banner">
        <CalendarArt :date="runs[0].date" />
        <div class="event-readout">
          <h2>
            <span class="event-light"></span>
            下次执行
          </h2>
          <div class="next-value">
            <strong class="mono">{{ runs[0].time }}</strong>
            <CopyButton :text="copyText(runs[0])" label="复制下次执行时间" />
          </div>
          <div class="event-meta">
            {{ runs[0].date }}
            <span>{{ runs[0].weekday }}</span>
            <span v-if="containsFold">UTC{{ runs[0].offset }}</span>
          </div>
        </div>
      </section>

      <section class="card breakdown">
        <div class="analysis-banner">
          <h2>
            <ScanText :size="19" />
            表达式解析
          </h2>
          <p>{{ summary || '等待有效的表达式' }}</p>
        </div>
        <table class="fields">
          <thead>
            <tr>
              <th>字段</th>
              <th>取值</th>
              <th>含义</th>
            </tr>
          </thead>
          <tbody v-if="visible.length">
            <tr v-for="p of visible" :key="p.field">
              <td>{{ label[p.field] }}</td>
              <td>
                <code>{{ p.raw }}</code>
              </td>
              <td>{{ describeField(p) }}</td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr v-for="field in order" :key="field">
              <td>{{ label[field] }}</td>
              <td>—</td>
              <td>{{ bounds(field, dialect).join(' – ') }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>

    <DialogBox v-if="syntax" :title="dialectNames[dialect] + ' 语法速查'" @close="syntax = false">
      <div class="hint-fields">
        <div v-for="field in order" :key="field">
          <span>{{ label[field] }}{{ field === 'year' ? '（可选）' : '' }}</span>
          <code>{{ bounds(field, dialect).join('–') }}</code>
        </div>
      </div>
      <p class="hint-info">
        {{
          dialect === 'quartz'
            ? '1 为周日，7 为周六。日期和星期必须有一项为 ?。'
            : dialect === 'spring'
              ? '0 和 7 都为周日。日期和星期均指定时，需要同时满足。'
              : '0 和 7 都为周日。日期和星期都指定具体值时，满足任一即可。'
        }}
        月份和星期支持 JAN、MON 等英文缩写。
      </p>
      <div
        v-for="[symbol, text] of hints.slice(0, dialect === 'linux' ? 4 : 8)"
        :key="symbol"
        class="hint-row"
      >
        <code>{{ symbol }}</code>
        {{ text }}
      </div>
      <p class="muted mt-4 text-xs">
        只预览触发时间，不执行任务。夏令时跳过的时刻不列出，重复时刻按各自的 UTC 偏移列出。
      </p>
    </DialogBox>
  </div>
</template>

<style scoped src="./cron.css"></style>
