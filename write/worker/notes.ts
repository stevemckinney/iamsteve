import { noteSchema } from '../../lib/content-schemas.mjs'
import { findHeading } from '../../lib/note-heading.mjs'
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
import { read, tidy, write } from './frontmatter'
import { decode, encode, GitHubError, type GitHub } from './github'
import { HttpError } from './http'
import { carryImages, clearImages } from './images'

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
  // The site shows a note only once it says it’s published, so a file on main
  // still marked a draft, such as a stray copy, isn’t live here either and
  // can’t be unpublished
  return {
    drafts: notes(repository.drafts, 'drafts'),
    live: notes(repository.live, 'main').filter(
      (note) => note.data.status === 'published'
    ),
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
  const saved = (path: string, sha: string): Note => ({
    path,
    branch: 'drafts',
    sha,
    data,
    body: read(text).body,
  })
  // Over the file it replaces, if there is one, and without a commit when
  // that says the same already
  const put = async (path: string, file?: { sha: string; text?: string }) =>
    saved(
      path,
      file?.text === text
        ? file.sha
        : await putFile(gh, {
            path,
            branch: 'drafts',
            text,
            sha: file?.sha,
            message:
              message ??
              `${file ? 'Update draft' : 'Start note'}: ${data.title}`,
          })
    )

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

  const slug = slugify(data.title) || 'untitled'
  for (let n = 0; n < 20; n++) {
    const path = `${folders.drafts}/${n ? `${slug}-${n + 1}` : slug}.md`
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
  const slug = addressFor(input.data.title)
  const path = `${folders.main}/${slug}.md`
  checkHeadings(input.body)

  const draft = input.path ? await getFile(gh, input.path, 'drafts') : null
  if (draft && draft.sha !== input.sha && !isOurs(draft.text, input)) {
    throw conflictWith(input.path!, 'drafts', draft)
  }
  // Live already, with this note in it, means a publish went through but its
  // answer didn’t arrive. What’s left is to clear the draft
  const live = await getFile(gh, path, 'main')
  if (live && !isOurs(live.text, input)) throw clash(slug)

  let merge: Omit<Merge, 'url'> & { sha: string; text: string }
  let images: Awaited<ReturnType<typeof carryImages>> = []
  if (live) {
    merge = { commit: await mainHead(gh), sha: live.sha, text: live.text }
  } else {
    const text = format(
      { ...input.data, status: 'published', date: new Date().toISOString() },
      input.body
    )
    images = await carryImages(gh, input.body)
    const change = await mergeChange(gh, {
      branch: `write/publish-${slug}`,
      title: input.message?.trim() || `Add note: ${input.data.title}`,
      body: `Publishes ${site}/notes/${slug}.`,
      files: [{ path, text }, ...images.map(onMain)],
    })
    merge = { ...change, sha: change.shas[path], text }
  }

  let warning: string | undefined
  if (draft && input.path) {
    try {
      await gh.request('DELETE', `/contents/${filePath(input.path)}`, {
        message: `Remove published note: ${input.data.title}`,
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
    url: `${site}/notes/${slug}`,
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
  const slug = input.path.replace(/^.*\/|\.md$/g, '')
  const url = `${site}/notes/${slug}`
  const live = await getFile(gh, input.path, 'main')
  if (!live) {
    // Off the site and back in the drafts already, from an unpublish whose
    // answer didn’t arrive
    const path = `${folders.drafts}/${slug}.md`
    const draft = await getFile(gh, path, 'drafts')
    if (!draft) throw new HttpError(404, 'This note isn’t live any more')
    return {
      commit: await mainHead(gh),
      url,
      note: toNote(path, 'drafts', draft.sha, draft.text),
    }
  }
  if (live.sha !== input.sha) throw conflictWith(input.path, 'main', live)

  // A second try finds the draft the first one made, rather than another
  const note = toNote(input.path, 'main', live.sha, live.text)
  const draft = await saveDraft(
    gh,
    { data: { ...note.data, status: 'draft' }, body: note.body },
    `Return note to drafts: ${note.data.title}`
  )
  const merge = await mergeChange(gh, {
    branch: `write/unpublish-${slug}`,
    title: `Unpublish note: ${note.data.title}`,
    body: `Takes ${url} off the site. It’s back on the drafts branch as \`${draft.path}\`.`,
    files: [{ path: input.path, sha: live.sha }],
  })
  return { commit: merge.commit, pr: merge.pr, url, note: draft }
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
  const slug = addressFor(input.data.title)
  const path = `${folders.main}/${slug}.md`
  checkHeadings(input.body)

  const live = await getFile(gh, input.path, 'main')
  const target = path === input.path ? live : await getFile(gh, path, 'main')
  // Live as it is already: an update that went through, though its answer
  // didn’t arrive, or one with nothing in it to change
  if (target && isOurs(target.text, input) && (path === input.path || !live)) {
    return {
      commit: await mainHead(gh),
      url: `${site}/notes/${slug}`,
      note: toNote(path, 'main', target.sha, target.text),
    }
  }
  if (!live) throw new HttpError(404, 'This note isn’t live any more')
  if (live.sha !== input.sha) throw conflictWith(input.path, 'main', live)
  if (target && path !== input.path) throw clash(slug)

  const before = read(live.text).data
  const data: NoteData = {
    ...input.data,
    status: 'published',
    date: typeof before.date === 'string' ? before.date : input.data.date,
  }
  const text = format(data, input.body)
  const files: FileChange[] = [
    { path, text, sha: path === input.path ? live.sha : undefined },
  ]
  if (path !== input.path) files.push({ path: input.path, sha: live.sha })
  const images = await carryImages(gh, input.body)
  files.push(...images.map(onMain))

  const merge = await mergeChange(gh, {
    branch: `write/update-${slug}`,
    title: input.message?.trim() || `Update note: ${data.title}`,
    body: `Updates ${site}/notes/${slug}.`,
    files,
  })
  await clearImages(gh, images)
  return {
    commit: merge.commit,
    pr: merge.pr,
    url: `${site}/notes/${slug}`,
    note: toNote(path, 'main', merge.shas[path], text),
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
  return new HttpError(409, 'This note changed on another device', {
    current: current ? toNote(path, branch, current.sha, current.text) : null,
  })
}

function clash(slug: string) {
  return new HttpError(
    409,
    `A live note already has the address /notes/${slug}. A different title gives this one its own`
  )
}

function isStale(error: unknown) {
  return error instanceof GitHubError && error.status === 409
}

// A file this device wrote: the note as it’s being sent now, or a save whose
// answer was lost on the way back
function isOurs(text: string, input: NoteInput) {
  const { data, body } = read(text)
  return [
    { title: input.data.title, body: input.body },
    ...(input.sent ?? []),
  ].some((sent) => sent.title === data.title && tidy(sent.body) === body)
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

// A new file on main, without the sha it has on the drafts branch
function onMain({ path, base64 }: { path: string; base64: string }) {
  return { path, base64 }
}

function filePath(path: string) {
  return path.split('/').map(encodeURIComponent).join('/')
}
