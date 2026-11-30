import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { read, write } from './frontmatter'
import { createClient } from './github'
import { FakeRepo, fakeFetch } from './fake'
import { handle } from './handle'
import { HttpError } from './http'
import {
  deleteDraft,
  findDeploy,
  listNotes,
  publishDraft,
  saveDraft,
  unpublishNote,
  updateNote,
} from './notes'

const live = `---
title: 'A live note'
date: '2026-03-12T21:01:55.020Z'
status: published
---

Already on the site.
`
const draft = `---
title: 'Jevon’s paradox'
date: '2026-11-29T10:00:00.000Z'
status: draft
summary: 'There’s a strong bias towards just a little more.'
---

A first line.
`

function setup(options = {}) {
  const repo = new FakeRepo(
    {
      main: { 'content/notes/a-live-note.md': live, 'package.json': '{}' },
      drafts: { 'notes/jevons-paradox.md': draft },
    },
    options
  )
  const gh = createClient('token', 'stevemckinney/iamsteve', fakeFetch(repo))
  return { repo, gh }
}

describe('notes', () => {
  it('lists drafts and live notes, newest first', async () => {
    const { gh } = setup()
    const notes = await listNotes(gh)
    expect(notes.drafts.map((note) => note.data.title)).toEqual([
      'Jevon’s paradox',
    ])
    expect(notes.live[0]).toMatchObject({
      path: 'content/notes/a-live-note.md',
      branch: 'main',
      body: 'Already on the site.',
    })
    expect(notes.live[0].sha).toMatch(/^[0-9a-f]{40}$/)
  })

  it('starts a draft named for its title, and finds a free name', async () => {
    const { gh, repo } = setup()
    const first = await saveDraft(gh, {
      data: { title: 'Jevon’s paradox', date: '', status: 'draft' },
      body: 'Again',
    })
    expect(first.path).toBe('notes/jevons-paradox-2.md')
    expect(repo.files('drafts')!.get(first.path)).toMatch(
      /^---\ntitle: 'Jevon’s paradox'\ndate: '.+'\nstatus: draft\n---\n\nAgain\n$/
    )
  })

  it('won’t save over an edit made elsewhere', async () => {
    const { gh } = setup()
    const [note] = (await listNotes(gh)).drafts
    await saveDraft(gh, { ...note, body: 'From the Mac' })
    const error = await saveDraft(gh, {
      ...note,
      body: 'From the phone',
    }).catch((error) => error)
    expect(error).toBeInstanceOf(HttpError)
    expect(error.status).toBe(409)
    expect(error.extra.current.body).toBe('From the Mac')
  })

  it('publishes through a merged pull request and clears the draft', async () => {
    const { gh, repo } = setup({ busyMerges: 2 })
    const [note] = (await listNotes(gh)).drafts
    const result = await publishDraft(gh, {
      ...note,
      body: 'Edited on the way out',
    })

    expect(result.url).toBe('https://iamsteve.me/notes/jevons-paradox')
    expect(result.pr.number).toBeGreaterThan(0)
    const text = repo.files('main')!.get('content/notes/jevons-paradox.md')!
    expect(read(text).data).toMatchObject({
      status: 'published',
      summary: note.data.summary,
    })
    expect(read(text).body).toBe('Edited on the way out')
    expect(read(text).data.date).not.toBe(note.data.date)
    expect(repo.files('drafts')!.has(note.path)).toBe(false)
    expect([...repo.branches.keys()].sort()).toEqual(['drafts', 'main'])
    expect(result.note.sha).toBe(
      (await listNotes(gh)).live.find((n) => n.path === result.note.path)!.sha
    )
  })

  it('won’t publish over a live note with the same address', async () => {
    const { gh } = setup()
    const error = await publishDraft(gh, {
      data: { title: 'A live note', date: '', status: 'draft' },
      body: 'Clash',
    }).catch((error) => error)
    expect(error.status).toBe(409)
  })

  it('stops a line the Process notes action would strip', async () => {
    const { gh } = setup()
    const error = await publishDraft(gh, {
      data: { title: 'Shell', date: '', status: 'draft' },
      body: '```sh\n# a comment\n```',
    }).catch((error) => error)
    expect(error.status).toBe(422)
    expect(error.message).toMatch(/Line 2/)
  })

  it('unpublishes back to the drafts branch', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).live
    const result = await unpublishNote(gh, note)
    expect(repo.files('main')!.has(note.path)).toBe(false)
    expect(result.note.path).toBe('notes/a-live-note.md')
    expect(read(repo.files('drafts')!.get(result.note.path)!).data.status).toBe(
      'draft'
    )
  })

  it('moves a live note when its title changes, keeping its date', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).live
    const result = await updateNote(gh, {
      ...note,
      data: { ...note.data, title: 'A renamed note' },
    })
    const main = repo.files('main')!
    expect(main.has(note.path)).toBe(false)
    expect(read(main.get('content/notes/a-renamed-note.md')!).data.date).toBe(
      note.data.date
    )
    expect(result.url).toBe('https://iamsteve.me/notes/a-renamed-note')
  })

  it('deletes a draft', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).drafts
    await deleteDraft(gh, note)
    expect(repo.files('drafts')!.size).toBe(0)
  })

  it('follows a deploy from waiting to live', async () => {
    const { gh, repo } = setup({ deployTime: 50 })
    const [note] = (await listNotes(gh)).drafts
    const { commit } = await publishDraft(gh, note)
    expect((await findDeploy(gh, commit)).state).toBe('waiting')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect((await findDeploy(gh, commit)).state).toBe('building')
    await new Promise((resolve) => setTimeout(resolve, 40))
    expect((await findDeploy(gh, commit)).state).toBe('live')
    expect(repo.deployments).toHaveLength(1)
  })
})

describe('api', () => {
  const request = (path: string, init: RequestInit = {}) =>
    new Request(`https://write.iamsteve.me${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://write.iamsteve.me',
        ...init.headers,
      },
    })

  it('only writes notes', async () => {
    const { gh, repo } = setup()
    const response = await handle(
      request('/api/drafts', {
        method: 'PUT',
        body: JSON.stringify({
          path: 'package.json',
          sha: 'a'.repeat(40),
          data: { title: 'x' },
          body: '',
        }),
      }),
      gh
    )
    expect(response.status).toBe(400)
    expect(repo.files('main')!.get('package.json')).toBe('{}')
  })

  it('refuses a change from another site', async () => {
    const { gh } = setup()
    const response = await handle(
      request('/api/drafts', {
        method: 'PUT',
        headers: { Origin: 'https://example.com' },
        body: JSON.stringify({ data: { title: 'x' }, body: '' }),
      }),
      gh
    )
    expect(response.status).toBe(403)
  })

  it('answers a stale save with the current note', async () => {
    const { gh } = setup()
    const [note] = (await listNotes(gh)).drafts
    const response = await handle(
      request('/api/drafts', {
        method: 'PUT',
        body: JSON.stringify({ ...note, sha: 'b'.repeat(40) }),
      }),
      gh
    )
    expect(response.status).toBe(409)
    expect((await response.json()).current.path).toBe(note.path)
  })
})

describe('frontmatter', () => {
  const folder = new URL('../../content/notes/', import.meta.url)
  for (const file of readdirSync(folder)) {
    it(`keeps ${file} as it was`, () => {
      const text = readFileSync(new URL(file, folder), 'utf8')
      const { data, body } = read(text)
      const again = read(write(data, body))
      expect(again.data).toEqual(data)
      expect(again.body).toBe(body)
    })
  }
})
