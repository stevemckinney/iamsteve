import { verifyAccess, type AccessEnv } from './access'
import { createClient } from './github'
import { handle } from './handle'
import { failure, HttpError } from './http'

interface Env extends AccessEnv {
  ASSETS: Fetcher
  REPO: string
  // A fine-grained token for the repo alone: contents and pull requests to
  // read and write, deployments to read. Set with wrangler secret put
  GITHUB_TOKEN?: string
  // Local development only, where the app talks to a stand-in for GitHub
  MOCK?: string
}

const worker: ExportedHandler<Env> = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)

    if (import.meta.env.DEV && env.MOCK) {
      const { fakeGitHub } = await import('./fake')
      return handle(request, await fakeGitHub())
    }

    try {
      await verifyAccess(request, env)
      if (!env.GITHUB_TOKEN) {
        throw new HttpError(503, 'The GITHUB_TOKEN secret isn’t set')
      }
      // Publishing takes a few steps. If the phone drops the connection part
      // way, the Worker carries on to the end rather than stopping between
      const work = handle(request, createClient(env.GITHUB_TOKEN, env.REPO))
      ctx.waitUntil(work)
      return await work
    } catch (error) {
      return failure(error)
    }
  },
}

export default worker
