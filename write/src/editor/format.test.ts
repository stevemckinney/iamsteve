import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  EditorSelection,
  EditorState,
  Transaction,
  type TransactionSpec,
} from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { describe, expect, it } from 'vitest'
import {
  activeFormats,
  addCitation,
  codeBlock,
  codeLanguage,
  endBlock,
  indent,
  insertLink,
  insertParagraph,
  linkTo,
  setHeading,
  toggleBold,
  toggleItalic,
  toggleQuote,
} from './format'
import { indentLines, outdent, toggleList } from './lists'

// Enough of a view for the commands, which only read the state and dispatch
function editor(text: string) {
  const anchor = text.indexOf('|')
  const head =
    text.lastIndexOf('|') - (anchor === text.lastIndexOf('|') ? 0 : 1)
  const view = {
    state: EditorState.create({
      doc: text.replace(/\|/g, ''),
      selection: EditorSelection.single(anchor, head),
      extensions: [markdown({ base: markdownLanguage })],
    }),
    dispatch(spec: Transaction | TransactionSpec) {
      this.state = (
        spec instanceof Transaction ? spec : this.state.update(spec)
      ).state
    },
  }
  const show = () => {
    const { from, to } = view.state.selection.main
    const doc = view.state.doc.toString()
    return from === to
      ? doc.slice(0, from) + '|' + doc.slice(from)
      : doc.slice(0, from) + '|' + doc.slice(from, to) + '|' + doc.slice(to)
  }
  return { view: view as unknown as EditorView, show }
}

describe('format', () => {
  it('bolds a selection and takes it off again', () => {
    const { view, show } = editor('A |quick| note')
    toggleBold(view)
    expect(show()).toBe('A **|quick|** note')
    toggleBold(view)
    expect(show()).toBe('A |quick| note')
  })

  it('wraps the word at the cursor', () => {
    const { view, show } = editor('A qui|ck note')
    toggleItalic(view)
    expect(show()).toBe('A _qui|ck_ note')
  })

  it('starts new bold at the edge of a word, rather than wrapping it', () => {
    const { view, show } = editor('A |quick note')
    toggleBold(view)
    expect(show()).toBe('A **|**quick note')
  })

  it('leaves a pair to type into', () => {
    const { view, show } = editor('A |')
    toggleBold(view)
    expect(show()).toBe('A **|**')
  })

  it('sets a line’s heading level, or makes it text again', () => {
    const { view, show } = editor('Why| it matters')
    setHeading(3)(view)
    expect(show()).toBe('### Why| it matters')
    setHeading(2)(view)
    expect(show()).toBe('## Why| it matters')
    setHeading(0)(view)
    expect(show()).toBe('Why| it matters')
  })

  it('makes a single # a heading rather than a second title', () => {
    const { view, show } = editor('# Why| it matters')
    setHeading(2)(view)
    expect(show()).toBe('## Why| it matters')
  })

  it('makes lines a list and back', () => {
    const { view, show } = editor('|One\nTwo|')
    toggleList('bullet')(view)
    expect(show()).toBe('- |One\n- Two|')
    toggleList('bullet')(view)
    expect(show()).toBe('|One\nTwo|')
  })

  it('quotes a line', () => {
    const { view, show } = editor('Said| so')
    toggleQuote(view)
    expect(show()).toBe('> Said| so')
  })

  it('links words, leaving the cursor for the address', () => {
    const { view, show } = editor('See |the site|')
    insertLink(view)
    expect(show()).toBe('See [the site](|)')
  })

  it('starts a link to a post or note with [[', () => {
    const { view, show } = editor('See |')
    linkTo(view)
    expect(show()).toBe('See [[|')
  })

  it('keeps chosen words as the text of a link to a post or note', () => {
    const { view, show } = editor('See |the post|')
    linkTo(view)
    expect(show()).toBe('See [the post](|)')
  })

  it('ends a list on an empty item, with a blank line', () => {
    const { view, show } = editor('- One\n- |')
    expect(endBlock(view)).toBe(true)
    expect(show()).toBe('- One\n\n|')
  })

  it('leaves an item with words in it to the markdown keymap', () => {
    const { view } = editor('- One|')
    expect(endBlock(view)).toBe(false)
  })

  it('starts a new paragraph on Return, with a blank line between', () => {
    const cases = [
      ['One|', 'One\n\n|'],
      ['On|e', 'On\n\n|e'],
      ['One|\n\nTwo', 'One\n\n|\n\nTwo'],
      ['## One|', '## One\n\n|'],
      ['One |two| three', 'One \n\n|three'],
      ['One| two', 'One\n\n|two'],
      ['```\ncode\n```|', '```\ncode\n```\n\n|'],
      // A line break straight after gets its own blank line
      ['One|\nTwo', 'One\n\n|\n\nTwo'],
    ]
    for (const [before, after] of cases) {
      const { view, show } = editor(before)
      expect(insertParagraph(view)).toBe(true)
      expect(show()).toBe(after)
    }
  })

  it('leaves Return in a list or inside code to the keymaps', () => {
    expect(insertParagraph(editor('- One|').view)).toBe(false)
    expect(insertParagraph(editor('```\nco|de\n```').view)).toBe(false)
  })

  it('moves the cursor’s line in, wherever in it the cursor is', () => {
    const { view, show } = editor('- One\n- T|wo')
    indentLines(view)
    expect(show()).toBe('- One\n  - T|wo')
    outdent(view)
    expect(show()).toBe('- One\n- T|wo')
  })

  // Each is the note, the command and the note after
  const lists: [string, string, (view: EditorView) => boolean, string][] = [
    ['numbers lines', '|One\nTwo|', toggleList('number'), '1. |One\n2. Two|'],
    ['numbers an empty line', '|', toggleList('number'), '1. |'],
    [
      'numbers the whole of a list, with what’s inside it lined up',
      '- One\n  - In|side\n- T|wo\n  more',
      toggleList('number'),
      '1. One\n   1. In|side\n2. T|wo\n   more',
    ],
    [
      'changes only the list the cursor’s in',
      '- One\n  - In|side\n- Two',
      toggleList('number'),
      '- One\n  1. In|side\n- Two',
    ],
    [
      'turns numbers to bullets',
      '3. One\n\n   More\n4. T|wo\n\nText\n\n7. Other',
      toggleList('bullet'),
      '- One\n\n  More\n- T|wo\n\nText\n\n7. Other',
    ],
    [
      'adds a line to the list above',
      '1. One\nT|wo',
      toggleList('number'),
      '1. One\n2. T|wo',
    ],
    [
      'makes an item text, clear of the one above',
      '1. One\n2. T|wo\n3. Three',
      toggleList('number'),
      '1. One\n\nT|wo\n1. Three',
    ],
    [
      'moves a number in under the one above, and the rest up',
      '1. One\n2. T|wo\n3. Three',
      indentLines,
      '1. One\n   1. T|wo\n2. Three',
    ],
    [
      'moves a number out, and the rest down',
      '1. One\n   1. T|wo\n2. Three',
      outdent,
      '1. One\n2. T|wo\n3. Three',
    ],
    [
      'takes the kind of the list it’s moved to',
      '1. One\n   - T|wo\n2. Three',
      outdent,
      '1. One\n2. T|wo\n3. Three',
    ],
    ['leaves the first item be', '- O|ne\n- Two', indentLines, '- O|ne\n- Two'],
    [
      'lines up under a longer number',
      '9. One\n10. T|wo\n    - In',
      toggleList('bullet'),
      '- One\n- T|wo\n  - In',
    ],
    [
      'leaves code and other lists alone',
      '1. One\n1. Two\n\nText\n\n```\n1. a\n\n1. b\n```\n\n- T|hree',
      toggleList('number'),
      '1. One\n1. Two\n\nText\n\n```\n1. a\n\n1. b\n```\n\n1. T|hree',
    ],
  ]
  it.each(lists)('%s', (_, before, command, after) => {
    const { view, show } = editor(before)
    command(view)
    expect(show()).toBe(after)
  })

  it('knows which kind of list the cursor’s in', () => {
    const list = (text: string) => activeFormats(editor(text).view.state).list
    expect(list('- One\n  1. T|wo')).toBe('number')
    expect(list('1. One\n   - T|wo')).toBe('bullet')
    expect(list('T|wo')).toBe(null)
  })

  it('tabs in with two spaces, or indents the lines selected', () => {
    const one = editor('Text|')
    indent(one.view)
    expect(one.show()).toBe('Text  |')
    const lines = editor('|One\n\nTwo|')
    indent(lines.view)
    expect(lines.view.state.doc.toString()).toBe('  One\n\n  Two')
  })

  it('tabs out by up to two spaces', () => {
    const one = editor('  One|')
    outdent(one.view)
    expect(one.show()).toBe('One|')
    const lines = editor('|    a\n b|')
    outdent(lines.view)
    expect(lines.view.state.doc.toString()).toBe('  a\nb')
  })

  it('fences a line as code in a language, inside it on an empty line', () => {
    const empty = editor('|')
    codeBlock('css')(empty.view)
    expect(empty.show()).toBe('```css\n|\n```')
    const line = editor('a { color: red }|')
    codeBlock('css')(line.view)
    expect(line.view.state.doc.toString()).toBe('```css\na { color: red }\n```')
  })

  it('fences the lines selected', () => {
    const { view } = editor('Before\n\n|a {}\nb {}|\n\nAfter')
    codeBlock('scss')(view)
    expect(view.state.doc.toString()).toBe(
      'Before\n\n```scss\na {}\nb {}\n```\n\nAfter'
    )
  })

  it('changes the language of the block it’s in', () => {
    const { view, show } = editor('```javascript\nlet a|\n```')
    expect(codeLanguage(view.state)).toBe('javascript')
    codeBlock('php')(view)
    expect(show()).toBe('```php\nlet a|\n```')
    expect(codeLanguage(editor('Text|').view.state)).toBeNull()
  })

  it('cites a quote on a last line of its own', () => {
    const one = editor('> Less |is more.\n\nAfter')
    addCitation(one.view)
    expect(one.show()).toBe('> Less is more.\n>\n> — |\n\nAfter')

    // Outside a quote, the line becomes one first
    const two = editor('Less is |more.')
    addCitation(two.view)
    expect(two.show()).toBe('> Less is more.\n>\n> — |')

    // With a citation already, it goes there
    const three = editor('> Less |is more.\n>\n> — Jakub\n\nAfter')
    addCitation(three.view)
    expect(three.show()).toBe('> Less is more.\n>\n> — Jakub|\n\nAfter')
  })
})
