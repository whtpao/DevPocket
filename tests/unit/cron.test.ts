import { describe, expect, it } from 'vitest'
import { BEIJING, parseClock } from '../../src/lib/time'
import { parseCron, type Dialect } from '../../src/lib/cron/parse'
import { nextRuns } from '../../src/lib/cron/next'
import { describe as explain, presets } from '../../src/lib/cron/describe'

const from = '2026-12-27 21:38:50'
const run = (value: string, type: Dialect = 'linux', start = from, zone = BEIJING) =>
  nextRuns(parseCron(value, type), parseClock(start, zone), zone)
const moments = (value: string, type?: Dialect, start?: string) =>
  run(value, type, start).map((r) => r.date + ' ' + r.time)

describe('Crontab', () => {
  it('C1: seven runs at midnight and midday', () => {
    const expression = '0 */12 * * *'
    expect(explain(parseCron(expression, 'linux'))).toBe('每天 00:00 和 12:00 执行')
    expect(moments(expression)).toEqual([
      '2026-12-28 00:00:00',
      '2026-12-28 12:00:00',
      '2026-12-29 00:00:00',
      '2026-12-29 12:00:00',
      '2026-12-30 00:00:00',
      '2026-12-30 12:00:00',
      '2026-12-31 00:00:00',
    ])
  })
  it('C2: excludes the start and handles milliseconds', () => {
    expect(moments('0 */12 * * *', 'linux', '2026-12-28 00:00:00')[0]).toBe('2026-12-28 12:00:00')
    expect(moments('* * * * * *', 'spring', '2026-12-28 00:00:00.999')[0]).toBe('2026-12-28 00:00:01')
  })
  it('C3: weekday numbers differ', () => {
    expect(moments('0 0 9 ? * 1', 'spring')[0]).toBe('2026-12-28 09:00:00')
    expect(moments('0 0 9 ? * 1', 'quartz')[0]).toBe('2027-01-03 09:00:00')
  })
  it('C4: last days and leap years', () => {
    expect(moments('0 0 18 L * ?', 'quartz').slice(0, 3)).toEqual([
      '2026-12-31 18:00:00',
      '2027-01-31 18:00:00',
      '2027-02-28 18:00:00',
    ])
    expect(moments('0 0 29 FEB *')[0]).toBe('2028-02-29 00:00:00')
  })
  it('C5: identifies the wrong field or impossible date', () => {
    expect(() => run('60 * * * *')).toThrow(/分钟.*0 至 59/)
    expect(() => run('0 0 31 2 *')).toThrow('2 月没有 31 日')
    expect(() => run('0 0 31 4,6 *')).toThrow('没有匹配的日期')
  })
  it('C6: returns only remaining dates for an explicit year', () => {
    expect(moments('0 0 9 31 12 ? 2026', 'quartz')).toEqual(['2026-12-31 09:00:00'])
    expect(() => run('0 0 9 31 12 ? 2025', 'quartz')).toThrow('已无后续')
  })
  it('applies OR in Linux and AND in Spring', () => {
    expect(moments('0 9 1 * MON').slice(0, 2)).toEqual(['2026-12-28 09:00:00', '2027-01-01 09:00:00'])
    expect(moments('0 0 9 1 * MON', 'spring')[0]).toBe('2027-02-01 09:00:00')
  })
  it('supports nearest weekday, nth weekday and last weekday', () => {
    expect(moments('0 0 9 1W MAY ?', 'quartz')[0]).toBe('2027-05-03 09:00:00')
    expect(moments('0 0 9 ? JAN 6#3', 'quartz')[0]).toBe('2027-01-15 09:00:00')
    expect(moments('0 0 9 ? JAN FRIL', 'spring')[0]).toBe('2027-01-29 09:00:00')
    expect(moments('0 0 9 LW FEB ?', 'spring')[0]).toBe('2027-02-26 09:00:00')
  })
  it('handles lists, steps, and both Sunday aliases', () => {
    expect(moments('0,30 9-13/2 * * 0,7').slice(0, 3)).toEqual([
      '2027-01-03 09:00:00',
      '2027-01-03 09:30:00',
      '2027-01-03 11:00:00',
    ])
  })
  it('all presets work consistently for all three dialects', () => {
    for (const p of presets) {
      expect(moments(p.spring, 'spring')).toEqual(moments(p.linux))
      expect(moments(p.quartz, 'quartz')).toEqual(moments(p.linux))
    }
  })
  it('rejects malformed fields without guessing', () => {
    for (const bad of [
      '*/0 * * * *',
      '*/a * * * *',
      '0/2 * * * *',
      '7 * * * ?',
      '0 * * * 8',
      '0- * * * *',
      '2 * * * * sh',
    ]) {
      expect(() => run(bad)).toThrow()
    }
    expect(() => run('0 0 0 * * *', 'quartz')).toThrow('需要且只能')
    expect(() => run('0 0 0 ? * 0', 'quartz')).toThrow(/1 至 7/)
    expect(() => run('0 0 0 ? * 4#6', 'spring')).toThrow(/序号/)
  })
  it('skips a DST gap and visits both offsets during a fold', () => {
    const zone = 'America/New_York'
    const spring = run('30 2 * * *', 'linux', '2026-03-07 04:00:00', zone)
    expect(spring[0].date).toBe('2026-03-09')
    const fall = run('30 1 * * *', 'linux', '2026-11-01 00:00:00', zone)
    expect(fall[0].time).toBe(fall[1].time)
    expect(fall[1].ms - fall[0].ms).toBe(3_600_000)
  })
})
