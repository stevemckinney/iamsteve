import { noteSchema } from '../../lib/content-schemas.mjs'
import { slugify } from '../shared/slug'
import type {
  Branch,
  DeployState,
  Merge,
  Note,
  NoteData,
  NoteInput,
  NoteList,
} from '../shared/types'
import { read, write } from './frontmatter'
import { decode, encode, GitHubError, type GitHub } from './github'
import { HttpError } from './http'

const site = 'https://iamsteve.me'
const folders: Record<Branch, string> = {
  drafts: 'notes',
  main: 'content/notes',
}

// Every draft and live note, with what’s written in them, in one request
const listQuery = `query Notes($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    drafts: object(expression: "drafts:${folders.drafts}") { ...files }
    live: object(expression: "main:${folders.main}") { ...files }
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

export async function listNotes(gh: GitHub): Promise<NoteList> {
  const { repository } = await gh.graphql<{
    repository: { drafts: Tree | null; live: Tree | null }
  }>(listQuery)
  const notes = (tree: Tree | null, branch: Branch) =>
    (tree?.entries ?? [])
      .filter(
        (entry) =>
          entry.type === 'blob' &&
          entry.name.endsWith('.md') &&
          typeof entry.object?.text === 'string'
      )
      .map((entry) =>
        toNote(
          `${folders[branch]}/${entry.name}`,
          branch,
          entry.object!.oid,
          entry.object!.text!
        )
      )
      .sort((a, b) => b.data.date.localeCompare(a.data.date))
  return {
    drafts: notes(repository.drafts, 'drafts'),
    live: notes(repository.live, 'main'),
  }
}

// A new draft takes a name from its title, and keeps it as the title changes.
// Publishing works the address out from the title again
export async function saveDraft(
  gh: GitHub,
  input: NoteInput,
  message?: string
): Promise<Note> {
  const data: NoteData = {
    ...input.data,
    status: 'draft',
    date: input.data.date || new Date().toISOString(),
  }
  const text = format(data, input.body)
  const body = read(text).body

  if (input.path) {
    if (!input.sha) throw new HttpError(400, 'A saved draft needs its sha')
    try {
      const sha = await putFile(gh, {
        path: input.path,
        branch: 'drafts',
        text,
        sha: input.sha,
        message: message ?? `Update draft: ${data.title}`,
      })
      return { path: input.path, branch: 'drafts', sha, data, body }
    } catch (error) {
      if (isStale(error)) throw await conflict(gh, input.path, 'drafts')
      throw error
    }
  }

  const slug = slugify(data.title) || 'untitled'
  for (let n = 0; n < 20; n++) {
    const path = `${folders.drafts}/${n ? `${slug}-${n + 1}` : slug}.md`
    try {
      const sha = await putFile(gh, {
        path,
        branch: 'drafts',
        text,
        message: message ?? `Start note: ${data.title}`,
      })
      return { path, branch: 'drafts', sha, data, body }
    } catch (error) {
      // 422 without a sha means a file already has the name
      if (error instanceof GitHubError && error.status === 422) continue
      throw error
    }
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
  const slug = addressFor(input.data.title)
  const path = `${folders.main}/${slug}.md`

  const draft = input.path ? await getFile(gh, input.path, 'drafts') : null
  if (draft && draft.sha !== input.sha) {
    throw await conflict(gh, input.path!, 'drafts')
  }
  if (await getFile(gh, path, 'main')) {
    throw new HttpError(
      409,
      `A live note already has the address /notes/${slug}. A different title gives this one its own`
    )
  }
  checkHeadings(input.body)

  const data: NoteData = {
    ...input.data,
    status: 'published',
    date: new Date().toISOString(),
  }
  const text = format(data, input.body)
  const merge = await mergeChange(gh, {
    branch: `note/${slug}`,
    title: `Add note: ${data.title}`,
    body: `Publishes ${site}/notes/${slug}.`,
    files: [{ path, text }],
  })

  let warning: string | undefined
  if (draft && input.path) {
    try {
      await gh.request('DELETE', `/contents/${filePath(input.path)}`, {
        message: `Remove published note: ${data.title}`,
        sha: draft.sha,
        branch: 'drafts',
      })
    } catch {
      warning = `It’s live, but ${input.path} is still on the drafts branch`
    }
  }

  return {
    ...merge,
    url: `${site}/notes/${slug}`,
    note: {
      path,
      branch: 'main',
      sha: merge.shas[path],
      data,
      body: read(text).body,
    },
    warning,
  }
}

// The note goes back to the drafts branch first, so it’s never in neither
// place, then comes off main through a pull request
export async function unpublishNote(
  gh: GitHub,
  input: { path: string; sha: string }
): Promise<Merge & { note: Note }> {
  const live = await liveFile(gh, input)
  const { data, body } = read(live.text)
  const slug = input.path.replace(/^.*\/|\.md$/g, '')
  const note = toNote(input.path, 'main', live.sha, live.text)
  const draft = await saveDraft(
    gh,
    { data: { ...note.data, status: 'draft' }, body },
    `Return note to drafts: ${note.data.title}`
  )
  const merge = await mergeChange(gh, {
    branch: `unpublish/${slug}`,
    title: `Unpublish note: ${note.data.title || data.title}`,
    body: `Takes ${site}/notes/${slug} off the site. It’s back on the drafts branch as \`${draft.path}\`.`,
    files: [{ path: input.path, sha: live.sha }],
  })
  return { ...merge, url: `${site}/notes/${slug}`, note: draft }
}

// An edit to a live note goes through a pull request too. A new title means a
// new address, so the file moves with it
export async function updateNote(
  gh: GitHub,
  input: NoteInput
): Promise<Merge & { note: Note }> {
  if (!input.path || !input.sha) {
    throw new HttpError(400, 'An update needs the live note’s path and sha')
  }
  const live = await liveFile(gh, { path: input.path, sha: input.sha })
  const before = read(live.text).data
  const slug = addressFor(input.data.title)
  const path = `${folders.main}/${slug}.md`
  checkHeadings(input.body)

  const data: NoteData = {
    ...input.data,
    status: 'published',
    date: typeof before.date === 'string' ? before.date : input.data.date,
  }
  const text = format(data, input.body)
  const files: FileChange[] = [
    { path, text, sha: path === input.path ? live.sha : undefined },
  ]
  if (path !== input.path) {
    if (await getFile(gh, path, 'main')) {
      throw new HttpError(
        409,
        `A live note already has the address /notes/${slug}. A different title gives this one its own`
      )
    }
    files.push({ path: input.path, sha: live.sha })
  }

  const merge = await mergeChange(gh, {
    branch: `update/${slug}`,
    title: `Update note: ${data.title}`,
    body: `Updates ${site}/notes/${slug}.`,
    files,
  })
  return {
    ...merge,
    url: `${site}/notes/${slug}`,
    note: {
      path,
      branch: 'main',
      sha: merge.shas[path],
      data,
      body: read(text).body,
    },
  }
}

// Vercel reports each deploy back to GitHub, against the commit it built
export async function findDeploy(
  gh: GitHub,
  sha: string
): Promise<{ state: DeployState; url?: string }> {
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

interface FileChange {
  path: string
  // Without text, the file goes
  text?: string
  sha?: string
}

// A branch off main with the change, a pull request for it, a squash merge,
// and the branch gone, as /publish leaves things
async function mergeChange(
  gh: GitHub,
  change: { branch: string; title: string; body: string; files: FileChange[] }
): Promise<Omit<Merge, 'url'> & { shas: Record<string, string> }> {
  const main = await gh.request<{ object: { sha: string } }>(
    'GET',
    '/git/ref/heads/main'
  )
  const branch = await createBranch(gh, change.branch, main.object.sha)
  try {
    const shas: Record<string, string> = {}
    for (const file of change.files) {
      if (file.text === undefined) {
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

async function createBranch(gh: GitHub, name: string, sha: string) {
  for (let n = 1; n <= 10; n++) {
    const branch = n === 1 ? name : `${name}-${n}`
    try {
      await gh.request('POST', '/git/refs', {
        ref: `refs/heads/${branch}`,
        sha,
      })
      return branch
    } catch (error) {
      if (error instanceof GitHubError && error.status === 422) continue
      throw error
    }
  }
  throw new HttpError(409, `Couldn’t make a branch for ${name}`)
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

async function putFile(
  gh: GitHub,
  file: {
    path: string
    branch: string
    text: string
    sha?: string
    message: string
  }
) {
  const result = await gh.request<{ content: { sha: string } }>(
    'PUT',
    `/contents/${filePath(file.path)}`,
    {
      message: file.message,
      content: encode(file.text),
      branch: file.branch,
      sha: file.sha,
    }
  )
  return result.content.sha
}

async function liveFile(gh: GitHub, input: { path: string; sha: string }) {
  const live = await getFile(gh, input.path, 'main')
  if (!live) throw new HttpError(404, 'This note isn’t live any more')
  if (live.sha !== input.sha) throw await conflict(gh, input.path, 'main')
  return live
}

// A save that started from an older version answers with the file as it is now
async function conflict(gh: GitHub, path: string, branch: Branch) {
  const current = await getFile(gh, path, branch)
  return new HttpError(409, 'This note changed on another device', {
    current: current ? toNote(path, branch, current.sha, current.text) : null,
  })
}

function isStale(error: unknown) {
  return error instanceof GitHubError && error.status === 409
}

function toNote(path: string, branch: Branch, sha: string, text: string): Note {
  const { data, body } = read(text)
  const name = path.replace(/^.*\/|\.md$/g, '')
  return {
    path,
    branch,
    sha,
    data: {
      ...data,
      title: typeof data.title === 'string' ? data.title : name,
      date: typeof data.date === 'string' ? data.date : '',
      status: data.status === 'published' ? 'published' : 'draft',
    },
    body,
  }
}

function addressFor(title: string) {
  const slug = slugify(title)
  if (!slug) {
    throw new HttpError(
      422,
      'Its address comes from the title, so the title needs a letter or number in it'
    )
  }
  return slug
}

// The Process notes action strips a line that starts with “# ”, even in a
// code block, so a note with one would lose it on the way to main
function checkHeadings(body: string) {
  const line = body.split('\n').findIndex((text) => /^#\s/.test(text))
  if (line !== -1) {
    throw new HttpError(
      422,
      `Line ${
        line + 1
      } starts with “# ”, which the Process notes action strips. A heading takes ## instead`
    )
  }
}

// The same schema the build uses, so a note the app writes can’t fail it
function format(data: NoteData, body: string) {
  if (!data.title?.trim()) throw new HttpError(422, 'A note needs a title')
  const result = noteSchema.safeParse({ ...data, content: body })
  if (!result.success) {
    throw new HttpError(
      422,
      `The site wouldn’t build with this note: ${result.error.issues
        .map(
          (issue: { path: PropertyKey[]; message: string }) =>
            `${issue.path.join('.')} ${issue.message}`
        )
        .join(', ')}`
    )
  }
  return write(data, body)
}

function filePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/')
}
