import { pad } from '../time'
import { dayRule, type Part, type Schedule, type Dialect } from './parse'
import { usesOr } from './next'

export const presets = [
  { title: '每 5 分钟', linux: '*/5 * * * *', spring: '0 */5 * * * *', quartz: '0 0/5 * * * ?' },
  { title: '每小时', linux: '0 * * * *', spring: '0 0 * * * *', quartz: '0 0 * * * ?' },
  { title: '每天 9 点', linux: '0 9 * * *', spring: '0 0 9 * * *', quartz: '0 0 9 * * ?' },
  {
    title: '周一至周五 9 点',
    linux: '0 9 * * 1-5',
    spring: '0 0 9 * * MON-FRI',
    quartz: '0 0 9 ? * MON-FRI',
  },
  { title: '每月 1 日', linux: '0 0 1 * *', spring: '0 0 0 1 * *', quartz: '0 0 0 1 * ?' },
]
export const defaultCron: Record<Dialect, string> = {
  linux: '0 */12 * * *',
  spring: '0 0 */12 * * *',
  quartz: '0 0 0/12 * * ?',
}

const unit = { month: '月', year: '年', minute: '分钟', hour: '小时', second: '秒', weekday: '天', day: '日' }

function step(part: Part) {
  const n = Number(/^(?:\*|0)\/(\d+)$/.exec(part.raw)?.[1])
  const period = part.field === 'hour' ? 24 : 60
  return n && period % n === 0 ? n : undefined
}
export function describeField(part: Part) {
  const { field, any, values, raw } = part
  if (raw === '?') return '不指定'
  if (any)
    return {
      second: '每秒',
      minute: '每分钟',
      hour: '每小时',
      day: '每天',
      month: '每月',
      weekday: '不限星期',
      year: '每年',
    }[field]
  if (field === 'day' || field === 'weekday') return dayRule(part)
  if (['minute', 'hour', 'second'].includes(field) && step(part)) return `每 ${step(part)} ${unit[field]}`
  const list = values.length <= 6 ? values.join('、') : raw
  if (field === 'hour') return list + ' 时'
  if (field === 'second' || field === 'minute') return `第 ${list} ${unit[field]}`
  return `${list} ${unit[field]}`
}

function timeRule({ fields: { second, minute, hour } }: Schedule): string {
  const s = second.values,
    m = minute.values,
    h = hour.values
  const whole = s.length === 1 && s[0] === 0
  if (hour.any && minute.any) {
    if (second.any) return '每秒'
    if (whole) return '每分钟'
    if (step(second)) return `每 ${step(second)} 秒`
    return '每分钟的' + describeField(second)
  }
  if (hour.any && whole) {
    if (step(minute)) return `每 ${step(minute)} 分钟`
    if (m.length === 1 && m[0] === 0) return '每小时整点'
    return '每小时的' + describeField(minute)
  }
  if (h.length * m.length * s.length <= 4) {
    const times = h.flatMap((hour) =>
      m.flatMap((min) => s.map((sec) => `${pad(hour)}:${pad(min)}` + (whole ? '' : `:${pad(sec)}`))),
    )
    return times.join(times.length === 2 ? ' 和 ' : '、')
  }
  if (step(hour) && whole && m.length === 1 && m[0] === 0) return describeField(hour) + '的整点'
  return [describeField(hour), describeField(minute), whole ? '' : describeField(second)]
    .filter(Boolean)
    .join('，')
}

export function describe(schedule: Schedule): string {
  const { year, month, day, weekday } = schedule.fields
  const date = !day.any ? (month.any ? '每月' : '') + dayRule(day) : ''
  const dow = !weekday.any ? dayRule(weekday) : ''
  const condition = date && dow ? (usesOr(schedule) ? `${date}或${dow}` : `${date}且为${dow}`) : date || dow
  const time = timeRule(schedule)
  const prefix = [
    year.any ? '' : describeField(year),
    month.any ? '' : describeField(month),
    condition || (time.startsWith('每') ? '' : '每天'),
  ]
    .filter(Boolean)
    .join(' ')
  const gap = /\d$/.test(time) ? ' ' : ''
  return `${prefix ? prefix + ' ' : ''}${time}${gap}执行${time.startsWith('每') ? '一次' : ''}`
}
