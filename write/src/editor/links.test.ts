import { CompletionContext, type Completion } from '@codemirror/autocomplete'
import {
  EditorSelection,
  EditorState,
  type TransactionSpec,
} from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { describe, expect, it } from 'vitest'
import type { Link } from '../../shared/types'
import { linkSource, matchLinks } from './links'

const links: Link[] = [
  {
    kind: 'post',
    title: 'A guide to vertical rhythm',
    url: '/blog/a-guide-to-vertical-rhythm',
    date: '2017-01-01',
  },
  {
    kind: 'note',
    title: 'Jevon’s paradox',
    url: '/notes/jevons-paradox',
    date: '2026-11-29',
  },
]

// Completes at the | and takes the first option
async function complete(text: string, query = '') {
  const pos = text.indexOf('|')
  const view = {
    state: EditorState.create({
      doc: text.replace('|', ''),
      selection: EditorSelection.single(pos),
    }),
    dispatch(spec: TransactionSpec) {
      this.state = this.state.update(spec).state
    },
  }
  const result = await linkSource(async () => links)(
    new CompletionContext(view.state, pos, true)
  )
  if (!result) return null
  const option = result.options.find((option) =>
    option.label.toLowerCase().includes(query)
  ) as Completion
  ;(option.apply as Function)(
    view as unknown as EditorView,
    option,
    result.from,
    pos
  )
  const doc = view.state.doc.toString()
  const head = view.state.selection.main.head
  return doc.slice(0, head) + '|' + doc.slice(head)
}

describe('links', () => {
  it('matches every word, however it’s cased or quoted', () => {
    expect(matchLinks(links, 'RHYTHM guide')).toHaveLength(1)
    expect(matchLinks(links, "jevon's")).toEqual([links[1]])
    expect(matchLinks(links, 'nothing')).toEqual([])
  })

  it('turns [[ and a title into a link', async () => {
    expect(await complete('See [[vertical|', 'vertical')).toBe(
      'See [A guide to vertical rhythm](/blog/a-guide-to-vertical-rhythm)|'
    )
  })

  it('fills in the address of a link', async () => {
    expect(await complete('See [this](jev|)', 'jevon')).toBe(
      'See [this](/notes/jevons-paradox)|'
    )
  })

  it('leaves an address being written out alone', async () => {
    expect(await complete('See [this](https://|)')).toBeNull()
    expect(await complete('See [this](/blog|)')).toBeNull()
  })
})
