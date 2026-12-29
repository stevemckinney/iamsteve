import type {
  Answer,
  DeployState,
  Link,
  Merge,
  Note,
  NoteInput,
  NoteList,
  Post,
  Proofread,
  Question,
  Suggestion,
} from '../shared/types'
import type { Kind } from '../shared/kinds'
import type { Tweet } from '../shared/tweet'

export class ApiError extends Error {
  status: number
  // The note as it is now, when a save started from an older version
  current?: Note | null

  constructor(status: number, message: string, current?: Note | null) {
    super(message)
    this.status = status
    this.current = current
  }
}

async function call<T>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers:
        body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      // A lapsed Access session redirects to its sign-in page, which a fetch
      // can’t follow, so the app says so instead
      redirect: 'manual',
      // A request that hangs on a weak signal gives up, so the ones queued
      // behind it can go
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new ApiError(
      0,
      'Can’t reach the app’s server, so this is on your device for now'
    )
  }
  if (response.type === 'opaqueredirect' || response.status === 401) {
    throw new ApiError(401, 'Your sign-in has run out')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.error ?? response.statusText,
      data.current
    )
  }
  return data as T
}

export type Published = Merge & { note: Note; warning?: string }

// GitHub takes changes to a branch one at a time, so the app sends them one
// after another: the note on screen, and others syncing when a signal returns
let writes: Promise<unknown> = Promise.resolve()

function queue<T>(send: () => Promise<T>) {
  const result = writes.then(send, send)
  writes = result.catch(() => undefined)
  return result
}

export const api = {
  list: () => call<NoteList>('GET', '/notes'),
  posts: () => call<Post[]>('GET', '/posts'),
  post: (path: string) =>
    call<Note>(
      'GET',
      `/posts/${encodeURIComponent(path.replace(/^.*\//, ''))}`
    ),
  links: () => call<Link[]>('GET', '/links'),
  save: (input: NoteInput) => queue(() => call<Note>('PUT', '/drafts', input)),
  remove: (note: { path: string; sha: string; title?: string }) =>
    queue(() => call<{ deleted: true }>('DELETE', '/drafts', note)),
  publish: (input: NoteInput) =>
    queue(() => call<Published>('POST', '/publish', input)),
  unpublish: (note: { path: string; sha: string }) =>
    queue(() => call<Published>('POST', '/unpublish', note)),
  update: (input: NoteInput) =>
    queue(() => call<Published>('PUT', '/live', input)),
  image: (input: { kind: Kind; name: string; type: string; data: string }) =>
    queue(() => call<{ src: string }>('POST', '/images', input)),
  proofread: (input: Proofread) =>
    call<{ suggestions: Suggestion[] }>('POST', '/proofread', input),
  ask: (input: Question) => call<Answer>('POST', '/proofread/ask', input),
  tweet: (url: string) =>
    call<Tweet>('GET', `/tweet?url=${encodeURIComponent(url)}`),
  deploy: (sha: string) =>
    call<{ state: DeployState; url?: string }>('GET', `/deploys/${sha}`),
}
