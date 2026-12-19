import { allCollections } from 'content-collections'
import collections from '@/content/collections'
import { cleanMarkdownForLLMs } from '@/lib/utils/clean-markdown-for-llms'

export async function GET(request, { params }) {
  const { slug } = await params
  const normalized = slug.toLowerCase()
  const config = collections.find((c) => c.slugAsParams === normalized)

  if (!config) {
    return new Response(
      '# Not Found\n\nThe requested collection does not exist.',
      {
        status: 404,
        headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
      }
    )
  }

  const items = allCollections
    .filter((item) =>
      item.collection.some((c) => c.toLowerCase() === normalized)
    )
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  const frontmatter = [
    '---',
    `title: ${JSON.stringify(`${config.title} — Collections`)}`,
    `url: https://iamsteve.me${config.slug}`,
    `count: ${items.length}`,
    '---',
  ].join('\n')

  const list = items
    .map((item) => {
      const note = item.content ? cleanMarkdownForLLMs(item.content).trim() : ''
      return note
        ? `- [${item.title}](${item.url}) — ${note.replace(/\s+/g, ' ')}`
        : `- [${item.title}](${item.url})`
    })
    .join('\n')

  const output = `${frontmatter}\n\n# ${
    config.title
  }\n\nCurated ${config.title.toLowerCase()} resources collected by Steve McKinney.\n\n${list}\n`

  return new Response(output, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  })
}
