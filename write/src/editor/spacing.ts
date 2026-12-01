import { syntaxTree } from '@codemirror/language'
import {
  EditorSelection,
  EditorState,
  StateField,
  type Extension,
  type Line,
  type Range,
} from '@codemirror/state'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'

// A block at the top level of the note, or null for a blank line
type Block = ReturnType<typeof blockAt>

// The room above and below each kind of block, in rem, as a note on
// iamsteve.me has it. Where two meet, the larger wins, as margins do
const room: Record<string, [number, number]> = {
  ATXHeading1: [1.5, 0.5],
  ATXHeading2: [1.5, 0.5],
  ATXHeading3: [1.25, 0.5],
  ATXHeading4: [1, 0.5],
  BulletList: [0, 0.75],
  OrderedList: [0, 0.75],
  Blockquote: [1, 1],
  FencedCode: [2, 2],
  CodeBlock: [2, 2],
}
const paragraph: [number, number] = [0, 0.5]
// A component keeps the room a figure does, or more
const components: Record<string, number> = { CodeFigure: 2, Chat: 1.5 }

const gapLine = Decoration.line({ class: 'cm-blank' })
const atom = Decoration.mark({})

interface Layout {
  decorations: DecorationSet
  // Where the caret skips, over each run of gaps
  atoms: DecorationSet
}

// Paragraphs are written a line each, with the blank line Markdown wants
// between them. The blank lines are gaps, which take no room and which the
// caret skips, and the space between blocks goes above the block below, as
// a note on the site spaces them. A blank line between two gaps is a new
// paragraph with nothing written in it yet, which the caret stops on
export function spaceBlocks(state: EditorState): Layout {
  const { doc } = state
  // Blank lines in code are the code’s own
  const code = new Set<number>()
  syntaxTree(state).iterate({
    enter(node) {
      if (node.name === 'FencedCode' || node.name === 'CodeBlock') {
        const last = doc.lineAt(node.to).number
        for (let n = doc.lineAt(node.from).number; n <= last; n++) code.add(n)
        return false
      }
      // Only lists and quotes have blocks inside them
      return node.name === 'Document' || /List|Blockquote/.test(node.name)
    },
  })
  const blank = (n: number) => !code.has(n) && !doc.line(n).text.trim()

  // In a run of blank lines, gaps and paragraphs take turns, with a gap
  // next to the block above and below, so what’s written in one is a
  // paragraph of its own. At the top or foot of the note, a run ends on a
  // paragraph for the caret, and a lone blank line there is a line break
  const gap: boolean[] = []
  for (let n = 1; n <= doc.lines; n++) {
    if (!blank(n)) continue
    let end = n
    while (end < doc.lines && blank(end + 1)) end++
    const above = n > 1
    const below = end < doc.lines
    for (let line = n; line <= end; line++) {
      gap[line] =
        above && below
          ? (line - n) % 2 === 0 || line === end
          : above
          ? (line - n) % 2 === 0 && line !== end
          : below
          ? (end - line) % 2 === 0 && line !== n
          : false
    }
    n = end
  }

  const decorations: Range<Decoration>[] = []
  const atoms: Range<Decoration>[] = []
  let start = 0
  // The block of the last line that isn’t a gap, or undefined at the top
  let previous: Block | undefined
  for (let n = 1; n <= doc.lines; n++) {
    const line = doc.line(n)
    if (gap[n]) {
      decorations.push(gapLine.range(line.from))
      // From the end of the line above the run to the start of the one
      // below, so Backspace takes the run in one go
      if (!gap[n - 1]) start = doc.line(n - 1).to
      if (!gap[n + 1]) atoms.push(atom.range(start, doc.line(n + 1).from))
      continue
    }
    const block = blank(n) ? null : blockAt(state, line)
    const after = gap[n - 1] === true
    const starts = block ? block.from === line.from : after
    if (previous !== undefined && (after || starts)) {
      const space = between(state, previous, block, after)
      // Paragraphs after the first are indented, as on the site
      const indent = starts && (!block || block.name === 'Paragraph')
      const spec: { class?: string; attributes?: Record<string, string> } = {}
      if (indent) spec.class = 'cm-indent'
      if (space) spec.attributes = { style: `--cm-space: ${space}rem` }
      if (indent || space)
        decorations.push(Decoration.line(spec).range(line.from))
    }
    previous = block
  }
  return {
    decorations: Decoration.set(decorations),
    atoms: Decoration.set(atoms),
  }
}

// The block a line is part of, at the top level of the note
function blockAt(state: EditorState, line: Line) {
  let node = syntaxTree(state).resolveInner(line.from, 1)
  while (node.parent?.parent) node = node.parent
  return node.parent ? node : null
}

// The room above a block, from the one before it. The parts of one block,
// such as a loose list’s items, are a paragraph apart, and what’s inside a
// component, such as a code figure’s code, sits close
function between(
  state: EditorState,
  above: Block,
  below: Block,
  after: boolean
) {
  if (above && below && above.from === below.from)
    return after ? paragraph[1] : 0
  if (opens(state, above) || closes(state, below)) return 0
  return Math.max(roomOf(state, above)[1], roomOf(state, below)[0])
}

function roomOf(state: EditorState, block: Block): [number, number] {
  if (block?.name !== 'HTMLBlock')
    return (block && room[block.name]) || paragraph
  const space = components[tagOf(state, block)] ?? 1
  return [space, space]
}

// The component a block of HTML opens or closes
function tagOf(state: EditorState, block: NonNullable<Block>) {
  return (
    /^<\/?([A-Z][\w.]*)/.exec(state.sliceDoc(block.from, block.to))?.[1] ?? ''
  )
}

// A component that goes on past its first block, such as a code figure
// around its code
function opens(state: EditorState, block: Block) {
  if (block?.name !== 'HTMLBlock') return false
  const text = state.sliceDoc(block.from, block.to)
  const tag = tagOf(state, block)
  return (
    !!tag &&
    !text.startsWith('</') &&
    !/\/>\s*$/.test(text) &&
    !text.includes(`</${tag}>`)
  )
}

function closes(state: EditorState, block: Block) {
  return (
    block?.name === 'HTMLBlock' &&
    /^<\/[A-Z][\w.]*>\s*$/.test(state.sliceDoc(block.from, block.to))
  )
}

const layout = StateField.define<Layout>({
  create: spaceBlocks,
  update: (value, tr) =>
    tr.docChanged || syntaxTree(tr.startState) !== syntaxTree(tr.state)
      ? spaceBlocks(tr.state)
      : value,
  provide: (field) => [
    EditorView.decorations.from(field, (value) => value.decorations),
    EditorView.atomicRanges.of((view) => view.state.field(field).atoms),
  ],
})

// CodeMirror keeps its own moves, taps and clicks off a gap. This keeps the
// caret off one however else it gets there, such as by iOS’s keyboard
// trackpad, as what’s typed there would join the paragraphs either side
const keepOff = EditorState.transactionFilter.of((tr) => {
  if (!tr.selection || tr.docChanged) return tr
  const { atoms } = tr.startState.field(layout)
  let moved = false
  const ranges = tr.selection.ranges.map((range) => {
    if (!range.empty) return range
    let pos = range.head
    atoms.between(pos, pos, (from, to) => {
      if (from < pos && pos < to) pos = pos - from < to - pos ? from : to
    })
    if (pos === range.head) return range
    moved = true
    return EditorSelection.cursor(pos)
  })
  if (!moved) return tr
  const selection = EditorSelection.create(ranges, tr.selection.mainIndex)
  return [tr, { selection, sequential: true }]
})

export const spacing: Extension = [layout, keepOff]
