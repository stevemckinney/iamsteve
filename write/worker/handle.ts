import { z } from 'zod'
import type { GitHub } from './github'
import { failure, HttpError, json } from './http'
import {
  deleteDraft,
  findDeploy,
  listNotes,
  publishDraft,
  saveDraft,
  unpublishNote,
  updateNote,
} from './notes'
import type { Proofreader } from './proofread'

// Only these files, so nothing the app sends can reach the rest of the repo
const draftPath = z.string().regex(/^notes\/[^/\\]+\.md$/)
const livePath = z.string().regex(/^content\/notes\/[^/\\]+\.md$/)
const sha = z.string().regex(/^[0-9a-f]{40}$/)

const data = z.looseObject({
  title: z.string(),
  date: z.string().optional().default(''),
  status: z.enum(['draft', 'published']).optional().default('draft'),
  summary: z.string().nullable().optional(),
})
const draftInput = z.object({
  path: draftPath.optional(),
  sha: sha.optional(),
  data,
  body: z.string(),
  sent: z
    .array(z.object({ title: z.string(), body: z.string() }))
    .max(5)
    .optional(),
  message: z.string().max(200).optional(),
})
const liveInput = z.object({
  path: livePath,
  sha,
  data,
  body: z.string(),
  message: z.string().max(200).optional(),
})

export async function handle(
  request: Request,
  gh: GitHub,
  proofread: Proofreader | null = null
) {
  const url = new URL(request.url)
  try {
    if (request.method !== 'GET') checkRequest(request, url)
    switch (`${request.method} ${url.pathname}`) {
      case 'GET /api/notes':
        return json(await listNotes(gh))
      case 'PUT /api/drafts':
        return json(await saveDraft(gh, await read(request, draftInput)))
      case 'DELETE /api/drafts':
        await deleteDraft(
          gh,
          await read(
            request,
            z.object({ path: draftPath, sha, title: z.string().optional() })
          )
        )
        return json({ deleted: true })
      case 'POST /api/publish':
        return json(await publishDraft(gh, await read(request, draftInput)))
      case 'POST /api/unpublish':
        return json(
          await unpublishNote(
            gh,
            await read(request, z.object({ path: livePath, sha }))
          )
        )
      case 'PUT /api/live':
        return json(await updateNote(gh, await read(request, liveInput)))
      case 'POST /api/proofread': {
        if (!proofread) {
          throw new HttpError(503, 'The ANTHROPIC_API_KEY secret isn’t set')
        }
        const input = await read(
          request,
          z.object({
            title: z.string().max(300),
            summary: z.string().max(1000).nullable().optional(),
            body: z.string().max(100_000),
          })
        )
        return json({ suggestions: await proofread(input) })
      }
    }
    const deploy = url.pathname.match(/^\/api\/deploys\/([0-9a-f]{40})$/)
    if (request.method === 'GET' && deploy) {
      return json(await findDeploy(gh, deploy[1]))
    }
    return json({ error: 'Not found' }, 404)
  } catch (error) {
    return failure(error)
  }
}

// A change has to come from the app’s own page as JSON. A form on another
// site can’t send that, so it can’t act with the signed-in session
function checkRequest(request: Request, url: URL) {
  const origin = request.headers.get('Origin')
  if (origin && origin !== url.origin) {
    throw new HttpError(403, 'Changes only come from the app itself')
  }
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    throw new HttpError(415, 'Changes are sent as JSON')
  }
}

async function read<T>(request: Request, schema: z.ZodType<T>) {
  const result = schema.safeParse(await request.json().catch(() => null))
  if (!result.success) {
    throw new HttpError(
      400,
      `The app sent something odd: ${result.error.message}`
    )
  }
  return result.data
}
