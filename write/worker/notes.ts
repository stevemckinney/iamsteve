import { noteSchema, postSchema } from '../../lib/content-schemas.mjs'
import { findHeading } from '../../lib/note-heading.mjs'
import { missingFrom, postSlug, sameDetails } from '../shared/details'
import {
  kindOf,
  kinds,
  kindsOf,
  siteOf,
  sites,
  slugOf,
  type Kind,
  type SiteId,
} from '../shared/kinds'
import { slugify } from '../shared/slug'
import type {
  Branch,
  DeployState,
  Merge,
  Note,
  NoteData,
  NoteInput,
  NoteList,
  Post,
} from '../shared/types'
import { read, tidy, write } from './frontmatter'
import { decode, encode, GitHubError, type GitHub } from './github'
import { HttpError } from './http'
import { carryImages, clearImages } from './images'

// The last number a post took, which the Manage post IDs action keeps too
const lastNumber = '.current-post-id'

// Every draft, and what’s live, with what’s written in them, in one request.
// Live posts have one of their own
const listQuery = (
  site: SiteId
) => `query Notes($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ${kindsOf(site)
      .flatMap((kind) => [
        `drafts_${kind}: object(expression: "drafts:${kinds[kind].files.drafts}") { ...files }`,
        kind === 'post'
          ? ''
          : `main_${kind}: object(expression: "main:${kinds[kind].files.main}") { ...files }`,
      ])
      .join('\n    ')}
  }
}
fragment files on GitObject {
  ... on Tree { entries { name type object { ... on Blob { oid text } } } }
}`

interface Tree {
  entries: {
    name: string
    type: string
    object: { oid: string; text: string | null } | null
  }[]
}

export async function listNotes(
  gh: GitHub,
  site: SiteId = 'iamsteve'
): Promise<NoteList> {
  const { repository } = await gh.graphql<{
    repository: Record<string, Tree | null | undefined>
  }>(listQuery(site))
  const notes = (branch: Branch, kind: Kind) =>
    (repository[`${branch}_${kind}`]?.entries ?? [])
      .filter(
        (entry) =>
          entry.type === 'blob' &&
          entry.name.endsWith('.md') &&
          typeof entry.object?.text === 'string'
      )
      .map((entry) =>
        toNote(
          `${kinds[kind].files[branch]}/${entry.name}`,
          branch,
          entry.object!.oid,
          entry.object!.text!
        )
      )
  // The site shows a note only once it says it’s published, so a file on main
  // still marked a draft, such as a stray copy, isn’t live here either and
  // can’t be unpublished
  return {
    drafts: kindsOf(site)
      .flatMap((kind) => notes('drafts', kind))
      .sort(newestFirst),
    live: kindsOf(site)
      .flatMap((kind) => notes('main', kind))
      .filter((note) => note.data.status === 'published')
      .sort(newestFirst),
  }
}

const postsQuery = `query Posts($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    posts: object(expression: "main:${kinds.post.files.main}") { ...files }
  }
}
fragment files on GitObject {
  ... on Tree { entries { name type object { ... on Blob { oid text } } } }
}`

// The posts on the site, by what the list shows of them. Their text is left
// out, as all of it together is a megabyte
export async function listPosts(gh: GitHub): Promise<Post[]> {
  const { repository } = await gh.graphql<{
    repository: { posts: Tree | null }
  }>(postsQuery)
  return (repository.posts?.entries ?? [])
    .flatMap((entry): Post[] => {
      const text = entry.object?.text
      if (entry.type !== 'blob' || !entry.name.endsWith('.md') || !text)
        return []
      const path = `${kinds.post.files.main}/${entry.name}`
      const top = text.slice(0, text.indexOf('\n---', 4) + 4)
      const { body: _, ...post } = toNote(path, 'main', entry.object!.oid, top)
      const { title, date, status, summary } = post.data
      return isOnSite(status)
        ? [{ ...post, data: { title, date, status, summary } }]
        : []
    })
    .sort(newestFirst)
}

export async function readPost(gh: GitHub, path: string): Promise<Note> {
  const file = await getFile(gh, path, 'main')
  const post = file && toNote(path, 'main', file.sha, file.text)
  if (!post || !isOnSite(post.data.status)) {
    throw new HttpError(404, 'This post isn’t on the site')
  }
  return post
}

// The site has an unlisted post at its address, and leaves it out of its lists
function isOnSite(status: NoteData['status']) {
  return status === 'open' || status === 'unlisted'
}

function newestFirst(a: Post, b: Post) {
  return b.data.date.localeCompare(a.data.date)
}

// A new draft takes a name from its title, and keeps it as the title changes.
// Publishing works the address out from the title again
export async function saveDraft(
  gh: GitHub,
  input: NoteInput,
  message?: string
): Promise<Note> {
  const kind = input.path ? kindOf(input.path) : input.kind ?? 'note'
  const written: NoteData = {
    ...input.data,
    status: 'draft',
    date: input.data.date || new Date().toISOString(),
  }
  // Over the file it replaces, if there is one, and without a commit when
  // that says the same already
  const put = async (path: string, file?: { sha: string; text?: string }) => {
    const data = kind === 'post' ? completePost(written, path) : written
    const text = format(kind, data, input.body)
    return toNote(
      path,
      'drafts',
      file?.text === text
        ? file.sha
        : await putFile(gh, {
            path,
            branch: 'drafts',
            text,
            sha: file?.sha,
            message:
              message ??
              `${file ? 'Update draft' : `Start ${kind}`}: ${data.title}`,
          }),
      text
    )
  }

  if (input.path) {
    if (!input.sha) throw new HttpError(400, 'A saved draft needs its sha')
    try {
      return await put(input.path, { sha: input.sha })
    } catch (error) {
      if (!isStale(error)) throw error
    }
    // GitHub refuses a save when the file’s changed since, and now and then
    // when another file on the branch changed at the same moment. A file
    // that’s still as it was, or that this device wrote, is safe to save over
    const current = await getFile(gh, input.path, 'drafts')
    if (current && (current.sha === input.sha || isOurs(current.text, input))) {
      return put(input.path, current)
    }
    throw conflictWith(input.path, 'drafts', current)
  }

  const folder = kinds[kind].files.drafts
  const slug =
    (kind === 'post' ? postSlug(written) : slugify(written.title)) || 'untitled'
  let number = 0
  if (kind === 'post') {
    const [drafts, live] = await Promise.all([
      listFiles(gh, folder, 'drafts'),
      postNumbers(gh),
    ])
    // The same post, from a first save whose answer didn’t arrive. It has a
    // number of its own by now, so it’s found by its address
    for (const name of drafts.filter(
      (name) => slugOf(`posts/${name}`) === slug
    )) {
      const existing = await getFile(gh, `${folder}/${name}`, 'drafts')
      if (existing && isOurs(existing.text, input))
        return put(`${folder}/${name}`, existing)
    }
    number = Math.max(live.last, ...drafts.map(numberOf)) + 1
  }
  for (let n = 0; n < 20; n++) {
    const path =
      kind === 'post'
        ? `${folder}/${pad(number + n)}-${slug}.md`
        : `${folder}/${n ? `${slug}-${n + 1}` : slug}.md`
    try {
      return await put(path)
    } catch (error) {
      // 422 without a sha means a file already has the name
      if (!(error instanceof GitHubError && error.status === 422)) throw error
    }
    // The same note, from a first save whose answer didn’t arrive
    const existing = await getFile(gh, path, 'drafts')
    if (existing && isOurs(existing.text, input)) return put(path, existing)
  }
  throw new HttpError(409, 'Couldn’t find a free name for this draft')
}

export async function deleteDraft(
  gh: GitHub,
  input: { path: string; sha: string; title?: string }
) {
  try {
    await gh.request('DELETE', `/contents/${filePath(input.path)}`, {
      message: `Delete draft: ${input.title || input.path}`,
      sha: input.sha,
      branch: 'drafts',
    })
  } catch (error) {
    if (isStale(error)) throw await conflict(gh, input.path, 'drafts')
    throw error
  }
}

// Does what /publish does: the note goes on main through a pull request of its
// own, merged straight away, then comes off the drafts branch
export async function publishDraft(
  gh: GitHub,
  input: NoteInput
): Promise<Merge & { note: Note; warning?: string }> {
  const kind = input.path ? kindOf(input.path) : input.kind ?? 'note'
  const slug = addressFor(kind, input.data)
  check(kind, input)

  const draft = input.path ? await getFile(gh, input.path, 'drafts') : null
  if (draft && draft.sha !== input.sha && !isOurs(draft.text, input)) {
    throw conflictWith(input.path!, 'drafts', draft)
  }
  const numbers = kind === 'post' ? await postNumbers(gh) : null
  const data: NoteData = { ...input.data, ...stamp(kind) }
  let path = `${kinds[kind].files.main}/${slug}.md`
  if (numbers) {
    // A post keeps its number, unless another went live with it first
    const own = Number(data.id) || numberOf(input.path ?? '')
    const taken = numbers.names.some((name) => numberOf(name) === own)
    const id = own && !taken ? own : numbers.last + 1
    const name = numbers.names.find(
      (name) => slugOf(`${kinds.post.files.main}/${name}`) === slug
    )
    path = `${kinds.post.files.main}/${name ?? `${pad(id)}-${slug}.md`}`
    Object.assign(data, completePost({ ...data, id, fileroot: slug }, path))
    // The site’s own picture, for a link to the post when it’s shared
    data.ogImage ||= '/opengraph-image.png'
  }
  // Live already, with this note in it, means a publish went through but its
  // answer didn’t arrive. What’s left is to clear the draft
  const live = await getFile(gh, path, 'main')
  if (live && !isOurs(live.text, input)) throw clash(kind, slug)

  let merge: Omit<Merge, 'url'> & { sha: string; text: string }
  let images: Awaited<ReturnType<typeof carryImages>> = []
  if (live) {
    merge = { commit: await mainHead(gh), sha: live.sha, text: live.text }
  } else {
    const text = format(kind, data, input.body)
    images = await carryImages(gh, text, kinds[kind].site)
    const files: FileChange[] = [{ path, text }, ...images.map(onMain)]
    if (numbers && Number(data.id) > numbers.counted)
      files.push({
        path: lastNumber,
        text: `${data.id}\n`,
        sha: numbers.sha,
      })
    const change = await mergeChange(gh, {
      branch: `write/publish-${slug}`,
      title: input.message?.trim() || `Add ${kind}: ${data.title}`,
      body: `Publishes ${urlOf(path)}.`,
      files,
    })
    merge = { ...change, sha: change.shas[path], text }
  }

  let warning: string | undefined
  if (draft && input.path) {
    try {
      await gh.request('DELETE', `/contents/${filePath(input.path)}`, {
        message: `Remove published ${kind}: ${input.data.title}`,
        sha: draft.sha,
        branch: 'drafts',
      })
    } catch {
      warning = `It’s live, but ${input.path} is still on the drafts branch`
    }
  }
  await clearImages(gh, images)

  return {
    commit: merge.commit,
    pr: merge.pr,
    url: urlOf(path),
    note: toNote(path, 'main', merge.sha, merge.text),
    warning,
  }
}

// The note goes back to the drafts branch first, so it’s never in neither
// place, then comes off main through a pull request
export async function unpublishNote(
  gh: GitHub,
  input: { path: string; sha: string }
): Promise<Merge & { note: Note }> {
  const kind = kindOf(input.path)
  const slug = slugOf(input.path)
  const url = urlOf(input.path)
  const live = await getFile(gh, input.path, 'main')
  if (!live) {
    // Off the site and back in the drafts already, from an unpublish whose
    // answer didn’t arrive
    const path = input.path.replace(
      kinds[kind].files.main,
      kinds[kind].files.drafts
    )
    const draft = await getFile(gh, path, 'drafts')
    if (!draft) throw new HttpError(404, `This ${kind} isn’t live any more`)
    return {
      commit: await mainHead(gh),
      url,
      note: toNote(path, 'drafts', draft.sha, draft.text),
    }
  }
  if (live.sha !== input.sha) throw conflictWith(input.path, 'main', live)

  // A second try finds the draft the first one made, rather than another
  const note = toNote(input.path, 'main', live.sha, live.text)
  const draft = await returnDraft(gh, kind, note)
  const merge = await mergeChange(gh, {
    branch: `write/unpublish-${slug}`,
    title: `Unpublish ${kind}: ${note.data.title}`,
    body: `Takes ${url} off the site. It’s back on the drafts branch as \`${draft.path}\`.`,
    files: [{ path: input.path, sha: live.sha }],
  })
  return { commit: merge.commit, pr: merge.pr, url, note: draft }
}

// A post goes back under the number and address it has, so it keeps both if
// it’s published again
async function returnDraft(gh: GitHub, kind: Kind, note: Note) {
  const message = `Return ${kind} to drafts: ${note.data.title}`
  if (kind !== 'post') {
    const data: NoteData = { ...note.data, status: 'draft' }
    return saveDraft(gh, { kind, data, body: note.body }, message)
  }
  const path = note.path.replace(kinds.post.files.main, kinds.post.files.drafts)
  const text = format(
    kind,
    { ...note.data, status: 'draft', fileroot: slugOf(note.path) },
    note.body
  )
  const existing = await getFile(gh, path, 'drafts')
  if (existing && !isOurs(existing.text, note)) {
    throw new HttpError(409, `There’s another draft at ${path}`)
  }
  const sha =
    existing?.text === text
      ? existing.sha
      : await putFile(gh, {
          path,
          branch: 'drafts',
          text,
          sha: existing?.sha,
          message,
        })
  return toNote(path, 'drafts', sha, text)
}

// An edit to a live note goes through a pull request too. A new title means a
// new address, so the file moves with it. A post stays at the address it has,
// as others link to it
export async function updateNote(
  gh: GitHub,
  input: NoteInput
): Promise<Merge & { note: Note }> {
  if (!input.path || !input.sha) {
    throw new HttpError(400, 'An update needs the live note’s path and sha')
  }
  const kind = kindOf(input.path)
  const path =
    kind === 'post'
      ? input.path
      : `${kinds[kind].files.main}/${addressFor(kind, input.data)}.md`
  const slug = slugOf(path)
  check(kind, input)

  const live = await getFile(gh, input.path, 'main')
  const target = path === input.path ? live : await getFile(gh, path, 'main')
  // Live as it is already: an update that went through, though its answer
  // didn’t arrive, or one with nothing in it to change
  if (target && isOurs(target.text, input) && (path === input.path || !live)) {
    return {
      commit: await mainHead(gh),
      url: urlOf(path),
      note: toNote(path, 'main', target.sha, target.text),
    }
  }
  if (!live) throw new HttpError(404, `This ${kind} isn’t live any more`)
  if (live.sha !== input.sha) throw conflictWith(input.path, 'main', live)
  if (target && path !== input.path) throw clash(kind, slug)

  const before = read(live.text).data
  const data: NoteData = {
    ...input.data,
    ...stamp(kind),
    status: toNote(path, 'main', live.sha, live.text).data.status,
    date: typeof before.date === 'string' ? before.date : input.data.date,
  }
  const text = format(kind, data, input.body)
  const files: FileChange[] = [
    { path, text, sha: path === input.path ? live.sha : undefined },
  ]
  if (path !== input.path) files.push({ path: input.path, sha: live.sha })
  const images = await carryImages(gh, text, kinds[kind].site)
  files.push(...images.map(onMain))

  const merge = await mergeChange(gh, {
    branch: `write/update-${slug}`,
    title: input.message?.trim() || `Update ${kind}: ${data.title}`,
    body: `Updates ${urlOf(path)}.`,
    files,
  })
  await clearImages(gh, images)
  return {
    commit: merge.commit,
    pr: merge.pr,
    url: urlOf(path),
    note: toNote(path, 'main', merge.shas[path], text),
  }
}

// Whether a commit on main is live yet. Vercel reports each deploy back to
// GitHub, against the commit it built
export async function findDeploy(
  gh: GitHub,
  sha: string,
  site: SiteId = 'iamsteve',
  fetcher: typeof fetch = (input, init) => fetch(input, init)
): Promise<{ state: DeployState; url?: string }> {
  if (sites[site].host === 'Cloudflare') {
    const live = await isLive(gh, sha, site, fetcher)
    return { state: live ? 'live' : 'building' }
  }
  const deployments = await gh.request<{ id: number }[]>(
    'GET',
    `/deployments?sha=${sha}&environment=Production&per_page=1`
  )
  if (!deployments.length) return { state: 'waiting' }
  const [status] = await gh.request<
    { state: string; log_url?: string; target_url?: string }[]
  >('GET', `/deployments/${deployments[0].id}/statuses?per_page=1`)
  if (!status) return { state: 'building' }
  if (status.state === 'success') return { state: 'live' }
  if (status.state === 'failure' || status.state === 'error') {
    return { state: 'failed', url: status.log_url || status.target_url }
  }
  return { state: 'building' }
}

// The site says which commit it was built from. That’s this one, or a later one
// with this in it when another merged straight after. A build that fails looks
// the same as one that’s still going
async function isLive(
  gh: GitHub,
  sha: string,
  site: SiteId,
  fetcher: typeof fetch
) {
  const response = await fetcher(`${sites[site].url}/commit.txt?${Date.now()}`)
  const live = response.ok ? (await response.text()).trim() : ''
  if (!/^[0-9a-f]{40}$/.test(live)) return false
  if (live === sha) return true
  const { status } = await gh.request<{ status: string }>(
    'GET',
    `/compare/${sha}...${live}?per_page=1`
  )
  return status === 'ahead'
}

interface FileChange {
  path: string
  // Without text or base64, the file goes
  text?: string
  // An image’s bytes, as GitHub takes them
  base64?: string
  sha?: string
}

// A branch off main with the change, a pull request for it, a squash merge,
// and the branch gone, as /publish leaves things
async function mergeChange(
  gh: GitHub,
  change: { branch: string; title: string; body: string; files: FileChange[] }
): Promise<Omit<Merge, 'url'> & { shas: Record<string, string> }> {
  const { branch } = change
  await createBranch(gh, branch, await mainHead(gh))
  try {
    const shas: Record<string, string> = {}
    for (const file of change.files) {
      if (file.text === undefined && file.base64 === undefined) {
        await gh.request('DELETE', `/contents/${filePath(file.path)}`, {
          message: change.title,
          sha: file.sha,
          branch,
        })
      } else {
        shas[file.path] = await putFile(gh, {
          path: file.path,
          branch,
          text: file.text,
          base64: file.base64,
          sha: file.sha,
          message: change.title,
        })
      }
    }
    const pr = await gh.request<{ number: number; html_url: string }>(
      'POST',
      '/pulls',
      { title: change.title, head: branch, base: 'main', body: change.body }
    )
    const merged = await merge(gh, pr.number)
    await removeBranch(gh, branch)
    return {
      pr: { number: pr.number, url: pr.html_url },
      commit: merged.sha,
      shas,
    }
  } catch (error) {
    // Deleting the branch closes its pull request, so nothing’s left half done
    await removeBranch(gh, branch)
    throw error
  }
}

async function mainHead(gh: GitHub) {
  const main = await gh.request<{ object: { sha: string } }>(
    'GET',
    '/git/ref/heads/main'
  )
  return main.object.sha
}

async function createBranch(gh: GitHub, name: string, sha: string) {
  const create = () =>
    gh.request('POST', '/git/refs', { ref: `refs/heads/${name}`, sha })
  try {
    await create()
  } catch (error) {
    if (!(error instanceof GitHubError && error.status === 422)) throw error
    // Left by a try that stopped part way. Branches under write/ are the
    // app’s own, so it clears it and starts again
    await removeBranch(gh, name)
    await create()
  }
}

async function removeBranch(gh: GitHub, branch: string) {
  await gh.request('DELETE', `/git/refs/heads/${branch}`).catch(() => undefined)
}

// GitHub works out whether a new pull request can merge after it opens, and
// answers 405 until it has
async function merge(gh: GitHub, number: number) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await gh.request<{ sha: string }>(
        'PUT',
        `/pulls/${number}/merge`,
        {
          merge_method: 'squash',
        }
      )
    } catch (error) {
      const waiting =
        error instanceof GitHubError &&
        (error.status === 405 || error.status === 409)
      if (!waiting || attempt === 6) throw error
      await new Promise((resolve) => setTimeout(resolve, 750 * attempt))
    }
  }
}

async function getFile(gh: GitHub, path: string, branch: string) {
  try {
    const file = await gh.request<{ sha: string; content: string }>(
      'GET',
      `/contents/${filePath(path)}?ref=${encodeURIComponent(branch)}`
    )
    return { sha: file.sha, text: decode(file.content) }
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return null
    throw error
  }
}

// The names of a folder’s Markdown files, and of its folders
async function listFiles(gh: GitHub, folder: string, branch: Branch) {
  try {
    const entries = await gh.request<{ name: string }[]>(
      'GET',
      `/contents/${folder}?ref=${branch}`
    )
    return entries.map(({ name }) => name)
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return []
    throw error
  }
}

async function putFile(
  gh: GitHub,
  file: {
    path: string
    branch: string
    text?: string
    base64?: string
    sha?: string
    message: string
  }
) {
  const result = await gh.request<{ content: { sha: string } }>(
    'PUT',
    `/contents/${filePath(file.path)}`,
    {
      message: file.message,
      content: file.base64 ?? encode(file.text!),
      branch: file.branch,
      sha: file.sha,
    }
  )
  return result.content.sha
}

// A save that started from an older version answers with the file as it is now
async function conflict(gh: GitHub, path: string, branch: Branch) {
  return conflictWith(path, branch, await getFile(gh, path, branch))
}

function conflictWith(
  path: string,
  branch: Branch,
  current: { sha: string; text: string } | null
) {
  return new HttpError(409, `This ${kindOf(path)} changed on another device`, {
    current: current ? toNote(path, branch, current.sha, current.text) : null,
  })
}

function clash(kind: Kind, slug: string) {
  return new HttpError(
    409,
    `A live ${kind} already has the address /${kinds[kind].address}/${slug}. ${
      kind === 'post'
        ? 'Give this one its own in Details'
        : 'A different title gives this one its own'
    }`
  )
}

function urlOf(path: string) {
  const kind = kindOf(path)
  return `${siteOf(kind).url}/${kinds[kind].address}/${slugOf(path)}`
}

// What going live says of it, and when
function stamp(kind: Kind) {
  const date = new Date().toISOString()
  return kind === 'post'
    ? { status: 'open' as const, date, lastmod: date }
    : { status: 'published' as const, date }
}

// The posts on main and the highest number any has had. The counter has
// fallen behind the files before, so it’s whichever is higher
async function postNumbers(gh: GitHub) {
  const [names, counter] = await Promise.all([
    listFiles(gh, kinds.post.files.main, 'main'),
    getFile(gh, lastNumber, 'main'),
  ])
  const counted = parseInt(counter?.text ?? '') || 0
  return {
    names,
    counted,
    sha: counter?.sha,
    last: Math.max(counted, ...names.map(numberOf)),
  }
}

function numberOf(file: string) {
  return Number(file.match(/(?:^|\/)(\d{4})-[^/]*$/)?.[1] ?? 0)
}

function pad(number: number) {
  return String(number).padStart(4, '0')
}

// What /new-post writes at the top of a post, for one started here, and
// whatever the site’s build needs that one written by hand left out
function completePost(data: NoteData, path: string): NoteData {
  return {
    theme: '#fcf9f8',
    tags: [],
    codepen: false,
    twitter: false,
    ...data,
    lastmod: data.lastmod || data.date,
    categories: data.categories ?? [],
    id: numberOf(path) || data.id,
  }
}

function isStale(error: unknown) {
  return error instanceof GitHubError && error.status === 409
}

// A file this device wrote: the note as it’s being sent now, or a save whose
// answer was lost on the way back
function isOurs(text: string, input: NoteInput) {
  const { data, body } = read(text)
  return [
    { title: input.data.title, body: input.body, details: input.data },
    ...(input.sent ?? []),
  ].some(
    (sent) =>
      sent.title === data.title &&
      tidy(sent.body) === body &&
      (!sent.details || sameDetails(sent.details, data))
  )
}

const statuses: Record<Kind, NoteData['status'][]> = {
  note: ['published'],
  guide: ['published'],
  post: ['open', 'unlisted', 'closed'],
}

function toNote(path: string, branch: Branch, sha: string, text: string): Note {
  const { data, body } = read(text)
  const name = slugOf(path)
  const status = data.status as NoteData['status']
  return {
    path,
    branch,
    sha,
    data: {
      ...data,
      title: typeof data.title === 'string' ? data.title : name,
      date: typeof data.date === 'string' ? data.date : '',
      status: statuses[kindOf(path)].includes(status) ? status : 'draft',
    },
    body,
  }
}

function addressFor(kind: Kind, data: NoteData) {
  const slug = kind === 'post' ? postSlug(data) : slugify(data.title)
  if (!slug) {
    throw new HttpError(
      422,
      'Its address comes from the title, so the title needs a letter or number in it'
    )
  }
  return slug
}

function check(kind: Kind, input: NoteInput) {
  if (kind === 'guide') return
  if (kind === 'note') return checkHeadings(input.body)
  const missing = missingFrom(input.data)
  if (missing.category || missing.summary) {
    throw new HttpError(
      422,
      'A post needs a category and a summary before it goes on the site'
    )
  }
}

// The Process notes action takes the first line starting with “# ” out of a
// note, outside fenced code, so a note with one would lose it on the way to
// main. The rule is the action’s own
function checkHeadings(body: string) {
  const heading = findHeading(body)
  if (heading) {
    const line = body.slice(0, heading.start).split('\n').length
    throw new HttpError(
      422,
      `Line ${line} starts with “# ”, which the Process notes action takes out. A heading takes ## instead`
    )
  }
}

// The same schema the build uses, so a note the app writes can’t fail it
function format(kind: Kind, data: NoteData, body: string) {
  if (!data.title?.trim()) throw new HttpError(422, `A ${kind} needs a title`)
  const schema = kind === 'post' ? postSchema : noteSchema
  // An empty detail is left out of the file, so it’s left out here
  const result = schema.safeParse({
    ...Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== '')
    ),
    content: body,
  })
  if (!result.success) {
    throw new HttpError(
      422,
      `The site wouldn’t build with this ${kind}: ${result.error.issues
        .map(
          (issue: { path: PropertyKey[]; message: string }) =>
            `${issue.path.join('.')} ${issue.message}`
        )
        .join(', ')}`
    )
  }
  return write(data, body, kind)
}

// A new file on main, without the sha it has on the drafts branch
function onMain({ path, base64 }: { path: string; base64: string }) {
  return { path, base64 }
}

function filePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/')
}
