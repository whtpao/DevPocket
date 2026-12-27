import { Temporal } from '@js-temporal/polyfill'
import { inZone, WEEKDAYS } from '../time'
import { CronError, type Schedule, type Special } from './parse'

const dayMs = 86_400_000

function specialDay(rule: Special, date: number, dow: number, length: number) {
  switch (rule.kind) {
    case 'last':
      return date === length - rule.offset
    case 'nth':
      return dow === rule.day && (rule.nth === 'last' ? date + 7 > length : Math.ceil(date / 7) === rule.nth)
    case 'near': {
      const n = rule.date === 'last' ? length : rule.date
      if (n > length) return false
      const weekday = (dow + n - date + 35) % 7
      if (weekday === 6) return date === (n === 1 ? 3 : n - 1)
      if (weekday === 0) return date === (n === length ? n - 2 : n + 1)
      return date === n
    }
  }
}

export function usesOr({ fields, dialect }: Schedule) {
  return dialect === 'linux' && !fields.day.raw.startsWith('*') && !fields.weekday.raw.startsWith('*')
}

function matchesDate(schedule: Schedule, date: number, dow: number, length: number): boolean {
  const { day, weekday } = schedule.fields
  const dom = day.values.includes(date) || day.specials.some((rule) => specialDay(rule, date, dow, length))
  const week =
    weekday.values.includes(dow) || weekday.specials.some((rule) => specialDay(rule, date, dow, length))
  return usesOr(schedule) ? dom || week : dom && week
}

// Split a local date into constant-offset intervals. This skips missing wall times
// and visits both instances of a repeated hour in chronological order.
function dailyIntervals(date: Temporal.PlainDate, zone: string) {
  let start = date.toZonedDateTime(zone)
  const end = date.add({ days: 1 }).toZonedDateTime(zone)
  const intervals: Array<{ startMs: number; endMs: number; offsetMs: number }> = []
  while (start.epochMilliseconds < end.epochMilliseconds) {
    const switchAt =
      start.offsetNanoseconds === end.offsetNanoseconds ? null : start.getTimeZoneTransition('next')
    const stop = switchAt && switchAt.epochMilliseconds < end.epochMilliseconds ? switchAt : end
    intervals.push({
      startMs: start.epochMilliseconds,
      endMs: stop.epochMilliseconds,
      offsetMs: start.offsetNanoseconds / 1e6,
    })
    start = stop
  }
  return intervals
}

export type Execution = { ms: number; date: string; weekday: string; time: string; offset: string }

function execution(ms: number, zone: string): Execution {
  const z = inZone(ms, zone)
  return {
    ms,
    date: z.toPlainDate().toString(),
    weekday: WEEKDAYS[z.dayOfWeek % 7],
    time: z.toPlainTime().toString({ smallestUnit: 'second' }),
    offset: z.offset,
  }
}

export function nextRuns(schedule: Schedule, after: number, zone: string, limit = 7): Execution[] {
  const { year, month, day, hour, minute, second } = schedule.fields
  const initial = inZone(after, zone)
  const runs: Execution[] = []
  const first = initial.year
  const fixed = !year.any || schedule.visible.includes(year)
  // The Gregorian calendar repeats every 400 years. Skip excluded months and dates
  // rather than scanning seconds for sparse or impossible schedules.
  const end = Math.min(9999, fixed ? year.values.at(-1)! : first + 400)
  if (month.values.length === 1 && day.values.length === 1 && !day.specials.length && !usesOr(schedule)) {
    const m = month.values[0]
    const length = new Date(Date.UTC(2000, m, 0)).getUTCDate()
    if (day.values[0] > length) throw new CronError(`${m} 月没有 ${day.values[0]} 日，请调整日期`, 'day')
  }
  for (let y = first; y <= end; y++) {
    if (fixed && !year.values.includes(y)) continue
    for (const m of month.values) {
      if (y === first && m < initial.month) continue
      const begin = y === first && m === initial.month ? initial.day : 1
      const calendar = new Date(0)
      calendar.setUTCFullYear(y, m, 0)
      const length = calendar.getUTCDate()
      const lastMs = calendar.getTime()
      const lastDow = calendar.getUTCDay()
      for (let d = begin; d <= length; d++) {
        const dow = (lastDow + d - length + 35) % 7
        if (!matchesDate(schedule, d, dow, length)) continue
        const date = Temporal.PlainDate.from({ year: y, month: m, day: d })
        for (const { startMs, endMs, offsetMs } of dailyIntervals(date, zone)) {
          const midnight = lastMs - (length - d) * dayMs - offsetMs
          const minMs = Math.max(startMs, after + 1)
          if (minMs >= endMs) continue
          for (const h of hour.values) {
            const hourMs = midnight + h * 3_600_000
            if (hourMs + 3_600_000 <= minMs || hourMs >= endMs) continue
            for (const min of minute.values) {
              const minuteMs = hourMs + min * 60_000
              if (minuteMs + 60_000 <= minMs || minuteMs >= endMs) continue
              for (const sec of second.values) {
                const ms = minuteMs + sec * 1000
                if (ms < minMs || ms >= endMs) continue
                runs.push(execution(ms, zone))
                if (runs.length >= limit) return runs
              }
            }
          }
        }
      }
    }
  }
  if (!runs.length) {
    throw new CronError(fixed ? '指定年份内已无后续执行时间' : '没有匹配的日期，请检查日期、月份和星期')
  }
  return runs
}
