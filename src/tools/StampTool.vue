<script setup lang="ts">
import { computed, ref, watch, onActivated, onDeactivated } from 'vue'
import { ArrowRight, CalendarDays, Clock3, Pause, Play, Zap, X } from '@lucide/vue'
import ZonePicker from '../components/ZonePicker.vue'
import DateBox from '../components/DateBox.vue'
import UnitPicker from '../components/UnitPicker.vue'
import CopyButton from '../components/CopyButton.vue'
import CalendarArt from '../components/CalendarArt.vue'
import BatchConverter from './BatchConverter.vue'
import { currentZone, zone } from '../lib/ui'
import {
  clockText,
  editableClock,
  inZone,
  parseClock,
  readStamp,
  shiftZone,
  toStamp,
  tryValue,
  WEEKDAYS,
  type InputUnit,
  type Unit,
} from '../lib/time'

const tick = ref(Date.now())
const live = ref(true)
const displayUnit = ref<Unit>('s')
const liveStamp = computed(() => toStamp(tick.value, displayUnit.value))
const liveText = computed(() => clockText(Math.floor(tick.value / 1000) * 1000, zone.value))
const batch = ref(false)
const stamp = ref(liveStamp.value)
const unit = ref<InputUnit>('auto')
const dateText = ref(editableClock(tick.value, zone.value, false))
const fromStamp = computed(() =>
  tryValue(() => {
    const val = readStamp(stamp.value, unit.value)
    const text = clockText(val.ms, zone.value, val.unit === 'ms')
    const z = inZone(val.ms, zone.value)
    return { text, weekday: WEEKDAYS[z.dayOfWeek % 7], offset: z.offset, unit: val.unit }
  }),
)
const fromDate = computed(() => tryValue(() => parseClock(dateText.value, zone.value)))
const outputs = computed(() => {
  const ms = fromDate.value.data
  return [
    { name: '秒', value: ms === null ? '' : toStamp(ms, 's') },
    { name: '毫秒', value: ms === null ? '' : toStamp(ms, 'ms') },
  ]
})
function fillStamp() {
  unit.value = 'auto'
  stamp.value = liveStamp.value
}
function fillDate() {
  dateText.value = editableClock(tick.value, zone.value, displayUnit.value === 'ms')
}
function toggleClock() {
  live.value = !live.value
  if (live.value) tick.value = Date.now()
}
let timer: ReturnType<typeof setInterval>
function startClock() {
  clearInterval(timer)
  if (live.value) {
    tick.value = Date.now()
    timer = setInterval(
      () => {
        const next = Date.now()
        if (displayUnit.value === 'ms' || Math.floor(tick.value / 1000) !== Math.floor(next / 1000))
          tick.value = next
      },
      displayUnit.value === 'ms' ? 60 : 200,
    )
  }
}
let active = false
onActivated(() => {
  active = true
  startClock()
})
onDeactivated(() => {
  active = false
  clearInterval(timer)
})
watch([displayUnit, live], () => {
  if (active) startClock()
})
watch(zone, (next, prev) => {
  dateText.value = shiftZone(dateText.value, prev, next)
})
</script>

<template>
  <div class="stamp-page">
    <div class="page-title">
      <h1>时间戳转换</h1>
      <ZonePicker />
    </div>
    <section class="card live-panel time-banner">
      <CalendarArt :date="liveText.slice(0, 10)" />
      <div class="live-left">
        <div class="live-label" :class="{ paused: !live }">
          <i class="event-light"></i>
          当前时间戳
          <span v-if="!live">已暂停</span>
        </div>
        <div class="live-digits">
          <strong class="mono" data-testid="clock">{{ liveStamp }}</strong>
          <CopyButton :text="liveStamp" label="复制当前时间戳" />
        </div>
        <div class="live-date">
          {{ liveText }}
          <span>·</span>
          {{ currentZone.title }}
        </div>
      </div>
      <div class="live-actions">
        <div class="segmented compact" role="group" aria-label="时钟单位">
          <button :aria-pressed="displayUnit === 's'" @click="displayUnit = 's'">秒</button>
          <button :aria-pressed="displayUnit === 'ms'" @click="displayUnit = 'ms'">毫秒</button>
        </div>
        <button class="button" @click="toggleClock">
          <Pause v-if="live" :size="15" />
          <Play v-else :size="15" />
          {{ live ? '暂停' : '继续' }}
        </button>
      </div>
    </section>

    <div class="mode-select" role="group" aria-label="转换方式">
      <button :aria-pressed="!batch" @click="batch = false">单个转换</button>
      <button :aria-pressed="batch" @click="batch = true">批量转换</button>
    </div>

    <div v-show="!batch" class="convert-grid">
      <section class="card converter">
        <h2>
          <Clock3 :size="19" />
          时间戳
          <ArrowRight :size="17" />
          日期时间
        </h2>
        <div class="field-label">
          <label for="stamp">时间戳</label>
          <button class="text-btn" aria-label="填入当前时间戳" @click="fillStamp">
            <Zap :size="14" />
            填入当前
          </button>
        </div>
        <div class="stamp-input">
          <div class="control" :class="{ invalid: !!stamp && fromStamp.error }">
            <input
              id="stamp"
              v-model="stamp"
              class="mono"
              type="text"
              autocomplete="off"
              spellcheck="false"
              placeholder="输入时间戳"
            />
            <button v-if="stamp" class="icon-btn" aria-label="清空时间戳" @click="stamp = ''">
              <X :size="16" />
            </button>
          </div>
          <UnitPicker v-model="unit" label="时间戳单位" allow-auto />
        </div>
        <div class="result-title">转换结果</div>
        <div class="result-box" aria-live="polite">
          <template v-if="fromStamp.data">
            <div class="result-line">
              <span class="mono date-output">{{ fromStamp.data.text }}</span>
              <CopyButton :text="fromStamp.data.text" label="复制日期时间" />
            </div>
            <p class="date-meta">
              {{ fromStamp.data.weekday }}
              <span>·</span>
              UTC{{ fromStamp.data.offset }}
              <span>·</span>
              {{ fromStamp.data.unit === 'ms' ? '毫秒' : '秒' }}
            </p>
          </template>
          <p v-else-if="stamp" class="error" role="alert">{{ fromStamp.error }}</p>
          <p v-else class="muted">输入后自动转换</p>
        </div>
      </section>
      <section class="card converter">
        <h2>
          <CalendarDays :size="19" />
          日期时间
          <ArrowRight :size="17" />
          时间戳
        </h2>
        <div class="field-label">
          <span>日期时间</span>
          <button class="text-btn" aria-label="填入当前日期时间" @click="fillDate">
            <Zap :size="14" />
            填入当前
          </button>
        </div>
        <DateBox v-model="dateText" label="日期时间" :invalid="!!dateText && !!fromDate.error" />
        <div class="result-title">转换结果</div>
        <div class="result-box" aria-live="polite">
          <template v-if="fromDate.data !== null">
            <div v-for="out in outputs" :key="out.name" class="result-line">
              <span class="out-unit">{{ out.name }}</span>
              <span class="mono">{{ out.value }}</span>
              <CopyButton :text="out.value" :label="'复制' + out.name + '时间戳'" />
            </div>
          </template>
          <p v-else-if="dateText" class="error" role="alert">{{ fromDate.error }}</p>
          <p v-else class="muted">输入后自动转换</p>
        </div>
      </section>
    </div>
    <BatchConverter v-show="batch" />
  </div>
</template>

<style scoped>
.live-panel {
  justify-content: space-between;
  padding: 20px 28px;
}
.live-panel .calendar-art {
  right: 29%;
  height: 97%;
  max-width: 22%;
}
.live-actions {
  display: flex;
  gap: 14px;
  align-items: center;
}
.live-actions .segmented {
  background: #02162f38;
  padding: 4px;
}
.live-actions .segmented button {
  height: 32px;
  padding-inline: 18px;
  font-size: 14px;
  color: #fff;
}
.live-actions .segmented button[aria-pressed='true'] {
  color: #3844cc;
  background: #fff;
}
.live-actions .button {
  height: 40px;
  background: #161e6866;
  border-color: #ffffff55;
  color: white;
}
.live-actions .button:hover:not(:disabled) {
  background: #161e6888;
  border-color: #ffffff88;
  color: white;
}
.live-label {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 550;
}
.paused i {
  background: #d6dfe5;
  box-shadow: none;
}
.paused span {
  font-size: 12px;
}
.live-digits {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 4px 0 5px;
}
.live-digits strong {
  font-size: 38px;
  font-weight: 615;
  letter-spacing: -1.3px;
  line-height: 1.3;
}
.live-date,
.date-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.live-date {
  color: #f1f4ff;
}
.date-meta {
  color: var(--output-muted);
}
.mode-select {
  display: flex;
  margin: 22px 0 var(--gap);
  gap: 8px;
}
.mode-select button {
  padding: 8px 18px;
  border: 1px solid transparent;
  border-radius: 8px;
  color: var(--muted);
  font-size: 14px;
  font-weight: 550;
}
.mode-select button[aria-pressed='true'] {
  background: var(--paper);
  color: var(--strong);
  border-color: var(--line);
  box-shadow: var(--shadow);
}
.mode-select button:hover {
  background: var(--hover);
}
.convert-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--gap);
}
.converter {
  padding: var(--pad);
}
.converter h2 svg:first-child {
  color: var(--active);
  background: var(--tint);
  padding: 5px;
  width: 28px;
  height: 28px;
  border-radius: 8px;
}
h2 svg:nth-child(2) {
  color: var(--muted);
}
.field-label,
.result-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
  margin: 19px 0 7px;
}
.field-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.field-label .text-btn {
  color: var(--active);
  gap: 4px;
}
.stamp-input {
  display: flex;
  gap: 9px;
}
.stamp-input .control {
  height: 44px;
  flex: 1;
  padding-right: 6px;
  font-size: 15px;
}
.stamp-input .select-wrap {
  height: 44px;
  width: 116px;
  justify-content: space-between;
  border-color: var(--input);
}
.date-box {
  font-size: 15px;
}
.result-title {
  margin: 24px 0 10px;
}
.result-box {
  background: var(--output);
  border: 1px solid var(--output-line);
  border-radius: 10px;
  padding: 14px 14px 14px 18px;
  min-height: 111px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 9px;
}
.result-line {
  display: flex;
  align-items: center;
  gap: 11px;
  font-size: 17px;
  font-weight: 560;
}
.result-line .mono,
.result-line .icon-btn {
  color: var(--strong);
}
.result-line .mono {
  font-weight: 590;
}
.result-line .icon-btn:hover {
  background: var(--tint);
}
.out-unit {
  color: var(--output-muted);
  font-size: 13px;
  width: 32px;
  font-weight: 450;
}
.result-line .icon-btn {
  margin-left: auto;
}
.date-output {
  letter-spacing: -0.25px;
  overflow-wrap: anywhere;
}
@media (min-width: 821px) {
  .converter {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: clamp(24px, 3vw, 44px);
    padding-block: 19px;
  }
  .field-label {
    margin: 8px 0 5px;
  }
  .result-title {
    grid-area: 1 / 2;
    align-self: center;
    margin: 0;
  }
  .result-box {
    grid-area: 2 / 2 / 4;
    margin-top: 8px;
    padding: 8px 14px 8px 18px;
    min-height: 0;
    gap: 3px;
  }
}
@media (max-width: 1330px) {
  .live-panel .calendar-art {
    right: 31%;
    max-width: 19%;
  }
}
@media (max-width: 979px) {
  .live-panel .calendar-art {
    display: none;
  }
  .live-digits strong {
    font-size: 32px;
  }
  .result-line {
    font-size: 15px;
  }
  .stamp-input .select-wrap {
    width: 104px;
    font-size: 13px;
    padding-inline: 9px;
  }
}

@media (max-width: 640px) {
  .live-panel {
    padding: 17px;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }
  .live-panel .calendar-art {
    display: block;
    right: 1%;
    bottom: 2px;
    max-width: 31%;
    height: 74px;
  }
  .live-digits strong {
    font-size: clamp(25px, 7.3vw, 32px);
  }
  .live-digits {
    gap: 5px;
  }
  .live-actions {
    gap: 8px;
  }
  .live-actions .button {
    height: 35px;
    padding-inline: 10px;
    font-size: 13px;
    gap: 4px;
  }
  .live-actions .segmented button {
    padding-inline: 12px;
    font-size: 13px;
    height: 27px;
  }
  .mode-select {
    margin: 14px 0;
  }
  .mode-select button {
    padding: 7px 14px;
    font-size: 14px;
  }
  .result-box {
    padding: 12px;
    min-height: 85px;
    gap: 4px;
  }
  .result-title {
    margin: 17px 0 7px;
  }
  .result-line {
    font-size: 14px;
    gap: 5px;
  }
  .result-line .mono {
    letter-spacing: -0.4px;
  }
  .field-label {
    margin-top: 11px;
  }
  .stamp-input .select-wrap {
    width: 92px;
    padding-inline: 7px;
    gap: 3px;
  }
  .stamp-input .control {
    padding-left: 9px;
    gap: 3px;
  }
  .stamp-input input {
    font-size: 14px;
  }
  .date-box :deep(input) {
    font-size: 14px;
  }
}
@media (max-width: 375px) {
  .live-panel .calendar-art {
    display: none;
  }
  .live-digits strong {
    font-size: 24px;
  }
  .live-digits {
    gap: 2px;
  }
  .date-output {
    font-size: 13px;
    letter-spacing: -0.55px;
  }
}
</style>
