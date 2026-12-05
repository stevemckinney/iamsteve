// Reads and writes the site’s components in a note’s MDX, from the list of
// their props in components/mdx-props.js
import { mdxProps } from '../../../components/mdx-props.js'

export type Value = string | number | boolean

export interface Option {
  value: Value
  label: string
}

export interface PropSpec {
  name: string
  label: string
  // A tweet’s address fills in the rest of the form from X
  type: 'text' | 'choice' | 'icon' | 'tweet'
  options?: (Value | Option)[]
  default?: Value
}

export interface ComponentSpec {
  name: string
  label: string
  inline?: boolean
  props: PropSpec[]
  content?:
    | { type: 'code' }
    | { type: 'text'; label: string }
    | { type: 'list'; name: string; label: string; props: PropSpec[] }
}

export interface Values {
  props: Record<string, Value>
  // A list’s items, such as a chat’s messages, each with its props and text
  items?: { props: Record<string, Value>; text: string }[]
  // Code’s language comes from the fence, and what’s in it here
  code?: string
  // Markdown between the tags, such as a tweet’s words
  text?: string
}

export interface Found {
  spec: ComponentSpec
  from: number
  to: number
  values: Values
}

export const specs = mdxProps as ComponentSpec[]

export function options(prop: PropSpec): Option[] {
  return (prop.options ?? []).map((option) =>
    typeof option === 'object'
      ? option
      : {
          value: option,
          label: String(option)
            .replace(/^./, (c) => c.toUpperCase())
            .replace(/-/g, ' '),
        }
  )
}

export function defaults(spec: ComponentSpec): Values {
  const props = (list: PropSpec[]) =>
    Object.fromEntries(
      list
        .filter((prop) => prop.default !== undefined)
        .map((prop) => [prop.name, prop.default!])
    )
  return {
    props: props(spec.props),
    items:
      spec.content?.type === 'list'
        ? [{ props: props(spec.content.props), text: '' }]
        : undefined,
    code: spec.content?.type === 'code' ? '' : undefined,
    text: spec.content?.type === 'text' ? '' : undefined,
  }
}

// The component around a place in the text, if there is one
export function findComponent(text: string, at: number): Found | null {
  const names = specs.map((spec) => spec.name).join('|')
  const start = new RegExp(`<(${names})(?=[\\s/>])`, 'g')
  for (const match of text.matchAll(start)) {
    const from = match.index!
    if (from > at) break
    const spec = specs.find((spec) => spec.name === match[1])!
    const open = readTag(text, from)
    if (!open) continue
    let to = open.end
    let inner = ''
    if (!open.selfClosing) {
      const close = text.indexOf(`</${spec.name}>`, open.end)
      if (close === -1) continue
      inner = text.slice(open.end, close)
      to = close + spec.name.length + 3
    }
    if (at < from || at > to) continue
    return { spec, from, to, values: readValues(spec, open.props, inner) }
  }
  return null
}

export function writeComponent(spec: ComponentSpec, values: Values) {
  const open = `<${spec.name}${attributes(spec.props, values.props)}`
  const content = spec.content
  if (!content) return `${open} />`
  if (content.type === 'code') {
    const language = String(values.props.language ?? '')
    const code = (values.code ?? '').replace(/\s+$/, '')
    return `${open}>\n\n\`\`\`${language}\n${code}\n\`\`\`\n\n</${spec.name}>`
  }
  if (content.type === 'text') {
    return `${open}>\n\n${(values.text ?? '').trim()}\n\n</${spec.name}>`
  }
  const items = (values.items ?? [])
    .filter((item) => item.text.trim())
    .map(
      (item) =>
        `  <${content.name}${attributes(content.props, item.props)}>${item.text
          .trim()
          .replace(/\s*\n\s*/g, ' ')}</${content.name}>`
    )
  return `${open}>\n${items.join('\n')}\n</${spec.name}>`
}

// Props as JSX writes them: text in quotes, numbers and true or false in
// braces. A choice left at its default stays out, as the component falls
// back to it anyway
function attributes(list: PropSpec[], props: Record<string, Value>) {
  return list
    .filter((prop) => {
      const value = props[prop.name]
      if (value === undefined || value === '') return false
      return prop.type !== 'choice' || value !== prop.default
    })
    .map((prop) => {
      const value = props[prop.name]
      if (value === true) return ` ${prop.name}`
      if (typeof value === 'string')
        return ` ${prop.name}="${value.replace(/"/g, '&quot;')}"`
      return ` ${prop.name}={${value}}`
    })
    .join('')
}

function readValues(
  spec: ComponentSpec,
  props: Record<string, Value>,
  inner: string
): Values {
  const values: Values = { props: { ...defaults(spec).props, ...props } }
  const content = spec.content
  if (content?.type === 'code') {
    const fence = inner.match(/```([^\n`]*)\n([\s\S]*?)\n?```/)
    values.code = fence ? fence[2] : ''
    if (fence?.[1] && !values.props.language)
      values.props.language = fence[1].trim()
  }
  if (content?.type === 'text') values.text = inner.trim()
  if (content?.type === 'list') {
    const item = new RegExp(`<${content.name}(?=[\\s/>])`, 'g')
    values.items = []
    for (const match of inner.matchAll(item)) {
      const open = readTag(inner, match.index!)
      if (!open) continue
      const close = inner.indexOf(`</${content.name}>`, open.end)
      const text =
        open.selfClosing || close === -1
          ? ''
          : inner.slice(open.end, close).trim()
      values.items.push({
        props: {
          ...defaults({ ...spec, props: content.props }).props,
          ...open.props,
        },
        text,
      })
    }
  }
  return values
}

// An opening tag from its <, with its props: "text", 'text', {24}, {true},
// or a name alone for true. Quotes and braces can hold a >
export function readTag(text: string, from: number) {
  const name = text.slice(from).match(/^<([A-Za-z][\w.]*)/)
  if (!name) return null
  let at = from + name[0].length
  const props: Record<string, Value> = {}
  while (at < text.length) {
    const rest = text.slice(at)
    const space = rest.match(/^\s*/)![0].length
    at += space
    if (text.startsWith('/>', at))
      return { props, end: at + 2, selfClosing: true }
    if (text[at] === '>') return { props, end: at + 1, selfClosing: false }
    const key = text.slice(at).match(/^[A-Za-z_:][\w:.-]*/)
    if (!key) return null
    at += key[0].length
    if (text[at] !== '=') {
      props[key[0]] = true
      continue
    }
    at++
    const quote = text[at]
    if (quote === '"' || quote === "'") {
      const end = text.indexOf(quote, at + 1)
      if (end === -1) return null
      props[key[0]] = text.slice(at + 1, end).replace(/&quot;/g, '"')
      at = end + 1
    } else if (quote === '{') {
      let depth = 0
      let end = at
      for (; end < text.length; end++) {
        if (text[end] === '{') depth++
        if (text[end] === '}' && --depth === 0) break
      }
      props[key[0]] = expression(text.slice(at + 1, end).trim())
      at = end + 1
    } else {
      const bare = text.slice(at).match(/^[^\s>]+/)
      if (!bare) return null
      props[key[0]] = bare[0]
      at += bare[0].length
    }
  }
  return null
}

function expression(source: string): Value {
  if (source === 'true' || source === 'false') return source === 'true'
  if (/^-?\d+(\.\d+)?$/.test(source)) return Number(source)
  const string = source.match(/^(["'`])([\s\S]*)\1$/)
  return string ? string[2] : `{${source}}`
}
