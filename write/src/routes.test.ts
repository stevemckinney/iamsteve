import { describe, expect, it } from 'vitest'
import { addressOf, listAddress, parseRoute, siteIn } from './routes'

describe('addresses', () => {
  it('finds each kind’s file, and its way back', () => {
    for (const [path, branch, address, list] of [
      ['notes/a.md', 'drafts', '/draft/a', '/'],
      ['content/notes/a.md', 'main', '/live/a', '/'],
      ['posts/0179-a.md', 'drafts', '/post/draft/0179-a', '/blog'],
      ['guides/a.md', 'drafts', '/guide/draft/a', '/guides'],
      ['src/content/guides/a.md', 'main', '/guide/live/a', '/guides'],
    ] as const) {
      expect(addressOf({ path, branch })).toBe(address)
      expect(parseRoute(address)).toMatchObject({ name: 'note', path })
      expect(listAddress(address)).toBe(list)
    }
  })

  it('keeps new ones apart by kind', () => {
    expect(parseRoute('/guide/new/1')).toMatchObject({ key: 'guide/new/1' })
    expect(parseRoute('/new/1')).toMatchObject({ key: 'new/1' })
    expect(parseRoute('/guides')).toEqual({ name: 'list', kind: 'guide' })
  })

  it('knows whose site an address is for', () => {
    expect(siteIn('/guides')).toBe('parchment')
    expect(siteIn('/draft/guides')).toBe('iamsteve')
  })
})
