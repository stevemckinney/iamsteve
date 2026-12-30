import { describe, expect, it } from 'vitest'
import { sites, type SiteId } from '../shared/kinds'
import { FakeRepo, fakeFetch, siteFrom } from './fake'
import { createClient } from './github'
import { handle } from './handle'
import { findDeploy } from './notes'

const file = (title: string, status: string) => `---
title: '${title}'
date: '2026-12-10T09:00:00.000Z'
status: ${status}
---

Read this first.
`

function setup(options = {}) {
  const repos: Record<SiteId, FakeRepo> = {
    iamsteve: new FakeRepo({
      main: { 'content/notes/a-note.md': file('A note', 'published') },
      drafts: { 'notes/same-name.md': file('Same name', 'draft') },
    }),
    parchment: new FakeRepo(
      {
        main: {
          'src/content/guides/a-guide.md': file('A guide', 'published'),
          'src/content/guides/not-yet.md': file('Not yet', 'draft'),
        },
        drafts: { 'guides/same-name.md': file('Same name', 'draft') },
      },
      options
    ),
  }
  const github = (site: SiteId) =>
    createClient('token', sites[site].repo, fakeFetch(repos[site]))
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await handle(
      new Request(`https://bureau.iamsteve.me/api${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      }),
      github,
      null,
      () => siteFrom(repos.parchment)
    )
    return { status: response.status, body: await response.json() }
  }
  return { repos, github, call }
}

describe('guides', () => {
  it('lists each site’s own', async () => {
    const { call } = setup()
    const paths = async (path: string) => {
      const { body } = await call('GET', path)
      return [...body.drafts, ...body.live].map((note) => note.path)
    }
    expect(await paths('/notes')).toEqual([
      'notes/same-name.md',
      'content/notes/a-note.md',
    ])
    expect(await paths('/notes?site=parchment')).toEqual([
      'guides/same-name.md',
      'src/content/guides/a-guide.md',
    ])
    expect((await call('GET', '/notes?site=elsewhere')).status).toBe(400)
  })

  it('links to pages on its own site', async () => {
    const { call } = setup()
    const { body } = await call('GET', '/links?site=parchment')
    expect(body).toMatchObject([
      { kind: 'guide', title: 'A guide', url: '/guides/a-guide' },
    ])
  })

  it('goes from new to live, changed and back, in its own repository', async () => {
    const { call, repos } = setup()
    const main = () => [...repos.parchment.files('main')!.keys()]
    const blog = new Map(repos.iamsteve.branches)

    const image = await call('POST', '/images', {
      kind: 'guide',
      name: 'a-desk',
      type: 'image/png',
      data: btoa('desk'),
    })
    expect(image.body.src).toMatch(/^\/images\/guides\/a-desk-\w{8}\.png$/)
    const name = image.body.src.replace('/images/guides/', '')

    const draft = await call('PUT', '/drafts', {
      kind: 'guide',
      data: { title: 'What to have ready', summary: 'A few things.' },
      body: `![A desk](${image.body.src})`,
    })
    expect(draft.body.path).toBe('guides/what-to-have-ready.md')

    const published = await call('POST', '/publish', draft.body)
    expect(published.body).toMatchObject({
      url: 'https://parchment.studio/guides/what-to-have-ready',
      note: {
        path: 'src/content/guides/what-to-have-ready.md',
        data: { status: 'published', summary: 'A few things.' },
      },
    })
    expect(main()).toContain(`public/images/guides/${name}`)
    expect([...repos.parchment.files('drafts')!.keys()]).toEqual([
      'guides/same-name.md',
    ])

    const updated = await call('PUT', '/live', {
      ...published.body.note,
      body: 'Less to read.',
    })
    expect(updated.body.note.body).toBe('Less to read.')

    const { path, sha } = updated.body.note
    const back = await call('POST', '/unpublish', { path, sha })
    expect(back.body.note.path).toBe('guides/what-to-have-ready.md')
    expect(main()).not.toContain(path)
    expect(repos.iamsteve.branches).toEqual(blog)
  })

  it('is live once the site says it’s built from it, or from a later one', async () => {
    const { call, repos, github } = setup({ deployTime: 60_000 })
    const publish = async (title: string) =>
      (
        await call('POST', '/publish', {
          kind: 'guide',
          data: { title },
          body: 'Read this first.',
        })
      ).body.commit as string
    const state = async (sha: string) =>
      (await call('GET', `/deploys/${sha}?site=parchment`)).body.state

    const first = await publish('First')
    const second = await publish('Second')
    expect(await state(first)).toBe('building')

    const built = repos.parchment.deployments.find(({ sha }) => sha === first)!
    built.created = 0
    expect(await state(first)).toBe('live')
    expect(await state(second)).toBe('building')

    repos.parchment.deployTime = 0
    expect(await state(first)).toBe('live')
    expect(await state(second)).toBe('live')

    // A site with no commit.txt answers with its own page not found
    const lost = await findDeploy(
      github('parchment'),
      first,
      'parchment',
      async () => new Response('<!doctype html>', { status: 404 })
    )
    expect(lost.state).toBe('building')
  })

  it('reaches only the guides in the studio’s repository', async () => {
    const { call } = setup()
    for (const path of ['src/pages/index.astro', 'guides/../package.json']) {
      const { status } = await call('PUT', '/drafts', {
        path,
        sha: 'a'.repeat(40),
        data: { title: 'x' },
        body: '',
      })
      expect(status).toBe(400)
    }
  })

  it('says which repository the token can’t open', async () => {
    const gh = createClient('token', sites.parchment.repo, async () =>
      Response.json({
        data: { repository: null },
        errors: [{ type: 'NOT_FOUND', message: 'x' }],
      })
    )
    const response = await handle(
      new Request('https://bureau.iamsteve.me/api/notes?site=parchment'),
      () => gh
    )
    expect((await response.json()).error).toContain('stevemckinney/parchment')
  })
})
