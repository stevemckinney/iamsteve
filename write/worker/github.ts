// A small client for the parts of GitHub’s API the app uses. Paths are the
// repository’s own, such as /contents/notes/a.md or /pulls
export interface GitHub {
  request<T = any>(method: string, path: string, body?: unknown): Promise<T>
  graphql<T = any>(query: string): Promise<T>
  // A file’s bytes as they are, for an image
  raw(path: string): Promise<Response>
}

export class GitHubError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function createClient(
  token: string,
  repo: string,
  fetcher: typeof fetch = (input, init) => fetch(input, init)
): GitHub {
  const [owner, name] = repo.split('/')
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'iamsteve-write',
    'X-GitHub-Api-Version': '2022-11-28',
  }

  async function send(url: string, method: string, body?: unknown) {
    const response = await fetcher(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data: any =
      response.status === 204 ? null : await response.json().catch(() => null)
    if (!response.ok) {
      throw new GitHubError(
        response.status,
        data?.message ?? response.statusText
      )
    }
    return data
  }

  return {
    request(method, path, body) {
      return send(
        `https://api.github.com/repos/${owner}/${name}${path}`,
        method,
        body
      )
    },
    async raw(path) {
      const response = await fetcher(
        `https://api.github.com/repos/${owner}/${name}${path}`,
        { headers: { ...headers, Accept: 'application/vnd.github.raw' } }
      )
      if (!response.ok) {
        throw new GitHubError(response.status, response.statusText)
      }
      return response
    },
    async graphql(query) {
      const data = await send('https://api.github.com/graphql', 'POST', {
        query,
        variables: { owner, name },
      })
      // A private repository the token hasn’t been given looks as if it isn’t
      // there
      if (data?.errors?.[0]?.type === 'NOT_FOUND') {
        throw new GitHubError(403, `it can’t open ${repo}`)
      }
      if (data?.errors?.length) {
        throw new GitHubError(502, data.errors[0].message)
      }
      return data.data
    },
  }
}

// GitHub sends and takes file contents as base64 of their UTF-8 bytes
export function encode(text: string) {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

export function decode(base64: string) {
  const binary = atob(base64.replace(/\s/g, ''))
  return new TextDecoder().decode(
    Uint8Array.from(binary, (character) => character.charCodeAt(0))
  )
}
