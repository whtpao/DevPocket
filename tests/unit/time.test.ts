import { it, expect } from 'vitest'
import {
  BEIJING,
  clockText,
  convertLines,
  parseClock,
  readStamp,
  shiftZone,
  toStamp,
} from '../../src/lib/time'

it('keeps both instants distinct across a repeated local hour', () => {
  const earlier = shiftZone('2026-11-01 05:30:00', 'UTC', 'America/New_York')
  const later = shiftZone('2026-11-01 06:30:00', 'UTC', 'America/New_York')
  expect(earlier).toBe('2026-11-01 01:30:00')
  expect(later).toBe('2026-11-01 01:30:00-05:00')
  expect(shiftZone(later, 'America/New_York', 'UTC')).toBe('2026-11-01 06:30:00')
  expect(() => parseClock(later, 'UTC')).toThrow('偏移量')
})

it('T1: preserves the instant across zones', () => {
  const { ms } = readStamp('1798378730', 'auto')
  expect(clockText(ms, BEIJING)).toBe('2026-12-27 21:38:50')
  expect(shiftZone('2026-12-27 21:38:50', BEIJING, 'UTC')).toBe('2026-12-27 13:38:50')
  expect(clockText(ms, 'UTC')).toBe('2026-12-27 13:38:50')
})
it('T2: keeps milliseconds', () => {
  const text = '2026-12-27 21:38:50.123'
  const ms = parseClock(text, BEIJING)
  expect(toStamp(ms, 's')).toBe('1798378730')
  expect(toStamp(ms, 'ms')).toBe('1798378730123')
  expect(clockText(readStamp('1798378730123', 'auto').ms, BEIJING, true)).toBe(text)
})
it('T3: supports the epoch and negative values', () => {
  expect(clockText(readStamp('0', 's').ms, BEIJING)).toBe('1970-01-01 08:00:00')
  expect(clockText(readStamp('-1', 's').ms, BEIJING)).toBe('1970-01-01 07:59:59')
  expect(toStamp(-1, 's')).toBe('-1')
  expect(() => readStamp('0', 'auto')).toThrow(/指定/)
})
it('T4: preserves row numbers for invalid inputs', () => {
  const rows = convertLines('1798378730\r\nabc\r\n1798378730123\n', 'toDate', 'auto', 's', BEIJING)
  expect(rows.filter((row) => !row.error)).toHaveLength(2)
  expect(rows[1].line).toBe(2)
  expect(rows[1].error).toBeTruthy()
  expect(rows[2].data).toBe('2026-12-27 21:38:50.123')
  const reverse = convertLines(
    '1970-01-01 08:00:00.001\n\n1970-01-01 08:00:01',
    'toStamp',
    'auto',
    'ms',
    BEIJING,
  )
  expect(reverse.map((row) => row.data)).toEqual(['1', null, '1000'])
})
it('T5: rejects invalid dates, overflow, leap seconds and local gaps', () => {
  for (const text of [
    '2026-02-29 10:00:00',
    '2025-06-31 12:00:00',
    '2026-03-08 02:30:00',
    '2026-01-01 12:00:60',
  ]) {
    expect(() => parseClock(text, 'America/New_York')).toThrow()
  }
  expect(() => readStamp('9'.repeat(35), 'ms')).toThrow(/超出/)
})
