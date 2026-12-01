import { describe, expect, it } from 'vitest'
import { compare, summarise } from './changes'

describe('changes', () => {
  it('finds paragraphs added, removed and edited, word by word', () => {
    const blocks = compare(
      'One stays.\n\nTwo goes.\n\nThree is a little long.',
      'One stays.\n\nThree is a bit long.\n\nFour arrives.'
    )
    expect(blocks).toEqual([
      { kind: 'same', text: 'One stays.' },
      { kind: 'removed', text: 'Two goes.' },
      {
        kind: 'edited',
        parts: [
          { text: 'Three is a ' },
          { text: 'little', change: 'removed' },
          { text: 'bit', change: 'added' },
          { text: ' long.' },
        ],
      },
      { kind: 'added', text: 'Four arrives.' },
    ])
    expect(summarise(blocks)).toEqual({ edited: 1, added: 1, removed: 1 })
  })

  it('pairs a paragraph rewritten whole as one out and one in', () => {
    const blocks = compare('The cat sat down.', 'Entirely new words here.')
    expect(blocks.map((block) => block.kind)).toEqual(['removed', 'added'])
  })

  it('folds the unchanged paragraphs between changes, keeping one each side', () => {
    const same = (n: number) =>
      Array.from({ length: n }, (_, i) => `Same ${i}.`).join('\n\n')
    const blocks = compare(`${same(5)}\n\nOld.`, `${same(5)}\n\nOld and new.`)
    expect(blocks.map((block) => block.kind)).toEqual([
      'folded',
      'same',
      'edited',
    ])
    expect(blocks[0]).toEqual({ kind: 'folded', count: 4 })
  })

  it('has nothing to show when nothing changed', () => {
    expect(compare('A.\n\nB.', 'A.\n\nB.\n')).toEqual([])
  })
})
