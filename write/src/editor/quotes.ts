import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

// Code, a component’s props and a link’s address keep straight quotes
const literal = new Set([
  'InlineCode',
  'FencedCode',
  'CodeBlock',
  'CodeText',
  'HTMLBlock',
  'HTMLTag',
  'URL',
  'Comment',
  'CommentBlock',
])

function isLiteral(state: EditorState, at: number) {
  for (
    let node: any = syntaxTree(state).resolveInner(at, -1);
    node;
    node = node.parent
  ) {
    if (literal.has(node.name)) return true
  }
  // A tag still being typed, which the parser doesn’t know is a tag yet
  const line = state.doc.lineAt(at)
  return /<[A-Za-z][^<>]*$/.test(state.sliceDoc(line.from, at))
}

// Curly quotes as you type, as the site’s writing has them: ‘ and “ after a
// space or an opening bracket, ’ and ” everywhere else, so I’ve comes out right
export const smartQuotes = EditorView.inputHandler.of(
  (view, from, to, text) => {
    // A phone’s keyboard curls quotes itself, and a prop needs them straight
    if (/[‘’“”]/.test(text)) {
      if (!isLiteral(view.state, from)) return false
      const insert = text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + insert.length },
        userEvent: 'input.type',
      })
      return true
    }
    if ((text !== "'" && text !== '"') || isLiteral(view.state, from))
      return false
    const before = view.state.sliceDoc(Math.max(0, from - 1), from)
    const opening = !before || /[\s([{“‘—–-]/.test(before)
    const quote = text === "'" ? (opening ? '‘' : '’') : opening ? '“' : '”'
    view.dispatch({
      changes: { from, to, insert: quote },
      selection: { anchor: from + 1 },
      userEvent: 'input.type',
    })
    return true
  }
)
