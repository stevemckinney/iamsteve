import { parse, stringify } from 'yaml'
import type { Kind } from '../shared/kinds'

// The order /new-note and /new-post write them in. Anything else keeps its
// place after these
const note = ['title', 'date', 'status', 'summary']
const orders: Record<Kind, string[]> = {
  note,
  guide: note,
  post: [
    'title',
    'date',
    'lastmod',
    'summary',
    'metadesc',
    'theme',
    'tags',
    'categories',
    'images',
    'large',
    'medium',
    'ogImage',
    'status',
    'codepen',
    'twitter',
    'id',
    'fileroot',
  ],
}

export function read(text: string) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)
  if (!match) return { data: {} as Record<string, unknown>, body: tidy(text) }
  return {
    data: parseData(match[1]),
    body: tidy(text.slice(match[0].length)),
  }
}

// Frontmatter written by hand can be YAML the parser won’t take, such as an
// apostrophe inside single quotes. One note like that mustn’t stop the rest
// loading, so it’s read a line at a time instead, and saving it from the app
// writes it out properly
function parseData(yaml: string): Record<string, unknown> {
  try {
    const data = parse(yaml)
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {
    // Read below
  }
  return Object.fromEntries(
    yaml.split(/\r?\n/).flatMap((line) => {
      const pair = line.match(/^([A-Za-z_][\w-]*):[ \t]*(.*?)[ \t]*$/)
      if (!pair) return []
      return [
        [pair[1], pair[2] ? pair[2].replace(/^(['"])(.*)\1$/, '$2') : null],
      ]
    })
  )
}

// Written as /new-note writes a note, and as Prettier leaves one: single
// quotes, with a straight quote inside doubled, and status bare
export function write(
  data: Record<string, unknown>,
  body: string,
  kind: Kind = 'note'
) {
  const order = orders[kind]
  const keys = [
    ...order.filter((key) => key in data),
    ...Object.keys(data).filter((key) => !order.includes(key)),
  ]
  const lines = keys.flatMap((key) => {
    const value = data[key]
    if (value === undefined || value === '') return []
    // An empty value stays as it was written, such as a summary to fill in
    if (value === null) return `${key}:`
    if (typeof value === 'string') {
      return key === 'status' ? `${key}: ${value}` : `${key}: ${quote(value)}`
    }
    if (Array.isArray(value) && value.every((item) => typeof item === 'string'))
      return `${key}: [${value.map(quote).join(', ')}]`
    if (typeof value === 'number' || typeof value === 'boolean') {
      return `${key}: ${value}`
    }
    return stringify({ [key]: value }).trimEnd()
  })
  const text = tidy(body)
  return `---\n${lines.join('\n')}\n---\n${text ? `\n${text}\n` : ''}`
}

function quote(text: string) {
  return `'${text.replace(/\s*\r?\n\s*/g, ' ').replace(/'/g, "''")}'`
}

// The blank line after the frontmatter and the file’s last newline belong to
// the file, not to what’s written in it
export function tidy(body: string) {
  return body.replace(/^(?:[ \t]*\r?\n)+/, '').replace(/\s+$/, '')
}
