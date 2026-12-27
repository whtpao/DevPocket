import { expect, it } from 'vitest'
import { parseJson, serialize, transformJson } from '../../src/lib/json'

it('J1: preserves large IDs, spelling, whitespace and property order', () => {
  const text = '{"id":9007199254740993,"items":[true,null,"a  b"],"1":1.23e+04,"0":-0}'
  const result = transformJson(text, 'format', 4, true)
  expect(result.output).toContain('    "id": 9007199254740993,')
  expect(result.tree?.children?.[1].children).toHaveLength(3)
  expect(transformJson(result.output, 'minify', 2, true).output).toBe(text)
})
it('J2: locates the trailing comma in the original input', () => {
  const result = transformJson('{"a":1,}', 'format', 2, true)
  expect(result.error).toMatchObject({ at: 6, line: 1, column: 7 })
  expect(result.error?.message).toMatch(/逗号/)
  expect(result.output).toBe('')
  expect(transformJson('{\n  "x": true,\n}', 'format', 2, true).error).toMatchObject({ line: 2, column: 12 })
})
it('J3: string quoting is reversible, one level at a time', () => {
  const source = '{"a":1}'
  const encoded = transformJson(source, 'escape', 2, true).output
  expect(encoded).toBe('"{\\"a\\":1}"')
  expect(transformJson(encoded, 'unescape', 2, true).output).toBe(source)
  expect(transformJson(source, 'unescape', 2, true).error).toBeTruthy()
})
it('J4: optionally humanizes unicode and keeps JSON valid', () => {
  const source = '{"name":"\\u4e2d\\u6587","escaped":"\\n\\t\\\""}'
  const root = parseJson(source).root
  expect(serialize(root, 0, true)).toBe(source)
  expect(serialize(root, 2, false)).toContain('"中文"')
  expect(JSON.parse(serialize(root, 2, false))).toEqual(JSON.parse(source))
})
it('J5: preserves and warns on duplicates, including equivalent key escapes', () => {
  for (const text of ['{"a":1,"a":2}', '{"a":1,"\\u0061":2}', '{"__proto__":0,"__proto__":1}']) {
    const result = transformJson(text, 'minify', 2, true)
    expect(result.output).toBe(text)
    expect(result.warning?.message).toContain('重复')
    expect(result.tree?.children).toHaveLength(2)
  }
  expect(parseJson('[{"a":1},{"a":2}]').warning).toBeUndefined()
})
it('accepts all JSON root kinds, including falsy scalars', () => {
  for (const text of ['null', 'false', '-0', '[]', '{}', '"\\""', '""', '1.23e1234']) {
    expect(serialize(parseJson(text).root, 0)).toBe(text)
  }
})
it('rejects malformed JSON', () => {
  for (const text of [
    '[1,]',
    '[',
    '{',
    '01',
    '1.',
    '1e',
    '-.1',
    'undefined',
    '{"x":NaN}',
    '["a" "b"]',
    '{a:0}',
    '[] {}',
    '"\\x61"',
    '"\\u123"',
    '"a\n"',
    '/*x*/1',
    '[1,,2]',
    'nullx',
    '[1]\u00a0',
    ' '.repeat(8),
    '['.repeat(300),
  ]) {
    expect(() => parseJson(text)).toThrow()
  }
})
