import { WEEKDAYS } from '../time'

export type Dialect = 'linux' | 'spring' | 'quartz'
export const dialectNames = { linux: 'Linux', spring: 'Spring', quartz: 'Quartz' } as const
export const label = {
  second: '秒',
  minute: '分钟',
  hour: '小时',
  day: '日期',
  month: '月份',
  weekday: '星期',
  year: '年份',
}
export type Field = keyof typeof label
const range: Record<Field, [number, number]> = {
  second: [0, 59],
  minute: [0, 59],
  hour: [0, 23],
  day: [1, 31],
  month: [1, 12],
  weekday: [0, 7],
  year: [1970, 2099],
}
const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const weekdays = 'SUN MON TUE WED THU FRI SAT'.split(' ')
export type Special =
  | { kind: 'last'; offset: number }
  | { kind: 'near'; date: number | 'last' }
  | { kind: 'nth'; day: number; nth: number | 'last' }

export type Part = {
  field: Field
  raw: string
  values: number[]
  specials: Special[]
  any: boolean
}

export type Schedule = {
  dialect: Dialect
  fields: Record<Field, Part>
  visible: Part[]
}

export class CronError extends Error {
  readonly field?: Field
  constructor(message: string, field?: Field) {
    super(message)
    this.field = field
  }
}

export function fieldOrder(type: Dialect, includeYear = false): Field[] {
  const names: Field[] = ['minute', 'hour', 'day', 'month', 'weekday']
  if (type !== 'linux') names.unshift('second')
  if (type === 'quartz' && includeYear) names.push('year')
  return names
}

export function bounds(field: Field, type: Dialect): [number, number] {
  return field === 'weekday' && type === 'quartz' ? [1, 7] : range[field]
}

function parseField(raw: string, field: Field, type: Dialect): Part {
  const [min, max] = bounds(field, type)
  const isWeek = field === 'weekday'
  const quartz = type === 'quartz'
  const extended = type !== 'linux'
  const text = raw.toUpperCase()
  const invalid = (why: string): never => {
    throw new CronError(`${label[field]}字段「${raw}」${why}`, field)
  }
  const read = (token: string) => {
    if (field === 'month' && months.includes(token)) return months.indexOf(token) + 1
    if (isWeek && weekdays.includes(token)) return weekdays.indexOf(token) + min
    if (!/^\d+$/.test(token)) return invalid('的语法不受支持，请查看语法速查')
    const n = Number(token)
    if (n < min || n > max) return invalid(`超出范围，请输入 ${min} 至 ${max}`)
    return n
  }
  const normalize = (n: number) => (isWeek ? (n - min) % 7 : n)
  const values = new Set<number>()
  const specials: Special[] = []
  if (text.includes('?') && !(extended && (field === 'day' || isWeek) && text === '?')) {
    invalid('不支持此处的问号')
  }
  const items = text === '?' ? ['*'] : text.split(',')
  for (const item of items) {
    if (!item) invalid('不能包含空的列表项')
    if (extended && field === 'day') {
      const last = /^L(?:-(\d+))?$/.exec(item)
      const near = /^(L|\d+)W$/.exec(item)
      if (last) {
        const offset = Number(last[1] || 0)
        if (offset > 30) invalid('的月末偏移量须在 0 至 30 之间')
        specials.push({ kind: 'last', offset })
        continue
      }
      if (near) {
        specials.push({ kind: 'near', date: near[1] === 'L' ? 'last' : read(near[1]) })
        continue
      }
    }
    if (extended && isWeek) {
      if (quartz && item === 'L') {
        values.add(6)
        continue
      }
      const match = /^([A-Z]{3}|\d+)(?:L|#(\d+))$/.exec(item)
      if (match) {
        const nth = match[2] === undefined ? 'last' : Number(match[2])
        if (nth !== 'last' && (nth < 1 || nth > 5)) invalid('的序号须在 1 至 5 之间')
        specials.push({ kind: 'nth', day: normalize(read(match[1])), nth })
        continue
      }
    }
    const [base, stepText, ...rest] = item.split('/')
    const step = stepText === undefined ? 1 : Number(stepText)
    if (
      rest.length ||
      (stepText !== undefined && !/^\d+$/.test(stepText)) ||
      !Number.isSafeInteger(step) ||
      step < 1
    ) {
      invalid('的步长必须为正整数')
    }
    let lo = min
    let hi = max
    if (base !== '*') {
      const ends = base.split('-')
      if (ends.length > 2) invalid('的范围格式错误')
      lo = read(ends[0])
      if (ends.length === 2) {
        hi = read(ends[1])
        if (isWeek && !quartz && ends[1] === 'SUN' && lo > 0) hi = 7
        if (lo > hi) invalid('的范围起点不能大于终点')
      } else if (stepText === undefined) hi = lo
      else if (!extended) invalid('需在范围或 * 后指定步长')
    } else if (isWeek && !quartz) hi = 6
    for (let n = lo; n <= hi; n += step) values.add(normalize(n))
  }
  if (quartz && specials.length && items.length > 1) invalid('不能混用特殊规则与列表')
  return {
    field,
    raw,
    values: [...values].sort((a, b) => a - b),
    specials,
    any: text === '*' || text === '?',
  }
}

export function parseCron(expression: string, dialect: Dialect): Schedule {
  const input = expression.trim()
  if (!input) throw new CronError('请输入 Cron 表达式')
  if (input.length > 512) throw new CronError('表达式过长，请精简至 512 个字符以内')
  const parts = input.split(/\s+/)
  const order = fieldOrder(dialect, parts.length === 7)
  if (order.length !== parts.length) {
    const count = dialect === 'quartz' ? '6 或 7' : order.length
    throw new CronError(
      `${dialectNames[dialect]} 需要 ${count} 个字段，当前为 ${parts.length} 个，请仅输入时间规则`,
    )
  }
  const visible = order.map((field, i) => parseField(parts[i], field, dialect))
  const fields = Object.fromEntries(visible.map((p) => [p.field, p])) as Record<Field, Part>
  fields.second ??= parseField('0', 'second', dialect)
  fields.year ??= parseField('*', 'year', dialect)
  if (dialect === 'quartz' && (fields.day.raw === '?') === (fields.weekday.raw === '?')) {
    throw new CronError('Quartz 的日期和星期字段需要且只能有一项为 ?，如 0 0 9 * * ?')
  }
  return { dialect, fields, visible }
}

export function dayRule(part: Part): string {
  if (part.any) return part.raw === '?' ? '不指定' : '不限'
  const items = part.specials.map((s) => {
    if (s.kind === 'last') return s.offset ? `月末前 ${s.offset} 天` : '最后一天'
    if (s.kind === 'near') return s.date === 'last' ? '最后一个工作日' : `最接近 ${s.date} 日的工作日`
    return (s.nth === 'last' ? '最后一个' : `第 ${s.nth} 个`) + WEEKDAYS[s.day]
  })
  if (part.values.length) {
    if (part.field === 'weekday') {
      const v = part.values
      const continuous = v.length > 2 && v.every((n, i) => n === v[0] + i)
      items.unshift(
        continuous ? `${WEEKDAYS[v[0]]}至${WEEKDAYS[v.at(-1)!]}` : v.map((n) => WEEKDAYS[n]).join('、'),
      )
    } else items.unshift(`${part.values.join('、')} 日`)
  }
  return items.join('、')
}
