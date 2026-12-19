import siteMetadata from '@/content/metadata'
import categories from '@/content/categories'
import collections from '@/content/collections'
import { allPosts, allNotes, allCollections } from 'content-collections'

// Frontmatter date, never the build clock. An updated date wins when the
// post has one; otherwise the published date is used.
function contentDate(updated, published) {
  for (const value of [updated, published]) {
    if (!value) continue
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date
  }
}

function categorySlugs(post) {
  return post.categories.map((category) => {
    if (typeof category === 'object' && category !== null) return 'website'
    return category.replace(' ', '-').toLowerCase()
  })
}

export default async function generateSitemap() {
  let posts = allPosts.filter((post) => post.status === 'open' && !post.noindex)

  let postEntries = posts.map((post) => ({
    url: `${siteMetadata.siteUrl}${post.slug}`,
    lastModified: contentDate(post.lastmod, post.date),
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  let publishedNotes = allNotes.filter((note) => note.status === 'published')

  let notes = publishedNotes.map((note) => ({
    url: `${siteMetadata.siteUrl}${note.slug}`,
    lastModified: contentDate(note.date),
    changeFrequency: 'monthly',
    priority: 0.6,
  }))

  let newestPostDate = posts.reduce((latest, post) => {
    const date = contentDate(post.lastmod, post.date)
    return date && (!latest || date > latest) ? date : latest
  }, undefined)

  let newestNoteDate = publishedNotes.reduce((latest, note) => {
    const date = contentDate(note.date)
    return date && (!latest || date > latest) ? date : latest
  }, undefined)

  let newestCollectionDate = allCollections.reduce((latest, item) => {
    const date = contentDate(item.date)
    return date && (!latest || date > latest) ? date : latest
  }, undefined)

  let routes = [
    {
      route: '',
      priority: 1.0,
      changeFrequency: 'daily',
      lastModified: newestPostDate,
    },
    {
      route: '/blog',
      priority: 0.9,
      changeFrequency: 'daily',
      lastModified: newestPostDate,
    },
    {
      route: '/notes',
      priority: 0.7,
      changeFrequency: 'weekly',
      lastModified: newestNoteDate,
    },
    {
      route: '/collections',
      priority: 0.7,
      changeFrequency: 'weekly',
      lastModified: newestCollectionDate,
    },
    { route: '/about', priority: 0.5, changeFrequency: 'monthly' },
    { route: '/uses', priority: 0.4, changeFrequency: 'monthly' },
    { route: '/contact', priority: 0.4, changeFrequency: 'yearly' },
    { route: '/newsletter', priority: 0.5, changeFrequency: 'monthly' },
  ].map(({ route, priority, changeFrequency, lastModified }) => ({
    url: `${siteMetadata.siteUrl}${route}`,
    ...(lastModified && { lastModified }),
    changeFrequency,
    priority,
  }))

  let collectionEntries = collections.flatMap((collection) => {
    const slug = collection.slugAsParams.toLowerCase()
    let newest
    let count = 0
    for (const item of allCollections) {
      if (!item.collection.some((c) => c.toLowerCase() === slug)) continue
      count += 1
      const date = contentDate(item.date)
      if (date && (!newest || date > newest)) newest = date
    }
    if (count === 0) return []
    return [
      {
        url: `${siteMetadata.siteUrl}${collection.slug}`,
        ...(newest && { lastModified: newest }),
        changeFrequency: 'weekly',
        priority: 0.6,
      },
    ]
  })

  // Category pages list every open post, including ones kept out of the
  // sitemap with noindex, so the page date follows what the page shows.
  let openPosts = allPosts.filter((post) => post.status === 'open')

  let categoryEntries = categories.flatMap((category) => {
    const slug = category.slugAsParams.toLowerCase()
    let newest
    let postsInCategory = 0
    for (const post of openPosts) {
      if (!categorySlugs(post).includes(slug)) continue
      postsInCategory += 1
      const date = contentDate(post.lastmod, post.date)
      if (!date) continue
      if (!newest || date > newest) newest = date
    }

    // An empty category page is a soft 404. exclude only hides it from the
    // navigation, so website and terminal stay while they have posts.
    if (postsInCategory === 0) return []

    return [
      {
        url: `${siteMetadata.siteUrl}/category/${slug}`,
        lastModified: newest,
        changeFrequency: 'weekly',
        priority: 0.6,
      },
    ]
  })

  return [
    ...routes,
    ...collectionEntries,
    ...categoryEntries,
    ...postEntries,
    ...notes,
  ]
}
