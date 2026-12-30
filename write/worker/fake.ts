// A stand-in for the parts of GitHub’s API the app uses, holding each site’s
// repository in memory. The dev server and the tests talk to it, so nothing they do
// reaches the real repository
import { sites, type SiteId } from '../shared/kinds'
import { createClient, decode, encode } from './github'

// Text, or an image’s bytes
type Files = Map<string, string | Uint8Array>

interface Options {
  // How long a deploy takes to go live, in milliseconds
  deployTime?: number
  // How many merges answer 405 first, as GitHub does while it checks a new
  // pull request
  busyMerges?: number
}

interface Pull {
  title: string
  head: string
  base: string
  from: string
  merged?: string
}

export class FakeRepo {
  commits = new Map<string, Files>()
  branches = new Map<string, string>()
  pulls = new Map<number, Pull>()
  deployments: { id: number; sha: string; created: number }[] = []
  busyMerges: number
  deployTime: number

  constructor(
    seed: Record<string, Record<string, string>>,
    options: Options = {}
  ) {
    for (const [branch, files] of Object.entries(seed)) {
      this.branches.set(branch, this.commit(new Map(Object.entries(files))))
    }
    this.busyMerges = options.busyMerges ?? 0
    this.deployTime = options.deployTime ?? 0
  }

  files(branch: string) {
    const sha = this.branches.get(branch)
    return sha ? this.commits.get(sha)! : undefined
  }

  commit(files: Files) {
    const sha = randomSha()
    this.commits.set(sha, files)
    return sha
  }

  change(branch: string, update: (files: Files) => void) {
    const files = new Map(this.files(branch))
    update(files)
    const sha = this.commit(files)
    this.branches.set(branch, sha)
    return sha
  }
}

export function fakeFetch(repo: FakeRepo): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init)
    const url = new URL(request.url)
    const text = await request.text()
    const body = text ? JSON.parse(text) : undefined

    if (url.pathname === '/graphql') return listFiles(repo, body.query)

    const [, name = '', route = ''] =
      url.pathname.match(/^\/repos\/([^/]+\/[^/]+)(.*)$/) ?? []
    const method = request.method

    const content = route.match(/^\/contents\/(.+)$/)
    if (content) {
      const path = decodeURIComponent(content[1])
      const ref = url.searchParams.get('ref') ?? 'main'
      if (method === 'GET' && request.headers.get('Accept')?.includes('raw')) {
        const file = repo.files(ref)?.get(path)
        if (file === undefined) return notFound()
        return new Response(
          typeof file === 'string' ? file : new Uint8Array(file)
        )
      }
      if (method === 'GET') return getFile(repo, path, ref)
      if (method === 'PUT') return putFile(repo, path, body)
      if (method === 'DELETE') return deleteFile(repo, path, body)
    }

    const blob = route.match(/^\/git\/blobs\/([0-9a-f]{40})$/)
    if (blob && method === 'GET') {
      for (const files of repo.commits.values()) {
        for (const file of files.values()) {
          if ((await blobSha(file)) === blob[1]) {
            return respond(200, { content: toBase64(file), encoding: 'base64' })
          }
        }
      }
      return notFound()
    }

    const ref = route.match(/^\/git\/ref\/heads\/(.+)$/)
    if (ref && method === 'GET') {
      const sha = repo.branches.get(decodeURIComponent(ref[1]))
      return sha ? respond(200, { object: { sha } }) : notFound()
    }
    if (route === '/git/refs' && method === 'POST') {
      const name = body.ref.replace(/^refs\/heads\//, '')
      if (repo.branches.has(name)) {
        return respond(422, { message: 'Reference already exists' })
      }
      repo.branches.set(name, body.sha)
      return respond(201, { ref: body.ref, object: { sha: body.sha } })
    }
    const head = route.match(/^\/git\/refs\/heads\/(.+)$/)
    if (head && method === 'DELETE') {
      return repo.branches.delete(decodeURIComponent(head[1]))
        ? new Response(null, { status: 204 })
        : respond(422, { message: 'Reference does not exist' })
    }

    if (route === '/pulls' && method === 'POST') {
      const number = repo.pulls.size + 400
      repo.pulls.set(number, {
        title: body.title,
        head: body.head,
        base: body.base,
        from: repo.branches.get(body.base)!,
      })
      return respond(201, {
        number,
        html_url: `https://github.com/${name}/pull/${number}`,
      })
    }
    const merge = route.match(/^\/pulls\/(\d+)\/merge$/)
    if (merge && method === 'PUT') return mergePull(repo, Number(merge[1]))

    // Commits on main go in the order they’re deployed
    const compare = route.match(/^\/compare\/(\w+)\.\.\.(\w+)$/)
    if (compare && method === 'GET') {
      const [base, head] = [compare[1], compare[2]].map((sha) =>
        repo.deployments.findIndex((deployment) => deployment.sha === sha)
      )
      if (base < 0 || head < 0) return notFound()
      return respond(200, { status: head > base ? 'ahead' : 'behind' })
    }

    if (route === '/deployments' && method === 'GET') {
      const sha = url.searchParams.get('sha')
      return respond(
        200,
        repo.deployments
          .filter((deployment) => deployment.sha === sha)
          .filter(
            (deployment) =>
              Date.now() - deployment.created >= repo.deployTime * 0.2
          )
          .map(({ id, sha }) => ({ id, sha, environment: 'Production' }))
      )
    }
    const statuses = route.match(/^\/deployments\/(\d+)\/statuses$/)
    if (statuses && method === 'GET') {
      const deployment = repo.deployments.find(
        ({ id }) => id === Number(statuses[1])
      )
      if (!deployment) return notFound()
      const done = Date.now() - deployment.created >= repo.deployTime
      return respond(200, [{ state: done ? 'success' : 'in_progress' }])
    }

    return notFound()
  }
}

// One shared repository for each site on the dev server
const shared: Partial<Record<SiteId, FakeRepo>> = {}
const devOptions = { deployTime: 9000, busyMerges: 1 }

function repoFor(site: SiteId) {
  return (shared[site] ??= site === 'parchment' ? studio() : blog())
}

export function fakeGitHub(site: SiteId) {
  return createClient('fake', sites[site].repo, fakeFetch(repoFor(site)))
}

// The studio’s site, which says which commit it’s from once that’s had time to
// build
export async function siteFrom(repo: FakeRepo) {
  const built = repo.deployments.filter(
    ({ created }) => Date.now() - created >= repo.deployTime
  )
  const latest = built.at(-1)
  return latest ? new Response(`${latest.sha}\n`) : notFound()
}

export const fakeSite: typeof fetch = () => siteFrom(repoFor('parchment'))

// The blog’s posts and live notes on main, and a couple of drafts
function blog() {
  const live = import.meta.glob('../../content/notes/*.md', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>
  const posts = import.meta.glob('../../content/blog/*.md', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>
  // A few of the posts’ pictures, for the ones at the top of the list
  const pictures = import.meta.glob(
    '../../public/images/blog/017*-featured-image*.svg',
    { query: '?raw', import: 'default', eager: true }
  ) as Record<string, string>
  return new FakeRepo(
    {
      main: Object.fromEntries([
        ...Object.entries(live).map(([file, text]) => [
          `content/notes/${file.split('/').pop()}`,
          text,
        ]),
        ...Object.entries(posts).map(([file, text]) => [
          `content/blog/${file.split('/').pop()}`,
          text,
        ]),
        ...Object.entries(pictures).map(([file, text]) => [
          `public/images/blog/${file.split('/').pop()}`,
          text,
        ]),
        ['.current-post-id', '177\n'],
      ]),
      drafts: samples,
    },
    devOptions
  )
}

// The studio’s is a repository of its own, so its guides are made up here
function studio() {
  return new FakeRepo(
    {
      main: {
        'src/content/guides/choosing-a-domain-name.md': `---
title: 'Choosing a domain name'
date: '2026-12-10T09:00:00.000Z'
status: published
summary: 'What makes a good one, and what to do when it’s taken.'
---

A domain name is one of the few parts of a website that’s hard to change later.
`,
      },
      drafts: {
        'guides/what-to-have-ready.md': `---
title: 'What to have ready before a website project'
date: '2026-12-20T09:00:00.000Z'
status: draft
summary: 'The few things worth gathering before the first call.'
---

You don’t need a brief to start. A few things do make the first conversation more useful.

- Who the site is for
- What you’d like them to do
- Anything you already have, such as a logo or photos
`,
      },
    },
    devOptions
  )
}

const samples = {
  'notes/hanging-punctuation-in-a-text-field.md': `---
title: 'Hanging punctuation in a text field'
date: '2026-11-29T20:14:00.000Z'
status: draft
---

Writing apps that hang their markup, so a heading’s marks sit out in the margin, keep the text’s edge clean while you write.

## Why it matters

- The edge of the text stays put
- Lists line up with paragraphs
- Quotes read as quotes

> The best tools disappear while you use them.
`,
  'notes/notes-from-the-phone.md': `---
title: 'Notes from the phone'
date: '2026-11-30T08:02:00.000Z'
status: draft
---

A quick test of writing on the go, with an <Icon icon="pen" size={16} variant="none" /> inline.
`,
  // As /new-post leaves one
  'posts/0178-optical-sizes-on-the-web.md': `---
title: 'Optical sizes on the web'
date: '2026-12-02T19:10:00.000Z'
lastmod: '2026-12-02T19:10:00.000Z'
theme: '#fcf9f8'
tags: []
categories: ['Typography']
status: draft
codepen: false
twitter: false
id: 178
fileroot: optical-sizes-on-the-web
---

A typeface drawn for a headline falls apart in a caption, and one drawn for a caption looks heavy in a headline. Optical sizes are how type has dealt with that since it was cut in metal.

## One axis, many sizes

Variable fonts bring it back as an axis, \`opsz\`, and the browser sets it for you.
`,
}

async function listFiles(repo: FakeRepo, query: string) {
  const tree = async (expression: string) => {
    const [branch, folder] = expression.split(':')
    const files = repo.files(branch)
    if (!files) return null
    const entries = []
    for (const [path, text] of files) {
      if (path.slice(0, path.lastIndexOf('/')) !== folder) continue
      const oid = await blobSha(text)
      entries.push({
        name: path.slice(folder.length + 1),
        type: 'blob',
        oid,
        object: { oid, text: typeof text === 'string' ? text : null },
      })
    }
    return { entries }
  }
  const expressions = [
    ...query.matchAll(/(\w+): object\(expression: "([^"]+)"\)/g),
  ]
  const repository: Record<string, unknown> = {}
  for (const [, alias, expression] of expressions) {
    repository[alias] = await tree(expression)
  }
  return respond(200, { data: { repository } })
}

async function getFile(repo: FakeRepo, path: string, branch: string) {
  const files = repo.files(branch)
  const text = files?.get(path)
  if (text === undefined) {
    // A folder lists what’s in it
    const entries = []
    for (const [name, file] of files ?? []) {
      if (name.slice(0, name.lastIndexOf('/')) !== path) continue
      entries.push({
        name: name.slice(path.length + 1),
        path: name,
        sha: await blobSha(file),
        type: 'file',
      })
    }
    return entries.length ? respond(200, entries) : notFound()
  }
  return respond(200, {
    path,
    sha: await blobSha(text),
    content: toBase64(text),
  })
}

async function putFile(
  repo: FakeRepo,
  path: string,
  body: { content: string; sha?: string; branch: string }
) {
  const files = repo.files(body.branch)
  if (!files) return notFound()
  const current = files.get(path)
  if (current !== undefined && !body.sha) {
    return respond(422, {
      message: 'Invalid request.\n\n"sha" wasn’t supplied.',
    })
  }
  if (
    body.sha &&
    (current === undefined || (await blobSha(current)) !== body.sha)
  ) {
    return respond(409, { message: `${path} does not match ${body.sha}` })
  }
  const text = isImage(path)
    ? Uint8Array.from(atob(body.content), (c) => c.charCodeAt(0))
    : decode(body.content)
  const commit = repo.change(body.branch, (next) => next.set(path, text))
  return respond(current === undefined ? 201 : 200, {
    content: { path, sha: await blobSha(text) },
    commit: { sha: commit },
  })
}

async function deleteFile(
  repo: FakeRepo,
  path: string,
  body: { sha: string; branch: string }
) {
  const current = repo.files(body.branch)?.get(path)
  if (current === undefined) return notFound()
  if ((await blobSha(current)) !== body.sha) {
    return respond(409, { message: `${path} does not match ${body.sha}` })
  }
  const commit = repo.change(body.branch, (next) => next.delete(path))
  return respond(200, { commit: { sha: commit } })
}

// A squash merge: what changed on the branch since it left its base, applied
// to the base as one commit
function mergePull(repo: FakeRepo, number: number) {
  const pull = repo.pulls.get(number)
  if (!pull) return notFound()
  if (pull.merged)
    return respond(405, { message: 'Pull Request is not mergeable' })
  if (repo.busyMerges > 0) {
    repo.busyMerges--
    return respond(405, {
      message: 'Base branch was modified. Review and try the merge again.',
    })
  }
  const before = repo.commits.get(pull.from)!
  const after = repo.files(pull.head)
  if (!after) return respond(422, { message: 'Head branch does not exist' })
  const sha = repo.change(pull.base, (files) => {
    for (const path of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(path) === after.get(path)) continue
      if (after.has(path)) files.set(path, after.get(path)!)
      else files.delete(path)
    }
  })
  pull.merged = sha
  if (pull.base === 'main') {
    repo.deployments.push({
      id: repo.deployments.length + 1,
      sha,
      created: Date.now(),
    })
  }
  return respond(200, { sha, merged: true })
}

function respond(status: number, data: unknown) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function notFound() {
  return respond(404, { message: 'Not Found' })
}

function randomSha() {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}

function isImage(path: string) {
  return /\.(png|jpg|gif|webp|avif)$/.test(path)
}

function toBase64(file: string | Uint8Array) {
  if (typeof file === 'string') return encode(file)
  let binary = ''
  for (const byte of file) binary += String.fromCharCode(byte)
  return btoa(binary)
}

// Git’s own blob sha, so a file’s sha is the same on every branch, as it is
// on GitHub
async function blobSha(file: string | Uint8Array) {
  const bytes = typeof file === 'string' ? new TextEncoder().encode(file) : file
  const header = new TextEncoder().encode(`blob ${bytes.length}\0`)
  const data = new Uint8Array(header.length + bytes.length)
  data.set(header)
  data.set(bytes, header.length)
  const digest = await crypto.subtle.digest('SHA-1', data)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}
