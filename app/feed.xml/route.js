import { allPosts, allNotes } from 'content-collections'
import siteMetadata from '@/content/metadata'

export const revalidate = 3600

export async function GET() {
  // Combine posts and notes
  const posts = allPosts.reduce((acc, post) => {
    if (post.status === 'open') acc.push({ ...post, type: 'post' })
    return acc
  }, [])

  const notes = allNotes.reduce((acc, note) => {
    if (note.status === 'published') acc.push({ ...note, type: 'note' })
    return acc
  }, [])

  const items = [...posts, ...notes]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 60)

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(siteMetadata.title)} • RSS feed</title>
    <link>${siteMetadata.siteUrl}</link>
    <description>${escapeXml(siteMetadata.description)}</description>
    <language>${siteMetadata.language}</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${
      siteMetadata.siteUrl
    }/feed.xml" rel="self" type="application/rss+xml"/>
    ${items
      .map(
        (item) => `
    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${siteMetadata.siteUrl}${item.slug}</link>
      <guid isPermaLink="true">${siteMetadata.siteUrl}${item.slug}</guid>
      <pubDate>${new Date(item.date).toUTCString()}</pubDate>
      <description>${escapeXml(item.summary || '')}</description>
      <content:encoded><![CDATA[${escapeCdata(
        item.rssBody || ''
      )}]]></content:encoded>
    </item>
    `
      )
      .join('')}
  </channel>
</rss>`

  return new Response(feed, {
    headers: {
      'Content-Type': 'application/xml',
    },
    status: 200,
  })
}

function escapeCdata(value) {
  return String(value).replace(/\]\]>/g, ']]]]><![CDATA[>')
}

// Helper function to escape XML special characters
function escapeXml(unsafe) {
  return unsafe.replace(/[<>&'"]/g, function (c) {
    switch (c) {
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '&':
        return '&amp;'
      case "'":
        return '&apos;'
      case '"':
        return '&quot;'
    }
  })
}
