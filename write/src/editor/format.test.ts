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
  addCitation,
  codeBlock,
  codeLanguage,
  endBlock,
  indent,
  insertLink,
  insertParagraph,
  linkTo,
  outdent,
  setHeading,
  toggleBold,
  toggleItalic,
  toggleList,
  toggleQuote,
} from './format'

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
    toggleList(view)
    expect(show()).toBe('- |One\n- Two|')
    toggleList(view)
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
