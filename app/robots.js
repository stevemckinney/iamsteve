import siteMetadata from '@/content/metadata'

const sharedDisallow = [
  '/blog/drafts',
  '/_next/image',
  '/_next/data',
  '/search?q=',
]

export default function robots() {
  return {
    rules: [
      {
        userAgent: [
          'GPTBot',
          'OAI-SearchBot',
          'ClaudeBot',
          'PerplexityBot',
          'Google-Extended',
          'Applebot-Extended',
          'CCBot',
        ],
        allow: ['/'],
        disallow: sharedDisallow,
      },
      {
        userAgent: '*',
        allow: ['/'],
        disallow: sharedDisallow,
      },
    ],
    sitemap: `${siteMetadata.siteUrl}/sitemap.xml`,
  }
}
