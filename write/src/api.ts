import type {
  DeployState,
  Merge,
  Note,
  NoteInput,
  NoteList,
} from '../shared/types'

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

export const api = {
  list: () => call<NoteList>('GET', '/notes'),
  save: (input: NoteInput) => call<Note>('PUT', '/drafts', input),
  remove: (note: { path: string; sha: string; title?: string }) =>
    call<{ deleted: true }>('DELETE', '/drafts', note),
  publish: (input: NoteInput) => call<Published>('POST', '/publish', input),
  unpublish: (note: { path: string; sha: string }) =>
    call<Published>('POST', '/unpublish', note),
  update: (input: NoteInput) => call<Published>('PUT', '/live', input),
  deploy: (sha: string) =>
    call<{ state: DeployState; url?: string }>('GET', `/deploys/${sha}`),
}
