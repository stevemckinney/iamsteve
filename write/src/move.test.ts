import { describe, expect, it } from 'vitest'
import { imagesIn, leavesBehind, rewrite } from './move'

const images = new Map([
  ['/images/notes/desk-1a2b3c4d.png', '/images/guides/desk-1a2b3c4d.png'],
])

describe('moving to another site', () => {
  it('says which site a link was to', () => {
    expect(
      rewrite(
        'See [this](/blog/a-post) and [that](https://a.com).',
        'note',
        images
      )
    ).toBe(
      'See [this](https://iamsteve.me/blog/a-post) and [that](https://a.com).'
    )
    expect(rewrite('[Up](#top) [Fonts](//a.com/x)', 'note', images)).toBe(
      '[Up](#top) [Fonts](//a.com/x)'
    )
    expect(rewrite('[A guide](/guides/x)', 'guide', images)).toBe(
      '[A guide](https://parchment.studio/guides/x)'
    )
  })

  it('gives images their new addresses, and leaves others where they are', () => {
    expect(
      rewrite(
        '![Desk](/images/notes/desk-1a2b3c4d.png)\n\n![Old](/images/old.png "Then")',
        'note',
        images
      )
    ).toBe(
      '![Desk](/images/guides/desk-1a2b3c4d.png)\n\n![Old](https://iamsteve.me/images/old.png "Then")'
    )
  })

  it('takes an image that’s a link too', () => {
    const text = '[![Desk](/images/notes/desk-1a2b3c4d.png)](/notes/desks)'
    expect(rewrite(text, 'note', images)).toBe(
      '[![Desk](/images/guides/desk-1a2b3c4d.png)](https://iamsteve.me/notes/desks)'
    )
  })

  it('leaves code as it’s written', () => {
    const code =
      'Write `[a](/b)`.\n\n```md\n![a](/images/notes/desk-1a2b3c4d.png)\n[a](/b)\n```\n'
    expect(rewrite(code, 'note', images)).toBe(code)
    expect(imagesIn(code)).toEqual([])
  })

  it('asks first only when a post has more than a guide can hold', () => {
    const data = { title: 'x', date: '', status: 'draft' } as const
    expect(leavesBehind({ ...data, summary: 'y' }, 'guide')).toBe(false)
    expect(leavesBehind({ ...data, categories: ['Design'] }, 'guide')).toBe(
      true
    )
  })
})
