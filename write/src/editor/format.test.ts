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
  cycleHeading,
  endBlock,
  insertLink,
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

  it('steps a heading from ## to ### to text', () => {
    const { view, show } = editor('Why| it matters')
    cycleHeading(view)
    expect(show()).toBe('## Why| it matters')
    cycleHeading(view)
    expect(show()).toBe('### Why| it matters')
    cycleHeading(view)
    expect(show()).toBe('Why| it matters')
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

  it('ends a list on an empty item, with a blank line', () => {
    const { view, show } = editor('- One\n- |')
    expect(endBlock(view)).toBe(true)
    expect(show()).toBe('- One\n\n|')
  })

  it('leaves an item with words in it to the markdown keymap', () => {
    const { view } = editor('- One|')
    expect(endBlock(view)).toBe(false)
  })
})
