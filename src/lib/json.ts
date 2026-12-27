// Keep each token as text. Using JS numbers or assigning object properties
// would round large IDs, reorder integer-like keys and lose duplicate names.
export interface JsonNode {
  kind: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null'
  raw: string
  at: number
  key?: string
  children?: JsonNode[]
}
export class JsonIssue extends Error {
  readonly line: number
  readonly column: number
  readonly at: number
  constructor(text: string, at: number, reason: string) {
    super(reason)
    this.at = at
    const prefix = text.slice(0, at)
    this.line = prefix.split(/\r\n?|\n/).length
    this.column = at - Math.max(prefix.lastIndexOf('\n'), prefix.lastIndexOf('\r'))
  }
}

export interface JsonDocument {
  root: JsonNode
  warning?: JsonIssue
}

export function parseJson(text: string): JsonDocument {
  let pos = 0
  let duplicate: JsonIssue | undefined
  const number = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
  function fail(reason: string, at = pos): never {
    throw new JsonIssue(text, at, reason)
  }
  function skip() {
    while (pos < text.length && /[ \n\r\t]/.test(text[pos])) pos++
  }
  function stringToken(): string {
    const start = pos++
    while (pos < text.length) {
      const c = text[pos++]
      if (c === '"') return text.slice(start, pos)
      if (c === '\\') {
        const escape = text[pos++]
        if (escape === 'u') {
          if (!/^[\da-f]{4}$/i.test(text.slice(pos, pos + 4)))
            fail('Unicode 转义需要 4 位十六进制数字', pos - 2)
          pos += 4
        } else if (!escape || !'"\\/bfnrt'.includes(escape)) fail('无效的转义字符', pos - 2)
      } else if (c.charCodeAt(0) < 32) fail('字符串里的换行或控制字符需要转义', pos - 1)
    }
    fail('字符串缺少结束双引号', start)
  }
  function value(depth: number): JsonNode {
    if (depth > 256) fail('嵌套超过 256 层，请精简后重试')
    skip()
    const at = pos
    const c = text[pos]
    if (c === '{' || c === '[') {
      pos++
      const object = c === '{'
      const end = object ? '}' : ']'
      const keys = object ? new Set<string>() : undefined
      const children: JsonNode[] = []
      skip()
      if (text[pos] !== end) {
        while (true) {
          let key: string | undefined
          if (keys) {
            if (text[pos] !== '"') fail('对象的键名需要使用双引号')
            const keyPos = pos
            key = stringToken()
            const name: string = JSON.parse(key)
            if (!duplicate && keys.has(name)) {
              const preview = key.length > 40 ? key.slice(0, 39) + '…' : key
              duplicate = new JsonIssue(text, keyPos, `键名 ${preview} 重复，已保留所有值`)
            }
            keys.add(name)
            skip()
            if (text[pos] !== ':') fail('键名后缺少冒号')
            pos++
          }
          const child = value(depth + 1)
          if (key !== undefined) child.key = key
          children.push(child)
          skip()
          if (text[pos] === end) break
          if (text[pos] !== ',') fail(`此处应为逗号或 ${end}`)
          const comma = pos++
          skip()
          if (text[pos] === end) fail('末尾有多余的逗号', comma)
        }
      }
      pos++
      return { kind: object ? 'object' : 'array', at, raw: c, children }
    }
    if (c === '"') return { kind: 'string', raw: stringToken(), at }
    for (const literal of ['true', 'false', 'null']) {
      if (text.startsWith(literal, pos)) {
        pos += literal.length
        return { kind: literal === 'null' ? 'null' : 'boolean', raw: literal, at }
      }
    }
    number.lastIndex = pos
    const match = number.exec(text)
    if (match) {
      pos = number.lastIndex
      if (pos < text.length && /[\d.eE]/.test(text[pos])) fail('数字格式错误，请检查前导零、小数点或指数')
      return { kind: 'number', raw: match[0], at }
    }
    if (!c) fail('缺少 JSON 值')
    if (c === "'") fail('字符串需要使用双引号')
    if (c === '/') fail('标准 JSON 不支持注释')
    fail('此处需要对象、数组、字符串、数字、布尔值或 null')
  }
  const root = value(0)
  skip()
  if (pos !== text.length) fail('完整 JSON 值之后有多余的内容')
  return { root, warning: duplicate }
}

export const displayToken = (raw: string, preserve: boolean) =>
  !preserve && raw.startsWith('"') ? JSON.stringify(JSON.parse(raw)) : raw

export function serialize(root: JsonNode, indent: 0 | 2 | 4 = 2, preserve = true): string {
  const out: string[] = []
  const colon = indent ? ': ' : ':'
  const line = (depth: number) => (indent ? '\n' + ' '.repeat(indent * depth) : '')
  function emit(node: JsonNode, depth: number) {
    if (node.key !== undefined) out.push(displayToken(node.key, preserve), colon)
    if (!node.children) {
      out.push(displayToken(node.raw, preserve))
      return
    }
    out.push(node.raw)
    node.children.forEach((child, index) => {
      if (index) out.push(',')
      out.push(line(depth + 1))
      emit(child, depth + 1)
    })
    if (node.children.length) out.push(line(depth))
    out.push(node.kind === 'object' ? '}' : ']')
  }
  emit(root, 0)
  return out.join('')
}

export type Mode = 'format' | 'minify' | 'escape' | 'unescape'
export interface JsonResult {
  output: string
  tree?: JsonNode
  warning?: JsonIssue
  error?: JsonIssue
}

export function transformJson(input: string, mode: Mode, indent: 2 | 4, preserve: boolean): JsonResult {
  if (!input.length) return { output: '' }
  if (mode === 'escape') return { output: JSON.stringify(input) }
  try {
    const { root, warning } = parseJson(input)
    if (mode === 'unescape') {
      if (root.kind !== 'string')
        throw new JsonIssue(input, root.at, '反转义需要一个带外层双引号的 JSON 字符串')
      return { output: JSON.parse(root.raw) }
    }
    return { output: serialize(root, mode === 'minify' ? 0 : indent, preserve), tree: root, warning }
  } catch (e) {
    if (e instanceof JsonIssue) return { error: e, output: '' }
    throw e
  }
}
