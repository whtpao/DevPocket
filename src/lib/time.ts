import { Temporal } from '@js-temporal/polyfill'

export const BEIJING = 'Asia/Shanghai'
export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
export type Unit = 's' | 'ms'
export type InputUnit = 'auto' | Unit
export type Direction = 'toDate' | 'toStamp'
export const pad = (n: number) => String(n).padStart(2, '0')

export function inZone(ms: number, zone: string) {
  return Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone)
}

export function clockText(ms: number, zone: string, fractional = false): string {
  const z = inZone(ms, zone)
  if (z.year < 1 || z.year > 9999) throw new Error('日期超出 0001 至 9999 年的范围')
  const date = z.toPlainDate().toString()
  const time = `${pad(z.hour)}:${pad(z.minute)}:${pad(z.second)}`
  return `${date} ${time}` + (fractional ? '.' + String(z.millisecond).padStart(3, '0') : '')
}

export function parseClock(text: string, zone: string): number {
  const s = text.trim()
  if (!s) throw new Error('请输入日期时间')
  const match = /^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)([+-]\d{2}:\d{2}(?::\d{2})?)?$/.exec(
    s,
  )
  if (!match) {
    throw new Error('请按 YYYY-MM-DD HH:mm:ss 输入，可附加毫秒')
  }
  if (s.startsWith('0000') || Number(s.slice(17, 19)) > 59) throw new Error('日期或时间不存在')
  let wall: Temporal.PlainDateTime
  try {
    wall = Temporal.PlainDateTime.from(match[1])
  } catch {
    throw new Error('日期或时间不存在，请检查年月日和时分秒')
  }
  // Use the earlier offset for a repeated local time. Reject skipped times instead of normalizing them.
  const value = wall.toZonedDateTime(zone)
  if (!value.toPlainDateTime().equals(wall)) throw new Error('该时区在此时发生时钟跳变，请换一个时间')
  if (!match[2] || value.offset === match[2]) return value.epochMilliseconds
  const later = wall.toZonedDateTime(zone, { disambiguation: 'later' })
  if (later.offset !== match[2]) throw new Error('UTC 偏移量与所选时区不符')
  return later.epochMilliseconds
}

// Preserve the exact instant on a zone switch, even when the local clock repeats an hour.
export function editableClock(ms: number, zone: string, fractional: boolean) {
  const text = clockText(ms, zone, fractional)
  const precisionMs = fractional ? ms : Math.floor(ms / 1000) * 1000
  return parseClock(text, zone) === precisionMs ? text : text + inZone(ms, zone).offset
}

export function toStamp(ms: number, unit: Unit): string {
  return String(unit === 's' ? Math.floor(ms / 1000) : ms)
}

export function readStamp(text: string, unit: InputUnit): { ms: number; unit: Unit } {
  const raw = text.trim()
  if (!raw) throw new Error('请输入时间戳')
  if (!/^[+-]?\d+$/.test(raw)) throw new Error('时间戳须为整数，可带负号')
  const digits = raw.replace(/^[+-]/, '').length
  if (unit === 'auto') {
    if (digits === 10) unit = 's'
    else if (digits === 13) unit = 'ms'
    else throw new Error('无法自动识别单位，请指定秒或毫秒')
  }
  const ms = Number(raw) * (unit === 's' ? 1000 : 1)
  if (!Number.isSafeInteger(ms) || Math.abs(ms) > 253402387200000)
    throw new Error('时间戳超出范围，请检查单位')
  return { ms, unit }
}

export function shiftZone(text: string, from: string, to: string): string {
  if (!text.trim() || from === to) return text
  try {
    return editableClock(parseClock(text, from), to, text.includes('.'))
  } catch {
    return text
  }
}

export type Conversion<T> = { data: T; error: null } | { data: null; error: string }

export function tryValue<T>(fn: () => T): Conversion<T> {
  try {
    return { data: fn(), error: null }
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : '请检查输入' }
  }
}

export function convertLines(
  text: string,
  direction: Direction,
  unit: InputUnit,
  target: Unit,
  zone: string,
) {
  if (!text.length) return []
  const lines = text.split(/\r\n?|\n/)
  // Ignore the line terminator typically included when pasting a column from a spreadsheet.
  if (lines.at(-1) === '') lines.pop()
  return lines.map((source, index) => ({
    line: index + 1,
    source,
    ...tryValue(() => {
      if (direction === 'toStamp') return toStamp(parseClock(source, zone), target)
      const value = readStamp(source, unit)
      return clockText(value.ms, zone, value.unit === 'ms')
    }),
  }))
}
