import type { EditorState, Line } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

type Command = (view: EditorView) => boolean

export type ListKind = 'bullet' | 'number'

const marker = /^(\s*)([-*+]|\d{1,9}[.)])(\s+|$)/
const unit = '  '

// The lines a selection touches, or the cursor’s line
export function selectedLines(state: EditorState) {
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

// A line of the note as it’s about to be, or a blank one going in without a
// line of its own
interface Row {
  text: string
  line?: Line
}

interface Item {
  kind: ListKind
  // Its number or bullet, such as 2. or -
  mark: string
  // The columns its mark and its text start at
  indent: number
  content: number
  parent?: Item
  // The item before it in the list
  sibling?: Item
  // The first item of its list
  first: Item
  // With a blank line above, or nothing
  clear: boolean
  // How far its text has moved, which what’s inside it follows
  moved: number
}

const columns = (text: string) =>
  text.match(/^\s*/)![0].replace(/\t/g, '    ').length

// Each row’s item, or the one it’s inside
function readItems(rows: Row[]) {
  let open: Item[] = []
  let fence: { mark: string; owner?: Item } | null = null
  let blank = true
  return rows.map(({ text }): { item?: Item; owner?: Item } => {
    if (!text.trim()) {
      blank = true
      return {}
    }
    const clear = blank
    blank = false
    if (fence) {
      const { mark, owner } = fence
      if (text.trim().startsWith(mark)) fence = null
      return { owner }
    }
    const indent = columns(text)
    const inside = open.filter(({ content }) => content <= indent)
    const match = text.match(marker)
    if (match) {
      const parent = inside.at(-1)
      const sibling = open[inside.length]
      const item: Item = {
        kind: /\d/.test(match[2]) ? 'number' : 'bullet',
        mark: match[2],
        indent,
        content: indent + match[2].length + (match[3].length || 1),
        parent,
        sibling,
        first: null!,
        clear,
        moved: 0,
      }
      item.first = sibling?.first ?? item
      open = [...inside, item]
      return { item, owner: parent }
    }
    // A line straight after an item carries it on, however it’s indented,
    // unless it starts something else
    if (clear || /^\s*(#{1,6}\s|>|<|`{3}|~{3})/.test(text)) open = inside
    const mark = text.match(/^\s*(`{3,}|~{3,})/)?.[1]
    if (mark) fence = { mark, owner: inside.at(-1) }
    return { owner: inside.at(-1) }
  })
}

const outermost = (item: Item): Item =>
  item.parent ? outermost(item.parent) : item.first

// Puts the rows in the note, with the lists the changed ones are in numbered
// in order and what’s inside each item lined up with its text. The kinds are
// for the items that change theirs
function dispatchRows(
  view: EditorView,
  rows: Row[],
  isChanged: (row: Row) => boolean,
  userEvent: string,
  kindOf: (item: Item, row: Row) => ListKind | undefined = () => undefined
) {
  const { state } = view
  const read = readItems(rows)
  const lists = new Set<Item>()
  rows.forEach((row, index) => {
    // The one after too, as it might have been in the same list
    const changed = isChanged(row) || (index && isChanged(rows[index - 1]))
    const item = read[index].item ?? read[index].owner
    if (changed && item) lists.add(outermost(item))
  })

  const changes = rows.flatMap((row, index) => {
    const { item, owner } = read[index]
    let { text } = row
    const within = item ?? owner
    if (within && lists.has(outermost(within))) {
      const moved = owner?.moved ?? 0
      let rest = text.trimStart()
      if (item) {
        const { sibling } = item
        const kind = kindOf(item, row) ?? item.kind
        const same = sibling?.kind === kind ? sibling : undefined
        let mark = item.mark
        if (kind === 'number') {
          // A list can start at any number, but only clear of other text
          const own = !item.parent && !sibling && item.clear
          const number = same
            ? parseInt(same.mark) + 1
            : own
            ? parseInt(item.mark) || 1
            : 1
          mark = `${number}${(same ?? item).mark.match(/[.)]$/)?.[0] ?? '.'}`
        } else if (item.kind === 'number' || same) {
          mark = same?.mark ?? '-'
        }
        rest = mark + rest.slice(item.mark.length)
        item.moved = moved + mark.length - item.mark.length
        item.kind = kind
        item.mark = mark
      }
      text = moved
        ? ' '.repeat(Math.max(0, columns(text) + moved)) + rest
        : text.match(/^\s*/)![0] + rest
    }
    const { line } = row
    if (!line) return []
    if (index && !rows[index - 1].line) text = `\n${text}`
    if (text === line.text) return []
    // Only what’s different, so the cursor stays by the same words
    let end = 0
    while (
      end < Math.min(text.length, line.length) &&
      text.at(-1 - end) === line.text.at(-1 - end)
    ) {
      end++
    }
    return {
      from: line.from,
      to: line.to - end,
      insert: text.slice(0, text.length - end),
    }
  })
  const set = state.changes(changes)
  view.dispatch({
    changes: set,
    selection: state.selection.map(set, 1),
    scrollIntoView: true,
    userEvent,
  })
  return true
}

const selects = (lines: Line[]) => {
  const numbers = new Set(lines.map((line) => line.number))
  return ({ line }: Row) => !!line && numbers.has(line.number)
}

function readRows(state: EditorState): Row[] {
  return Array.from({ length: state.doc.lines }, (_, index) => {
    const line = state.doc.line(index + 1)
    return { text: line.text, line }
  })
}

// Makes the lines selected a list, or the list they’re in one of this kind.
// Lines that already are become text again
export const toggleList =
  (kind: ListKind): Command =>
  (view) => {
    const { state } = view
    const rows = readRows(state)
    const read = readItems(rows)
    const all = selectedLines(state)
    const filled = all.filter((line) => line.text.trim())
    const isSelected = selects(filled.length ? filled : all)
    const items = read.flatMap(({ item }, index) =>
      item && isSelected(rows[index]) ? [item] : []
    )

    if (
      items.length &&
      items.length === filled.length &&
      items.every((item) => item.kind === kind)
    ) {
      const next = rows.flatMap((row, index) => {
        if (!isSelected(row)) return [row]
        const text = { ...row, text: row.text.replace(marker, '') }
        const above = rows[index - 1]
        const { parent, sibling } = read[index].item!
        // Straight after an item it would carry that one on
        return (parent || sibling) && above.text.trim() && !isSelected(above)
          ? [{ text: '' }, text]
          : [text]
      })
      return dispatchRows(view, next, isSelected, 'input.format')
    }

    // The whole of a list changes, as one can’t be both
    const lists = new Set(items.map((item) => item.first))
    const changes = new Set(
      rows.filter((_, index) => {
        const { item } = read[index]
        return item && lists.has(item.first)
      })
    )
    const prefix = kind === 'bullet' ? '- ' : '1. '
    const next = rows.map((row, index) =>
      isSelected(row) && !read[index].item
        ? { ...row, text: prefix + row.text.trimStart() }
        : row
    )
    return dispatchRows(view, next, isSelected, 'input.format', (_, row) =>
      changes.has(row) ? kind : undefined
    )
  }

// Moves the lines selected, or the cursor’s, by the columns given for the
// first of them, leaving the empty ones be. An item joins the list it’s moved
// to, so it takes that one’s kind and its next number
function shiftLines(
  view: EditorView,
  shift: (text: string, item?: Item) => string,
  userEvent: string
) {
  const { state } = view
  const rows = readRows(state)
  const read = readItems(rows)
  const isSelected = selects(
    selectedLines(state).filter((line) => line.text.trim())
  )
  const lead = read[rows.findIndex(isSelected)]?.item
  return dispatchRows(
    view,
    rows.map((row) =>
      isSelected(row) ? { ...row, text: shift(row.text, lead) } : row
    ),
    isSelected,
    userEvent,
    (item, row) => (isSelected(row) ? item.sibling?.kind : undefined)
  )
}

// In by two spaces, or under the item before it in a list, where the first
// has nothing to go under
export const indentLines: Command = (view) =>
  shiftLines(
    view,
    (text, item) => {
      if (!item) return unit + text
      const { sibling, indent } = item
      return sibling ? ' '.repeat(sibling.content - indent) + text : text
    },
    'input.indent'
  )

// Out by up to two spaces, or a tab, or as far as the item it’s under
export const outdent: Command = (view) =>
  shiftLines(
    view,
    (text, item) => {
      const size = item?.parent ? item.indent - item.parent.indent : unit.length
      return text.replace(new RegExp(`^(?: {1,${size}}|\\t)`), '')
    },
    'delete.dedent'
  )
