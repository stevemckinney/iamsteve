import { GitHubError } from './github'

// An answer the app can show as it is, with the status that goes with it
export class HttpError extends Error {
  status: number
  extra: Record<string, unknown>

  constructor(status: number, message: string, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export function failure(error: unknown) {
  if (error instanceof HttpError) {
    return json({ error: error.message, ...error.extra }, error.status)
  }
  if (error instanceof GitHubError) {
    const refused = error.status === 401 || error.status === 403
    return json(
      {
        error: refused
          ? `GitHub refused the token: ${error.message}`
          : `GitHub answered ${error.status}: ${error.message}`,
      },
      refused ? 502 : error.status === 404 ? 404 : 502
    )
  }
  console.error(error)
  return json({ error: 'Something went wrong in the Worker' }, 500)
}
