// Homepage
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { format, parseISO } from 'date-fns'
import { allPosts } from 'content-collections'

import mergeDataBySlug from '@/lib/utils/merge-data-by-slug'

import Hero from '@/components/hero'
import Frame from '@/components/frame'
import LatestPosts from '@/components/posts/latest'
import PopularPosts from '@/components/posts/popular'

export const dynamic = 'force-static'
export const revalidate = 86400

const formatPostDate = (dateString) => {
  if (!dateString) return ''
  try {
    return format(parseISO(dateString), 'do LLL yyyy')
  } catch {
    return ''
  }
}

const getData = cache(async () => {
  let dbPosts = null

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    process.env.NEXT_PUBLIC_DB_VIEWS_TABLE
  ) {
    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        { auth: { persistSession: false } }
      )

      const { data, error } = await supabase
        .from(process.env.NEXT_PUBLIC_DB_VIEWS_TABLE)
        .select()

      if (!error) {
        dbPosts = data
      }
    } catch {
      dbPosts = null
    }
  }

  const postsByDate = [...allPosts]
    .filter((post) => post.status === 'open')
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  const postsWithViews =
    dbPosts?.map(({ slug, view_count }) => ({
      slug,
      view_count,
    })) || []

  const mergedData = mergeDataBySlug(postsWithViews, allPosts)
    .filter((post) => post.status === 'open')
    .sort((a, b) => (b.view_count || 0) - (a.view_count || 0))

  return {
    postsByDate: postsByDate.slice(0, 4),
    popularPosts: mergedData.slice(0, 18).map(popularCard),
  }
})

function popularCard(post) {
  return {
    slug: post.slug,
    title: post.title,
    date: post.date,
    formattedDate: formatPostDate(post.date),
    lastmod: post.lastmod,
    formattedLastmod: formatPostDate(post.lastmod),
    summary: post.summary,
    categories: post.categories,
    _meta: {
      filePath: post._meta.filePath,
    },
  }
}

export default async function Home() {
  const { postsByDate, popularPosts } = await getData()

  return (
    <>
      <Hero />
      <main
        className="grid grid-cols-subgrid col-margin gap-y-10 md:gap-y-18 md:pb-18"
        id="content"
      >
        <Frame id="latest-section">
          <LatestPosts
            posts={postsByDate}
            title="What’s new"
            linkText="View the archive"
            linkHref="/blog"
          />
        </Frame>

        <Frame id="popular">
          <PopularPosts posts={popularPosts} />
        </Frame>
      </main>
    </>
  )
}
