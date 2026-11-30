import { parse, stringify } from 'yaml'

// The order /new-note writes them in. Anything else a note has keeps its
// place after these
const order = ['title', 'date', 'status', 'summary']

export function read(text: string) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)
  if (!match) return { data: {} as Record<string, unknown>, body: tidy(text) }
  return {
    data: (parse(match[1]) ?? {}) as Record<string, unknown>,
    body: tidy(text.slice(match[0].length)),
  }
}

// Written as /new-note writes a note, and as Prettier leaves one: single
// quotes, with a straight quote inside doubled, and status bare
export function write(data: Record<string, unknown>, body: string) {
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
      return key === 'status'
        ? `${key}: ${value}`
        : `${key}: '${value.replace(/\s*\r?\n\s*/g, ' ').replace(/'/g, "''")}'`
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return `${key}: ${value}`
    }
    return stringify({ [key]: value }).trimEnd()
  })
  const text = tidy(body)
  return `---\n${lines.join('\n')}\n---\n${text ? `\n${text}\n` : ''}`
}

// The blank line after the frontmatter and the file’s last newline belong to
// the file, not to what’s written in it
function tidy(body: string) {
  return body.replace(/^(?:[ \t]*\r?\n)+/, '').replace(/\s+$/, '')
}
