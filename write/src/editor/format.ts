import { syntaxTree } from '@codemirror/language'
import { EditorSelection, type EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

type Command = (view: EditorView) => boolean

// Wraps the selection in a mark, such as ** for bold, or takes it off if it’s
// there. With nothing selected it wraps the word at the cursor, or leaves a
// pair to type into
function toggleMark(mark: string): Command {
  const size = mark.length
  return (view) => {
    const { state } = view
    const update = state.changeByRange((range) => {
      let { from, to } = range
      // Only a word the cursor is inside. At either end of one, the pair
      // goes in to type into, as new words are what’s coming
      const word = range.empty ? state.wordAt(range.head) : null
      if (word && word.from < range.head && range.head < word.to) {
        ;({ from, to } = word)
      }
      const outside =
        state.sliceDoc(from - size, from) === mark &&
        state.sliceDoc(to, to + size) === mark
      if (outside) {
        return {
          changes: [
            { from: from - size, to: from },
            { from: to, to: to + size },
          ],
          range: EditorSelection.range(range.anchor - size, range.head - size),
        }
      }
      const text = state.sliceDoc(from, to)
      if (
        !range.empty &&
        text.length > size * 2 &&
        text.startsWith(mark) &&
        text.endsWith(mark)
      ) {
        return {
          changes: { from, to, insert: text.slice(size, -size) },
          range: EditorSelection.range(from, to - size * 2),
        }
      }
      return {
        changes: [
          { from, insert: mark },
          { from: to, insert: mark },
        ],
        range: EditorSelection.range(range.anchor + size, range.head + size),
      }
    })
    view.dispatch(
      state.update(update, { scrollIntoView: true, userEvent: 'input.format' })
    )
    return true
  }
}

export const toggleBold = toggleMark('**')
export const toggleItalic = toggleMark('_')

// ## then ### then back to a paragraph. A single # would be a second title,
// and the Process notes action strips it anyway
export const cycleHeading: Command = (view) => {
  const { state } = view
  const head = state.selection.main.head
  const line = state.doc.lineAt(head)
  const prefix = line.text.match(/^#{1,6}\s*/)?.[0] ?? ''
  const level = prefix.trim().length
  const next = level === 2 ? '### ' : level === 3 ? '' : '## '
  const offset = Math.max(0, head - line.from - prefix.length)
  view.dispatch({
    changes: { from: line.from, to: line.from + prefix.length, insert: next },
    selection: { anchor: line.from + next.length + offset },
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  return true
}

// Starts or ends each selected line with a prefix, such as a list’s - or a
// quote’s >
function togglePrefix(prefix: string, pattern: RegExp): Command {
  return (view) => {
    const { state } = view
    const { from, to } = state.selection.main
    const lines = []
    for (
      let number = state.doc.lineAt(from).number;
      number <= state.doc.lineAt(to).number;
      number++
    ) {
      lines.push(state.doc.line(number))
    }
    const filled = lines.filter((line) => line.text.trim())
    const remove =
      filled.length > 0 && filled.every((line) => pattern.test(line.text))
    const changes = (filled.length ? filled : lines).map((line) => {
      const current = line.text.match(pattern)?.[0]
      if (remove) return { from: line.from, to: line.from + current!.length }
      return current
        ? { from: line.from, to: line.from + current.length, insert: prefix }
        : { from: line.from, insert: prefix }
    })
    const set = state.changes(changes)
    view.dispatch({
      changes: set,
      selection: state.selection.map(set, 1),
      scrollIntoView: true,
      userEvent: 'input.format',
    })
    return true
  }
}

export const toggleList = togglePrefix('- ', /^\s*(?:[-*+]|\d+[.)])\s+/)
export const toggleQuote = togglePrefix('> ', /^>\s?/)

// Code in a line, or a fenced block when the selection runs over lines or
// the line is empty
export const toggleCode: Command = (view) => {
  const { state } = view
  const range = state.selection.main
  const start = state.doc.lineAt(range.from)
  const end = state.doc.lineAt(range.to)
  if (start.number === end.number && (start.text.trim() || !range.empty)) {
    return toggleMark('`')(view)
  }
  const inner = state.sliceDoc(start.from, end.to)
  view.dispatch({
    changes: {
      from: start.from,
      to: end.to,
      insert: `\`\`\`\n${inner}\n\`\`\``,
    },
    // On the fence, where the language goes
    selection: { anchor: start.from + 3 },
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  return true
}

export const insertLink: Command = (view) => {
  const { state } = view
  const { from, to } = state.selection.main
  const text = state.sliceDoc(from, to)
  const isUrl = /^https?:\/\/\S+$/.test(text)
  const insert = isUrl ? `[](${text})` : `[${text}]()`
  // In the brackets for words, or the brackets for the address
  const anchor = isUrl || !text ? from + 1 : from + text.length + 3
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor },
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  return true
}

export interface Formats {
  bold: boolean
  italic: boolean
  code: boolean
  link: boolean
  heading: number
  list: boolean
  quote: boolean
}

// What the cursor sits in, so the bar can show it
export function activeFormats(state: EditorState): Formats {
  const head = state.selection.main.head
  const names = new Set<string>()
  for (
    let node: any = syntaxTree(state).resolveInner(head, -1);
    node;
    node = node.parent
  ) {
    names.add(node.name)
  }
  const line = state.doc.lineAt(head).text
  return {
    bold: names.has('StrongEmphasis'),
    italic: names.has('Emphasis'),
    code: names.has('InlineCode') || names.has('FencedCode'),
    link: names.has('Link'),
    heading: line.match(/^(#{2,6})\s/)?.[1].length ?? 0,
    list: names.has('BulletList') || names.has('OrderedList'),
    quote: names.has('Blockquote'),
  }
}

// Return on a list item or quote line with nothing in it ends the list or
// quote, leaving the blank line Markdown needs before what follows, or the
// next paragraph would carry on the last item
export const endBlock: Command = (view) => {
  const { state } = view
  const range = state.selection.main
  if (!range.empty) return false
  const line = state.doc.lineAt(range.head)
  if (range.head !== line.to || !/^\s*(?:[-*+]|\d+[.)]|>)\s*$/.test(line.text))
    return false
  const above = line.number > 1 ? state.doc.line(line.number - 1).text : ''
  const insert = above.trim() ? '\n' : ''
  view.dispatch({
    changes: { from: line.from, to: line.to, insert },
    selection: { anchor: line.from + insert.length },
    scrollIntoView: true,
    userEvent: 'input',
  })
  return true
}
