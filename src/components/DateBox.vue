<script setup lang="ts">
import { ref, computed } from 'vue'
import { CalendarDays, ChevronLeft, ChevronRight, X } from '@lucide/vue'
import { Temporal } from '@js-temporal/polyfill'
import DialogBox from './DialogBox.vue'
import { clockText, parseClock, tryValue, pad, WEEKDAYS } from '../lib/time'
import { zone, currentZone } from '../lib/ui'

const props = defineProps<{ label: string; placeholder?: string; invalid?: boolean }>()
const model = defineModel<string>({ required: true })
const open = ref(false)
const date = ref('')
const time = ref('')
const yearMonth = ref('2000-01')
const calendar = computed(() => Temporal.PlainYearMonth.from(yearMonth.value))
const padding = computed(() => calendar.value.toPlainDate({ day: 1 }).dayOfWeek - 1)
const weekdays = WEEKDAYS.slice(1).concat(WEEKDAYS[0])
const selected = computed(() => tryValue(() => parseClock(`${date.value} ${time.value}`, zone.value)))

function setDate(ms: number) {
  const text = clockText(ms, zone.value)
  date.value = text.slice(0, 10)
  time.value = text.slice(11)
  yearMonth.value = text.slice(0, 7)
}
function show() {
  const valid = tryValue(() => parseClock(model.value, zone.value))
  setDate(valid.data ?? Date.now())
  if (valid.data !== null) time.value = model.value.trim().slice(11)
  open.value = true
}
function move(months: number) {
  const next = calendar.value.add({ months })
  if (next.year < 1 || next.year > 9999) return
  const day = Math.min(Number(date.value.slice(-2)), next.daysInMonth)
  yearMonth.value = next.toString()
  date.value = yearMonth.value + '-' + pad(day)
}
function accept() {
  if (selected.value.error) return
  model.value = `${date.value} ${time.value}`
  open.value = false
}
</script>

<template>
  <div class="date-box control" :class="{ invalid }">
    <button type="button" class="icon-btn" :aria-label="'选择' + label" title="打开日期选择器" @click="show">
      <CalendarDays :size="17" />
    </button>
    <input
      v-model="model"
      :aria-label="label"
      :placeholder="placeholder ?? 'YYYY-MM-DD HH:mm:ss'"
      autocomplete="off"
      spellcheck="false"
    />
    <button v-if="model" type="button" class="icon-btn" :aria-label="'清空' + label" @click="model = ''">
      <X :size="15" />
    </button>
    <DialogBox v-if="open" :title="'选择' + label" class="picker-dialog" @close="open = false">
      <div class="calendar-head">
        <button type="button" class="icon-btn" aria-label="上个月" @click="move(-1)">
          <ChevronLeft :size="18" />
        </button>
        <strong>{{ calendar.year }} 年 {{ calendar.month }} 月</strong>
        <button type="button" class="icon-btn" aria-label="下个月" @click="move(1)">
          <ChevronRight :size="18" />
        </button>
      </div>
      <div class="days-grid">
        <span v-for="d in weekdays" :key="d">{{ d.slice(1) }}</span>
        <i v-for="i in padding" :key="'blank' + i"></i>
        <button
          v-for="d in calendar.daysInMonth"
          :key="d"
          type="button"
          :aria-pressed="date === yearMonth + '-' + pad(d)"
          @click="date = yearMonth + '-' + pad(d)"
        >
          {{ d }}
        </button>
      </div>
      <div class="flex items-center gap-3">
        <span class="muted shrink-0">{{ currentZone.title }}</span>
        <input
          v-model="time"
          class="control mono text-center"
          aria-label="时分秒"
          placeholder="HH:mm:ss"
          @keydown.enter.prevent="accept"
        />
      </div>
      <p v-if="selected.error" class="error mt-2">{{ selected.error }}</p>
      <div class="flex items-center justify-between mt-4">
        <button type="button" class="text-btn" @click="setDate(Date.now())">此刻</button>
        <button type="button" class="button primary" :disabled="!!selected.error" @click="accept">
          确定
        </button>
      </div>
    </DialogBox>
  </div>
</template>
<style scoped>
.date-box {
  padding: 0 6px;
  gap: 5px;
  height: 44px;
  font-variant-numeric: tabular-nums;
}
.date-box > input {
  height: 100%;
}
.date-box > input::placeholder {
  color: var(--muted);
}
.picker-dialog {
  width: min(365px, 100% - 26px);
}
.calendar-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.days-grid {
  margin: 12px 0 18px;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
  text-align: center;
}
.days-grid span {
  color: var(--faint);
  font-size: 13px;
  padding: 4px;
}
.days-grid button {
  border-radius: 7px;
  height: 34px;
}
.days-grid button:hover {
  background: var(--soft);
}
.days-grid button[aria-pressed='true'] {
  background: var(--tint);
  font-weight: 700;
  color: var(--active);
}
</style>
