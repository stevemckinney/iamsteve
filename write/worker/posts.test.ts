import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { postSchema } from '../../lib/content-schemas.mjs'
import type { NoteData } from '../shared/types'
import { FakeRepo, fakeFetch } from './fake'
import { read, write } from './frontmatter'
import { createClient } from './github'
import { handle } from './handle'
import {
  listNotes,
  listPosts,
  publishDraft,
  readPost,
  saveDraft,
  unpublishNote,
  updateNote,
} from './notes'

const file = (id: number, title: string, more = '') => `---
title: '${title}'
date: '2026-03-01T10:00:00.000Z'
lastmod: '2026-03-01T10:00:00.000Z'
summary: 'What it’s about.'
categories: ['Design']
status: 'open'
id: ${id}
${more}---

The text of ${title}.
`
const livePath = 'content/blog/0176-hanging-punctuation.md'

function setup(more: Record<string, string> = {}) {
  const repo = new FakeRepo({
    main: {
      [livePath]: file(176, 'Hanging punctuation', "tags: ['type']\n"),
      'content/blog/0177-not-listed.md': file(177, 'Not listed').replace(
        "'open'",
        "'closed'"
      ),
      '.current-post-id': '176\n',
      ...more,
    },
    drafts: {},
  })
  const gh = createClient('token', 'stevemckinney/iamsteve', fakeFetch(repo))
  return { repo, gh }
}

const fresh = (data: Partial<NoteData> = {}) => ({
  kind: 'post' as const,
  data: {
    title: 'Optical sizes',
    date: '',
    status: 'draft' as const,
    summary: 'Type drawn for its size.',
    categories: ['Typography'],
    ...data,
  },
  body: 'A line.',
})

describe('posts', () => {
  it('lists the ones on the site, without their text', async () => {
    const { gh } = setup()
    const posts = await listPosts(gh)
    expect(posts.map((post) => post.path)).toEqual([livePath])
    expect(posts[0]).not.toHaveProperty('body')
    expect((await readPost(gh, livePath)).body).toBe(
      'The text of Hanging punctuation.'
    )
    await expect(
      readPost(gh, 'content/blog/0177-not-listed.md')
    ).rejects.toMatchObject({ status: 404 })
  })

  it('numbers a draft after the highest, wherever that is', async () => {
    // The counter’s behind the files here
    const { gh } = setup()
    const first = await saveDraft(gh, fresh())
    const second = await saveDraft(gh, fresh({ title: 'Another' }))
    expect(first.path).toBe('posts/0178-optical-sizes.md')
    expect(first.data.id).toBe(178)
    expect(second.path).toBe('posts/0179-another.md')
    expect((await listNotes(gh)).drafts).toHaveLength(2)
  })

  it('starts a post once, when its first answer was lost', async () => {
    const { gh, repo } = setup()
    const first = fresh()
    await saveDraft(gh, first)
    const again = await saveDraft(gh, {
      ...first,
      body: 'A line, and more.',
      sent: [{ title: first.data.title, body: first.body }],
    })
    expect(again.path).toBe('posts/0178-optical-sizes.md')
    expect([...repo.files('drafts')!.keys()]).toEqual([again.path])
  })

  it('publishes under its number, and moves the counter on', async () => {
    const { gh, repo } = setup()
    const draft = await saveDraft(gh, fresh({ fileroot: 'type-sizes' }))
    const { url, note } = await publishDraft(gh, draft)
    expect(url).toBe('https://iamsteve.me/blog/type-sizes')
    expect(note.path).toBe('content/blog/0178-type-sizes.md')
    const { data } = read(repo.files('main')!.get(note.path) as string)
    expect(data).toMatchObject({
      status: 'open',
      id: 178,
      fileroot: 'type-sizes',
      ogImage: '/opengraph-image.png',
    })
    expect(data.lastmod).toBe(data.date)
    expect(repo.files('main')!.get('.current-post-id')).toBe('178\n')
    expect(repo.files('drafts')!.size).toBe(0)
    expect(repo.pulls.size).toBe(1)

    // Its answer was lost, so it’s sent again
    const again = await publishDraft(gh, draft)
    expect(again.note).toEqual(note)
    expect(repo.pulls.size).toBe(1)
  })

  it('takes the next number when its own went to another', async () => {
    const { gh, repo } = setup()
    const draft = await saveDraft(gh, fresh())
    repo.change('main', (files) =>
      files.set('content/blog/0178-got-in-first.md', file(178, 'First'))
    )
    const { note } = await publishDraft(gh, draft)
    expect(note.path).toBe('content/blog/0179-optical-sizes.md')
    expect(note.data.id).toBe(179)
  })

  it('won’t publish without a category or summary', async () => {
    const { gh, repo } = setup()
    for (const missing of [{ categories: [] }, { summary: ' ' }]) {
      await expect(publishDraft(gh, fresh(missing))).rejects.toMatchObject({
        status: 422,
      })
    }
    expect(repo.pulls.size).toBe(0)
  })

  it('won’t publish over a live post with the same address', async () => {
    const { gh } = setup()
    const draft = await saveDraft(gh, fresh({ title: 'Hanging punctuation' }))
    await expect(publishDraft(gh, draft)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('/blog/hanging-punctuation'),
    })
  })

  it('updates a live post where it is, under a new title', async () => {
    const { gh, repo } = setup()
    const post = await readPost(gh, livePath)
    const { note } = await updateNote(gh, {
      ...post,
      data: { ...post.data, title: 'Punctuation that hangs' },
    })
    expect(note.path).toBe(livePath)
    const { data } = read(repo.files('main')!.get(livePath) as string)
    expect(data).toMatchObject({
      title: 'Punctuation that hangs',
      date: post.data.date,
      status: 'open',
      tags: ['type'],
      id: 176,
    })
    expect(data.lastmod).not.toBe(post.data.lastmod)
  })

  it('updates when only a detail changed', async () => {
    const { gh, repo } = setup()
    const post = await readPost(gh, livePath)
    const { note } = await updateNote(gh, {
      ...post,
      data: { ...post.data, metadesc: 'For search.' },
    })
    expect(note.data.metadesc).toBe('For search.')
    expect(repo.pulls.size).toBe(1)
    // Nothing changed, so no pull request
    await updateNote(gh, note)
    expect(repo.pulls.size).toBe(1)
  })

  it('keeps its number and address when unpublished and published again', async () => {
    const { gh, repo } = setup()
    const post = await readPost(gh, livePath)
    const off = await unpublishNote(gh, post)
    expect(off.note.path).toBe('posts/0176-hanging-punctuation.md')
    expect(repo.files('main')!.has(livePath)).toBe(false)
    const back = await publishDraft(gh, {
      ...off.note,
      data: { ...off.note.data, title: 'Renamed' },
    })
    expect(back.note.path).toBe(livePath)
  })

  it('takes its images live, the featured one too', async () => {
    const { gh, repo } = setup()
    const upload = async (type: string) => {
      const response = await handle(
        new Request('https://bureau.iamsteve.me/api/images', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'https://bureau.iamsteve.me',
          },
          body: JSON.stringify({
            kind: 'post',
            name: 'sizes',
            type,
            data: btoa(type),
          }),
        }),
        () => gh
      )
      return ((await response.json()) as { src: string }).src
    }
    const [inline, featured] = [
      await upload('image/png'),
      await upload('image/svg+xml'),
    ]
    expect(inline).toMatch(/^\/images\/blog\/sizes-[0-9a-f]{8}\.png$/)
    await publishDraft(gh, {
      ...(await saveDraft(gh, fresh({ large: featured, medium: featured }))),
      body: `![Sizes](${inline})`,
    })
    for (const src of [inline, featured]) {
      expect(repo.files('main')!.has(`public${src}`)).toBe(true)
    }
    expect(repo.files('drafts')!.size).toBe(0)
  })

  it('answers with one only from the site’s own posts', async () => {
    const { gh } = setup()
    const get = (path: string) =>
      handle(new Request(`https://bureau.iamsteve.me/api${path}`), () => gh)
    expect((await get('/posts/0176-hanging-punctuation.md')).status).toBe(200)
    expect((await get('/posts/..%2F..%2Fpackage.json')).status).not.toBe(200)
  })
})

describe('frontmatter of every post', () => {
  const folder = new URL('../../content/blog/', import.meta.url)
  const names = readdirSync(folder).filter((name) => name.endsWith('.md'))
  it.each(names)('keeps %s as it was, and as the site takes it', (name) => {
    const { data, body } = read(readFileSync(new URL(name, folder), 'utf8'))
    const again = read(write(data, body, 'post'))
    expect(again).toEqual({ data, body })
    expect(postSchema.safeParse({ ...again.data, content: body }).success).toBe(
      postSchema.safeParse({ ...data, content: body }).success
    )
  })
})
