import { allPages } from 'content-collections'
import { cleanMarkdownForLLMs } from '@/lib/utils/clean-markdown-for-llms'

const EXCLUDED_PAGES = new Set(['confirm', 'success'])

export async function GET(request, { params }) {
  const { slug } = await params
  const page = !EXCLUDED_PAGES.has(slug)
    ? allPages.find((p) => p.slugAsParams === slug)
    : null

  if (!page) {
    return new Response('# Not Found\n\nThe requested page does not exist.', {
      status: 404,
      headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
    })
  }

  const cleanedMarkdown = cleanMarkdownForLLMs(page.content)
  const slotMarkdown = page.slot ? cleanMarkdownForLLMs(page.slot).trim() : ''

  const frontmatter = [
    '---',
    `title: ${JSON.stringify(page.title)}`,
    page.description
      ? `description: ${JSON.stringify(page.description)}`
      : null,
    `author: Steve McKinney`,
    `url: https://iamsteve.me/${page.slugAsParams}`,
    '---',
  ]
    .filter(Boolean)
    .join('\n')

  const body = slotMarkdown
    ? `${slotMarkdown}\n\n${cleanedMarkdown}`
    : cleanedMarkdown

  return new Response(`${frontmatter}\n\n${body}`, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  })
}
