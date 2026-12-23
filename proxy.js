import { NextResponse } from 'next/server'

// Agent discovery resources advertised via RFC 8288 Link headers.
const LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</.well-known/agent-skills/index.json>; rel="https://agentskills.io/rel/index"; type="application/json"',
  '</llms.txt>; rel="https://llmstxt.org/rel/llms"; type="text/plain"',
  '</feed.xml>; rel="alternate"; type="application/rss+xml"; title="RSS feed"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
  '</robots.txt>; rel="https://www.rfc-editor.org/rfc/rfc9309"; type="text/plain"',
].join(', ')

const MARKDOWN_ACCEPT = /(^|,\s*)text\/markdown(\s*;|\s*,|\s*$)/i

const MARKDOWN_ROUTES = [
  { pattern: /^\/$/, target: () => '/api/content/home' },
  { pattern: /^\/blog\/([^/]+)$/, target: (slug) => `/api/content/${slug}` },
  {
    pattern: /^\/notes\/([^/]+)$/,
    target: (slug) => `/api/content/notes/${slug}`,
  },
  {
    pattern: /^\/collections\/([^/]+)$/,
    target: (slug) => `/api/content/collections/${slug}`,
  },
  { pattern: /^\/uses$/, target: () => '/api/content/pages/uses' },
  { pattern: /^\/about$/, target: () => '/api/content/pages/about' },
]

function markdownTargetFor(pathname) {
  const normalized = pathname.replace(/\.md$/, '').replace(/\/$/, '') || '/'
  for (const { pattern, target } of MARKDOWN_ROUTES) {
    const match = normalized.match(pattern)
    if (match) return target(match[1])
  }
  return null
}

function withDiscoveryHeaders(response, { varyAccept = false } = {}) {
  response.headers.append('Link', LINK_HEADER)
  if (varyAccept) {
    response.headers.append('Vary', 'Accept')
  }
  return response
}

function constantTimeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false
  }
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

const DRAFT_COOKIE = 'draft_preview'

const STRIP_PARAMS = [
  'URL',
  'PageSpeed',
  'source',
  'ref',
  'S',
  'D',
  'C',
  'M',
  'channel_id',
  'entry_id',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
]

const GONE_PATHS = [
  '/fonts/InterVariable.woff2',
  '/cdn-cgi/l/email-protection',
  '/blog/:splat',
  '/blog/entry/*',
  '/blog/entry/[slug]',
  '/portfolio',
  '/blog/entry/unique',
  '/blog/some-post',
  '/2',
  '/mo',
  '/**',
]

const GONE_PREFIXES = ['/Users/']

// Only the canonical host may be indexed. Archive subdomains, branch
// deploys and previews stay crawlable so Google can see the noindex.
const INDEXABLE_HOSTS = ['iamsteve.me', 'localhost']

export function proxy(request) {
  const { pathname } = request.nextUrl

  const respond = (response) => {
    if (!INDEXABLE_HOSTS.includes(request.nextUrl.hostname)) {
      response.headers.set('X-Robots-Tag', 'noindex')
    }
    return response
  }

  if (GONE_PATHS.includes(pathname)) {
    return respond(new NextResponse(null, { status: 410 }))
  }

  for (const prefix of GONE_PREFIXES) {
    if (pathname.startsWith(prefix)) {
      return respond(new NextResponse(null, { status: 410 }))
    }
  }

  if (pathname === '/blog/drafts' || pathname.startsWith('/blog/drafts/')) {
    const noIndexHeaders = {
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    }
    if (process.env.NODE_ENV === 'production') {
      const secret = process.env.DRAFT_PREVIEW_TOKEN
      const queryToken = request.nextUrl.searchParams.get('preview')
      if (secret && queryToken && constantTimeEquals(queryToken, secret)) {
        const cleanUrl = request.nextUrl.clone()
        cleanUrl.searchParams.delete('preview')
        const redirect = NextResponse.redirect(cleanUrl, 307)
        redirect.headers.set('Cache-Control', 'no-store')
        redirect.headers.set('X-Robots-Tag', 'noindex, nofollow')
        redirect.cookies.set(DRAFT_COOKIE, secret, {
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          path: '/blog/drafts',
          maxAge: 60 * 60 * 24 * 30,
        })
        return redirect
      }
      const cookieToken = request.cookies.get(DRAFT_COOKIE)?.value
      if (!secret || !cookieToken || !constantTimeEquals(cookieToken, secret)) {
        return new NextResponse(null, { status: 404, headers: noIndexHeaders })
      }
    }
    const response = NextResponse.next()
    response.headers.set('Cache-Control', 'no-store')
    response.headers.set('X-Robots-Tag', 'noindex, nofollow')
    return response
  }

  if (!pathname.startsWith('/api/')) {
    const url = request.nextUrl.clone()
    let stripped = false

    for (const param of STRIP_PARAMS) {
      if (param === 'source' && url.searchParams.get('source') === 'pwa') {
        continue
      }
      if (url.searchParams.has(param)) {
        url.searchParams.delete(param)
        stripped = true
      }
    }

    if (stripped) {
      return respond(NextResponse.redirect(url, 301))
    }
  }

  // Serve markdown when the agent asks for it via Accept header or .md suffix.
  const target = markdownTargetFor(pathname)
  const acceptsMarkdown = MARKDOWN_ACCEPT.test(
    request.headers.get('accept') || ''
  )
  if ((acceptsMarkdown || pathname.endsWith('.md')) && target) {
    const rewriteUrl = request.nextUrl.clone()
    rewriteUrl.pathname = target
    return respond(
      withDiscoveryHeaders(NextResponse.rewrite(rewriteUrl), {
        varyAccept: true,
      })
    )
  }

  return respond(
    withDiscoveryHeaders(NextResponse.next(), { varyAccept: Boolean(target) })
  )
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static (static files)
     * - _next/image (image optimisation)
     * - favicon.ico
     * - public assets (images, fonts, icons)
     */
    '/((?!_next/static|_next/image|favicon.ico|images|icon).*)',
  ],
}
