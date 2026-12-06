import { startCompletion } from '@codemirror/autocomplete'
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

// Makes the line a heading of a level, 2 or 3, or text again with 0. A single
// # would be a second title, and the Process notes action strips it anyway
export const setHeading =
  (level: number): Command =>
  (view) => {
    const { state } = view
    const head = state.selection.main.head
    const line = state.doc.lineAt(head)
    const prefix = line.text.match(/^#{1,6}\s*/)?.[0] ?? ''
    const next = level ? `${'#'.repeat(level)} ` : ''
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

// A citation for the quote the cursor’s in: a last line starting with an em
// dash, which the site shows as the quote’s caption. Outside a quote, the line
// becomes one first, and a quote with a citation already goes to it
export const addCitation: Command = (view) => {
  const quoted = (text: string) => text.startsWith('>')
  const { head } = view.state.selection.main
  if (!quoted(view.state.doc.lineAt(head).text)) toggleQuote(view)
  const { doc } = view.state
  let line = doc.lineAt(view.state.selection.main.head)
  while (line.number < doc.lines && quoted(doc.line(line.number + 1).text)) {
    line = doc.line(line.number + 1)
  }
  if (/^>\s?—/.test(line.text)) {
    view.dispatch({ selection: { anchor: line.to }, scrollIntoView: true })
    return true
  }
  const insert = /^>\s*$/.test(line.text) ? '\n> — ' : '\n>\n> — '
  view.dispatch({
    changes: { from: line.to, insert },
    selection: { anchor: line.to + insert.length },
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  return true
}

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

// The lines a selection touches, or the cursor’s line
function selectedLines(state: EditorState) {
  const { from, to } = state.selection.main
  const lines = []
  for (
    let number = state.doc.lineAt(from).number;
    number <= state.doc.lineAt(to).number;
    number++
  ) {
    lines.push(state.doc.line(number))
  }
  return lines
}

const unit = '  '

// Tab, as iA Writer has it: two spaces at the cursor, or the lines selected
// moved in by two, leaving the empty ones be
export const indent: Command = (view) => {
  const { state } = view
  const range = state.selection.main
  const changes = range.empty
    ? [{ from: range.head, insert: unit }]
    : selectedLines(state)
        .filter((line) => line.text.trim())
        .map((line) => ({ from: line.from, insert: unit }))
  const set = state.changes(changes)
  view.dispatch({
    changes: set,
    selection: range.empty
      ? { anchor: range.head + unit.length }
      : state.selection.map(set, 1),
    scrollIntoView: true,
    userEvent: 'input.indent',
  })
  return true
}

// Shift-Tab: each line out by up to two spaces, or a tab
export const outdent: Command = (view) => {
  const { state } = view
  const changes = selectedLines(state).flatMap((line) => {
    const size = line.text.match(/^(?: {1,2}|\t)/)?.[0].length ?? 0
    return size ? [{ from: line.from, to: line.from + size }] : []
  })
  if (!changes.length) return true
  const set = state.changes(changes)
  view.dispatch({
    changes: set,
    selection: state.selection.map(set),
    scrollIntoView: true,
    userEvent: 'delete.dedent',
  })
  return true
}

// The fenced block the cursor’s in, and the opening line that names its
// language
function fenceAt(state: EditorState) {
  for (
    let node: any = syntaxTree(state).resolveInner(
      state.selection.main.head,
      -1
    );
    node;
    node = node.parent
  ) {
    if (node.name === 'FencedCode') {
      const line = state.doc.lineAt(node.from)
      const open = line.text.match(/^(\s*(?:`{3,}|~{3,}))(.*)$/)
      if (open) return { line, mark: open[1], language: open[2].trim() }
    }
  }
  return null
}

export function codeLanguage(state: EditorState) {
  const fence = fenceAt(state)
  return fence ? fence.language : null
}

// Fences the lines selected, or the cursor’s, as code in a language. In a
// block already, it changes the block’s language instead
export function codeBlock(language: string): Command {
  return (view) => {
    const { state } = view
    const fence = fenceAt(state)
    if (fence) {
      const from = fence.line.from + fence.mark.length
      const set = state.changes({
        from,
        to: fence.line.to,
        insert: language,
      })
      view.dispatch({
        changes: set,
        selection: state.selection.map(set, 1),
        userEvent: 'input.format',
      })
      return true
    }
    const lines = selectedLines(state)
    const start = lines[0]
    const end = lines[lines.length - 1]
    const inner = state.sliceDoc(start.from, end.to)
    const open = `\`\`\`${language}\n`
    const head = state.selection.main.head
    view.dispatch({
      changes: {
        from: start.from,
        to: end.to,
        insert: `${open}${inner}\n\`\`\``,
      },
      // Where it was in the code, now a line down
      selection: { anchor: head + open.length },
      scrollIntoView: true,
      userEvent: 'input.format',
    })
    return true
  }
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
  // With the cursor in the address, the site’s posts and notes are offered
  if (text && !isUrl) startCompletion(view)
  return true
}

// A link to one of the site’s posts or notes, found by its title. Words
// chosen first are kept as the link’s text
export const linkTo: Command = (view) => {
  if (!view.state.selection.main.empty) return insertLink(view)
  const { from } = view.state.selection.main
  view.dispatch({
    changes: { from, insert: '[[' },
    selection: { anchor: from + 2 },
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  startCompletion(view)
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
  // The language of the fenced block the cursor’s in, '' for none named
  language: string | null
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
    language: codeLanguage(state),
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

// Return starts a new paragraph, with the blank line Markdown wants between
// two, where a line break alone would run on into the same paragraph. At
// the end of code or a component it starts one after it. Lists and quotes
// keep the Markdown keymap’s Return, and the inside of code and components
// a plain one
export const insertParagraph: Command = (view) => {
  const { state } = view
  if (state.selection.ranges.length > 1) return false
  const range = state.selection.main
  let block = syntaxTree(state).resolveInner(range.from, -1)
  while (block.parent?.parent) block = block.parent
  const prose =
    !block.parent ||
    block.name === 'Paragraph' ||
    block.name.includes('Heading')
  const end =
    range.empty &&
    range.from === block.to &&
    !/List|Blockquote/.test(block.name)
  if (!prose && !end) return false
  const line = state.doc.lineAt(range.to)
  // The spaces after the caret go, as with a plain Return, so the new
  // paragraph doesn’t start with one
  let to = range.to
  while (to < line.to && /\s/.test(line.text[to - line.from])) to++
  const next =
    line.number < state.doc.lines ? state.doc.line(line.number + 1) : null
  // A line straight after would run on into the new paragraph, so it gets
  // a blank line of its own
  const insert = to === line.to && next?.text.trim() ? '\n\n\n' : '\n\n'
  view.dispatch({
    changes: { from: range.from, to, insert },
    selection: { anchor: range.from + 2 },
    scrollIntoView: true,
    userEvent: 'input',
  })
  return true
}
