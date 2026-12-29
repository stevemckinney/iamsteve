import { z } from 'zod'
import type { GitHub } from './github'
import { failure, HttpError, json } from './http'
import {
  deleteDraft,
  findDeploy,
  listNotes,
  listPosts,
  publishDraft,
  readPost,
  saveDraft,
  unpublishNote,
  updateNote,
} from './notes'
import { findImage, types, uploadImage, type ImageType } from './images'
import { listLinks } from './links'
import type { Proofreader } from './proofread'
import { findTweet } from './tweet'

// Only these files, so nothing the app sends can reach the rest of the repo
const draftPath = z.string().regex(/^(notes|posts)\/[^/\\]+\.md$/)
const livePath = z.string().regex(/^content\/(notes|blog)\/[^/\\]+\.md$/)
const kind = z.enum(['note', 'post'])
const sha = z.string().regex(/^[0-9a-f]{40}$/)
// Up to 10MB of image, which base64 makes a third bigger
const image = z.object({
  kind: kind.optional().default('note'),
  name: z.string().regex(/^[a-z0-9-]{1,80}$/),
  type: z.enum(Object.keys(types) as [ImageType, ...ImageType[]]),
  data: z
    .string()
    .max(14_000_000)
    .regex(/^[A-Za-z0-9+/]+=*$/),
})
const imageFile =
  /^\/api\/images\/(blog\/)?([\w@.-]+\.(png|jpe?g|gif|webp|avif|svg))$/
const postFile = /^\/api\/posts\/([^/]+\.md)$/

const details = z.object({
  summary: z.string().nullable().optional(),
  metadesc: z.string().optional(),
  categories: z.array(z.string()).optional(),
  large: z.string().optional(),
  medium: z.string().optional(),
})

const data = z.looseObject({
  ...details.shape,
  title: z.string(),
  date: z.string().optional().default(''),
  status: z
    .enum(['draft', 'published', 'open', 'unlisted', 'closed'])
    .optional()
    .default('draft'),
  fileroot: z.string().optional(),
})
const draftInput = z.object({
  kind: kind.optional(),
  path: draftPath.optional(),
  sha: sha.optional(),
  data,
  body: z.string(),
  sent: z
    .array(
      z.object({
        title: z.string(),
        body: z.string(),
        details: details.optional(),
      })
    )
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

// What Claude proofreads: the note or post as it stands
const note = z.object({
  title: z.string().max(300),
  summary: z.string().max(1000).nullable().optional(),
  body: z.string().max(100_000),
})

export async function handle(
  request: Request,
  gh: GitHub,
  proofreader: Proofreader | null = null
) {
  const url = new URL(request.url)
  try {
    if (request.method !== 'GET') checkRequest(request, url)
    switch (`${request.method} ${url.pathname}`) {
      case 'GET /api/notes':
        return json(await listNotes(gh))
      case 'GET /api/posts':
        return json(await listPosts(gh))
      case 'GET /api/links':
        return json(await listLinks(gh))
      case 'GET /api/tweet':
        return json(await findTweet(url.searchParams.get('url') ?? ''))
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
      case 'POST /api/images':
        return json(await uploadImage(gh, await read(request, image)))
      case 'POST /api/proofread':
      case 'POST /api/proofread/ask': {
        if (!proofreader) {
          throw new HttpError(503, 'The ANTHROPIC_API_KEY secret isn’t set')
        }
        if (url.pathname === '/api/proofread') {
          const input = await read(request, note)
          return json({ suggestions: await proofreader.read(input) })
        }
        const input = await read(
          request,
          note.extend({
            suggestion: z.object({
              field: z.enum(['title', 'summary', 'body']),
              kind: z.enum(['spelling', 'grammar', 'punctuation', 'style']),
              original: z.string().max(5000),
              replacement: z.string().max(5000),
              reason: z.string().max(300),
            }),
            thread: z
              .array(
                z.object({
                  question: z.string().max(1000),
                  answer: z.string().max(4000),
                })
              )
              .max(10),
            question: z.string().trim().min(1).max(1000),
          })
        )
        return json(await proofreader.ask(input))
      }
    }
    const file = url.pathname.match(imageFile)
    if (request.method === 'GET' && file) {
      const [, blog, name, extension] = file
      const found = await findImage(gh, blog ? 'post' : 'note', name)
      const type = Object.entries(types).find(
        ([, ext]) => ext === extension.replace('jpeg', 'jpg')
      )!
      return new Response(found.body, {
        headers: {
          'Content-Type': type[0],
          // One the app named is for what’s in it, so it never changes. One
          // named by hand can
          'Cache-Control': /-[0-9a-f]{8}\.\w+$/.test(name)
            ? 'private, max-age=31536000, immutable'
            : 'private, max-age=60',
          // An SVG opened by itself can’t run anything as the app
          'Content-Security-Policy':
            "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        },
      })
    }
    const post = url.pathname.match(postFile)
    if (request.method === 'GET' && post) {
      const name = decodeURIComponent(post[1])
      if (/[/\\]/.test(name)) throw new HttpError(400, 'Not a post')
      return json(await readPost(gh, `content/blog/${name}`))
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
