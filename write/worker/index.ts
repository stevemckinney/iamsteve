import { verifyAccess, type AccessEnv } from './access'
import { sites } from '../shared/kinds'
import { createClient } from './github'
import { handle } from './handle'
import { failure, HttpError } from './http'
import { createProofreader } from './proofread'

interface Env extends AccessEnv {
  ASSETS: Fetcher
  // A fine-grained token for the sites’ repositories alone: contents and pull requests to
  // read and write, deployments to read. Set with wrangler secret put
  GITHUB_TOKEN?: string
  // For proofreading with Claude before publishing. Set with wrangler secret
  // put, or in .dev.vars to try it against the dev server
  ANTHROPIC_API_KEY?: string
  // Local development only, where the app talks to a stand-in for GitHub
  MOCK?: string
}

const worker: ExportedHandler<Env> = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)

    if (import.meta.env.DEV && env.MOCK) {
      const { fakeGitHub, fakeSite } = await import('./fake')
      const { fakeProofreader } = await import('./proofread')
      return handle(
        request,
        fakeGitHub,
        env.ANTHROPIC_API_KEY
          ? createProofreader(env.ANTHROPIC_API_KEY)
          : fakeProofreader,
        fakeSite
      )
    }

    try {
      await verifyAccess(request, env)
      const token = env.GITHUB_TOKEN
      if (!token) {
        throw new HttpError(503, 'The GITHUB_TOKEN secret isn’t set')
      }
      // Publishing takes a few steps. If the phone drops the connection part
      // way, the Worker carries on to the end rather than stopping between
      const work = handle(
        request,
        (site) => createClient(token, sites[site].repo),
        env.ANTHROPIC_API_KEY ? createProofreader(env.ANTHROPIC_API_KEY) : null
      )
      ctx.waitUntil(work)
      return await work
    } catch (error) {
      return failure(error)
    }
  },
}

export default worker
