import { allPosts } from 'content-collections'
import { SupabaseAdmin } from '@/lib/supabase-admin'

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const noStore = {
  'Cache-Control': 'no-store',
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: noStore })
}

export const dynamic = 'force-dynamic'

export async function POST(request, context) {
  const { slug } = await context.params

  if (!SLUG.test(slug)) {
    return json({ error: 'Invalid slug' }, 400)
  }

  const origin = request.headers.get('origin')
  const fetchSite = request.headers.get('sec-fetch-site')
  if (origin) {
    let originHost = ''
    try {
      originHost = new URL(origin).host
    } catch {
      return json({ error: 'Invalid origin' }, 403)
    }

    const host = request.headers.get('host')
    if (host && originHost !== host) {
      return json({ error: 'Invalid origin' }, 403)
    }
  } else if (
    process.env.VERCEL_ENV === 'production' &&
    fetchSite !== 'same-origin'
  ) {
    return json({ error: 'Invalid origin' }, 403)
  }

  const post = allPosts.find(
    (item) =>
      item.slugAsParams === slug &&
      (item.status === 'open' || item.status === 'unlisted')
  )

  if (!post) {
    return json({ error: 'Not found' }, 404)
  }

  if (
    process.env.NEXT_PUBLIC_ENABLE_VIEW_COUNTING !== 'true' ||
    process.env.VERCEL_ENV !== 'production'
  ) {
    return json({ views: null })
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return json({ error: 'View counting unavailable' }, 500)
  }

  try {
    const { data, error } = await SupabaseAdmin.rpc('increment_page_view', {
      page_slug: slug,
    })

    if (error) {
      console.error('Error incrementing view count:', error)
      return json({ error: 'Failed to record view' }, 500)
    }

    return json({ views: typeof data === 'number' ? data : null })
  } catch (error) {
    console.error('Error incrementing view count:', error)
    return json({ error: 'Failed to record view' }, 500)
  }
}
