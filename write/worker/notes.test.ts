import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { findHeading } from '../../lib/note-heading.mjs'
import { verifyAccess } from './access'
import { read, write } from './frontmatter'
import { createClient, type GitHub } from './github'
import { FakeRepo, fakeFetch } from './fake'
import { handle } from './handle'
import { HttpError } from './http'
import { listLinks } from './links'
import type { Proofreader } from './proofread'
import type { Question } from '../shared/types'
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

function setup(options = {}, drafts: Record<string, string> = {}) {
  const repo = new FakeRepo(
    {
      main: { 'content/notes/a-live-note.md': live, 'package.json': '{}' },
      drafts: { 'notes/jevons-paradox.md': draft, ...drafts },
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

  it('counts only a published note on main as live, as the site does', async () => {
    const { gh, repo } = setup()
    repo.files('main')!.set('content/notes/jevons-paradox.md', draft)
    const notes = await listNotes(gh)
    expect(notes.live.map((note) => note.path)).toEqual([
      'content/notes/a-live-note.md',
    ])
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

  it('titles the pull request with the message sent, or its own', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).drafts
    const result = await publishDraft(gh, {
      ...note,
      message: '  Add a note on wanting more  ',
    })
    expect(repo.pulls.get(result.pr!.number)!.title).toBe(
      'Add a note on wanting more'
    )
    const live = (await listNotes(gh)).live.find(
      (n) => n.path === result.note.path
    )!
    const update = await updateNote(gh, {
      ...live,
      body: 'Again',
      message: ' ',
    })
    expect(repo.pulls.get(update.pr!.number)!.title).toBe(
      'Update note: Jevon’s paradox'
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
      body: '```sh\n# a comment\n```\n\n# A heading',
    }).catch((error) => error)
    expect(error.status).toBe(422)
    expect(error.message).toMatch('Line 5 ')
  })

  it('publishes a # comment in code, which the action leaves', async () => {
    const { gh } = setup()
    const result = await publishDraft(gh, {
      data: { title: 'Shell', date: '', status: 'draft' },
      body: 'Install it:\n\n```sh\n# a comment\nnpm i\n```',
    })
    expect(result.note.body).toContain('# a comment')
  })

  it('saves over its own save when the answer was lost', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).drafts
    // Landed on GitHub, but the phone never heard back
    await saveDraft(gh, { ...note, body: 'Lost on the way back' })
    const saved = await saveDraft(gh, {
      ...note,
      body: 'Written since',
      sent: [{ title: note.data.title, body: 'Lost on the way back' }],
    })
    expect(read(repo.files('drafts')!.get(note.path)!).body).toBe(
      'Written since'
    )
    expect(saved.sha).not.toBe(note.sha)
  })

  it('starts a note once, when its first answer was lost', async () => {
    const { gh, repo } = setup()
    const first = { title: 'On the train', body: 'Signal comes and goes' }
    await saveDraft(gh, {
      data: { title: first.title, date: '', status: 'draft' },
      body: first.body,
    })
    const again = await saveDraft(gh, {
      data: { title: first.title, date: '', status: 'draft' },
      body: 'Signal comes and goes, and comes back',
      sent: [first],
    })
    expect(again.path).toBe('notes/on-the-train.md')
    expect(repo.files('drafts')!.has('notes/on-the-train-2.md')).toBe(false)
  })

  it('tries a save again when another file on the branch got in first', async () => {
    const repo = new FakeRepo({ drafts: { 'notes/jevons-paradox.md': draft } })
    const fake = fakeFetch(repo)
    let races = 1
    const gh = createClient('token', 'stevemckinney/iamsteve', (input, init) =>
      init?.method === 'PUT' && races-- > 0
        ? Promise.resolve(
            new Response('{"message":"is at x"}', { status: 409 })
          )
        : fake(input, init)
    )
    const [note] = (await listNotes(gh)).drafts
    const saved = await saveDraft(gh, { ...note, body: 'Raced' })
    expect(saved.body).toBe('Raced')
  })

  it('finishes a publish whose answer was lost, rather than refusing it', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).drafts
    const first = await publishDraft(gh, note)
    const again = await publishDraft(gh, note)
    expect(again.note).toEqual(first.note)
    expect(again.pr).toBeUndefined()
    expect(repo.pulls.size).toBe(1)
  })

  it('clears a branch left by a publish that stopped part way', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).drafts
    repo.branches.set(
      'write/publish-jevons-paradox',
      repo.branches.get('main')!
    )
    await publishDraft(gh, note)
    expect([...repo.branches.keys()].sort()).toEqual(['drafts', 'main'])
  })

  it('unpublishes once, however many times it’s asked', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).live
    // A first try that saved the draft, then stopped
    await saveDraft(gh, {
      data: { ...note.data, status: 'draft' },
      body: note.body,
    })
    await unpublishNote(gh, note)
    const again = await unpublishNote(gh, note)
    expect(again.note.path).toBe('notes/a-live-note.md')
    expect(
      [...repo.files('drafts')!.keys()].filter((path) =>
        path.startsWith('notes/a-live-note')
      )
    ).toEqual(['notes/a-live-note.md'])
  })

  it('takes an update that’s live already as done', async () => {
    const { gh, repo } = setup()
    const [note] = (await listNotes(gh)).live
    const change = { ...note, body: 'Edited' }
    const first = await updateNote(gh, change)
    const again = await updateNote(gh, change)
    expect(again.note.sha).toBe(first.note.sha)
    // Nothing changed, so no pull request
    await updateNote(gh, first.note)
    expect(repo.pulls.size).toBe(1)
  })

  it('lists every note when one has frontmatter YAML won’t read', async () => {
    const { gh } = setup(
      {},
      {
        'notes/broken.md': `---\ntitle: 'It's a mess: really'\ndate: '2026-11-30T09:00:00.000Z'\nstatus: draft\nsummary:\n---\n\nStill here.\n`,
      }
    )
    const notes = await listNotes(gh)
    const broken = notes.drafts.find((note) => note.path === 'notes/broken.md')!
    expect(broken.data).toMatchObject({
      title: "It's a mess: really",
      status: 'draft',
      summary: null,
    })
    expect(notes.drafts).toHaveLength(2)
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
    new Request(`https://bureau.iamsteve.me${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://bureau.iamsteve.me',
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
      () => gh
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
      () => gh
    )
    expect(response.status).toBe(403)
  })

  it('passes a question about a suggestion to Claude', async () => {
    const { gh } = setup()
    const asked: Question[] = []
    const proofreader: Proofreader = {
      read: async () => [],
      ask: async (input) => {
        asked.push(input)
        return { answer: 'They, then.', replacement: 'they note' }
      },
    }
    const question = (text: string) =>
      handle(
        request('/api/proofread/ask', {
          method: 'POST',
          body: JSON.stringify({
            title: 'Craft',
            body: 'Then it questions the details.',
            suggestion: {
              field: 'body',
              kind: 'grammar',
              original: 'it questions',
              replacement: 'he notes',
              reason: 'Garbled sentence structure',
            },
            thread: [],
            question: text,
          }),
        }),
        () => gh,
        proofreader
      )

    const response = await question('Could it not assume gender?')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      answer: 'They, then.',
      replacement: 'they note',
    })
    expect(asked[0].suggestion.replacement).toBe('he notes')
    expect((await question('   ')).status).toBe(400)
  })

  it('answers a stale save with the current note', async () => {
    const { gh } = setup()
    const [note] = (await listNotes(gh)).drafts
    const response = await handle(
      request('/api/drafts', {
        method: 'PUT',
        body: JSON.stringify({
          ...note,
          sha: 'b'.repeat(40),
          body: 'Written elsewhere',
        }),
      }),
      () => gh
    )
    expect(response.status).toBe(409)
    expect((await response.json()).current.path).toBe(note.path)
  })
})

describe('images', () => {
  const request = (path: string, init: RequestInit = {}) =>
    new Request(`https://bureau.iamsteve.me${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://bureau.iamsteve.me',
      },
    })
  // Bytes that aren’t text, as an image’s are
  const bytes = new Uint8Array([137, 80, 78, 71, 0, 255, 1, 2])
  const data = btoa(String.fromCharCode(...bytes))

  async function upload(gh: GitHub) {
    const response = await handle(
      request('/api/images', {
        method: 'POST',
        body: JSON.stringify({
          name: 'jevons-paradox',
          type: 'image/png',
          data,
        }),
      }),
      () => gh
    )
    return (await response.json()) as { src: string }
  }

  it('waits on the drafts branch, once however often it’s sent', async () => {
    const { gh, repo } = setup()
    const { src } = await upload(gh)
    expect(src).toMatch(/^\/images\/notes\/jevons-paradox-[0-9a-f]{8}\.png$/)
    expect(await upload(gh)).toEqual({ src })
    const file = src.replace('/images/notes/', 'images/notes/')
    expect(repo.files('drafts')!.get(file)).toEqual(bytes)

    const shown = await handle(
      request(`/api/images/${src.split('/').pop()}`),
      () => gh
    )
    expect(shown.headers.get('Content-Type')).toBe('image/png')
    expect(new Uint8Array(await shown.arrayBuffer())).toEqual(bytes)
  })

  it('only takes an image', async () => {
    const { gh } = setup()
    const response = await handle(
      request('/api/images', {
        method: 'POST',
        body: JSON.stringify({ name: '../x', type: 'text/html', data }),
      }),
      () => gh
    )
    expect(response.status).toBe(400)
  })

  it('goes live with its note, and off the drafts branch', async () => {
    const { gh, repo } = setup()
    const { src } = await upload(gh)
    const [note] = (await listNotes(gh)).drafts
    await publishDraft(gh, { ...note, body: `![A chart](${src})` })

    const name = src.split('/').pop()
    expect(repo.files('main')!.get(`public/images/notes/${name}`)).toEqual(
      bytes
    )
    expect(repo.files('drafts')!.has(`images/notes/${name}`)).toBe(false)
    expect(repo.pulls.size).toBe(1)
    // Shown from main now
    const shown = await handle(
      request(`/api/images/${src.split('/').pop()}`),
      () => gh
    )
    expect(shown.status).toBe(200)
  })

  it('goes live with an edit to a live note', async () => {
    const { gh, repo } = setup()
    const { src } = await upload(gh)
    const [note] = (await listNotes(gh)).live
    await updateNote(gh, { ...note, body: `${note.body}\n\n![](${src})` })
    const name = src.split('/').pop()
    expect(repo.files('main')!.has(`public/images/notes/${name}`)).toBe(true)
  })
})

describe('findHeading', () => {
  it('finds the first # line, with where it starts and ends', () => {
    const body = 'Intro\n\n# The title\n\nText'
    const heading = findHeading(body)!
    expect(heading.title).toBe('The title')
    expect(body.slice(heading.start, heading.end)).toBe('# The title\n')
  })

  it('passes over fenced code, closed only by a fence as long', () => {
    expect(findHeading('```sh\n# comment\n```')).toBeNull()
    expect(findHeading('~~~\n# comment\n~~~\n# Title')!.title).toBe('Title')
    expect(findHeading('````md\n```\n# Example\n````\n# Title')!.title).toBe(
      'Title'
    )
    // Left open, a fence runs to the end
    expect(findHeading('```\n# comment')).toBeNull()
  })

  it('takes a # on its own as nothing, rather than the words after it', () => {
    expect(findHeading('Intro\n\n#\n\nStays put')).toBeNull()
  })
})

describe('access', () => {
  const team = 'https://team.cloudflareaccess.com'
  const env = {
    ACCESS_TEAM: team,
    ACCESS_AUD: 'aud',
    ACCESS_EMAIL: 'Me@Example.com',
  }
  afterEach(() => vi.unstubAllGlobals())

  async function signedIn(email: string) {
    const { publicKey, privateKey } = await generateKeyPair('RS256')
    const jwk = { ...(await exportJWK(publicKey)), kid: 'key', alg: 'RS256' }
    vi.stubGlobal('fetch', async () => Response.json({ keys: [jwk] }))
    const token = await new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256', kid: 'key' })
      .setIssuer(team)
      .setAudience('aud')
      .setExpirationTime('1h')
      .sign(privateKey)
    return new Request('https://bureau.iamsteve.me/api/notes', {
      headers: { 'Cf-Access-Jwt-Assertion': token },
    })
  }

  it('answers its owner', async () => {
    await expect(
      verifyAccess(await signedIn('me@example.com'), env)
    ).resolves.toBeUndefined()
  })

  it('answers no one else Access lets in', async () => {
    const error = await verifyAccess(
      await signedIn('someone@example.com'),
      env
    ).catch((error) => error)
    expect(error.status).toBe(403)
  })

  it('stays shut until it knows its owner', async () => {
    const error = await verifyAccess(await signedIn('me@example.com'), {
      ...env,
      ACCESS_EMAIL: undefined,
    }).catch((error) => error)
    expect(error.status).toBe(503)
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

describe('links', () => {
  it('lists open posts and published notes by their addresses', async () => {
    const repo = new FakeRepo({
      main: {
        'content/notes/a-live-note.md': live,
        'content/notes/a-stray-draft.md': draft,
        'content/blog/0176-rules-i-follow.md': `---
title: 'Rules I follow'
date: '2025-01-01T00:00:00.000Z'
status: 'open'
---

Words.
`,
        'content/blog/0177-not-yet.md': `---
title: 'Not yet'
date: '2025-02-01T00:00:00.000Z'
status: 'draft'
---
`,
      },
    })
    const gh = createClient('token', 'stevemckinney/iamsteve', fakeFetch(repo))
    expect(await listLinks(gh)).toEqual([
      {
        kind: 'note',
        title: 'A live note',
        url: '/notes/a-live-note',
        date: '2026-03-12T21:01:55.020Z',
      },
      {
        kind: 'post',
        title: 'Rules I follow',
        url: '/blog/rules-i-follow',
        date: '2025-01-01T00:00:00.000Z',
      },
    ])
  })
})
