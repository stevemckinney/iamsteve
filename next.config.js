const { withContentCollections } = require('@content-collections/next')
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})

// Content Security Policy
const ContentSecurityPolicy = `
  default-src 'self';
  base-uri 'self';
  form-action 'self';
  object-src 'none';
  frame-ancestors 'none';
  script-src 'self' 'unsafe-eval' 'unsafe-inline' https://api.iamsteve.me https://static.codepen.io https://use.typekit.net https://platform.twitter.com https://vercel.live https://challenges.cloudflare.com;
  style-src 'self' 'unsafe-inline' https://use.typekit.net https://p.typekit.net https://platform.twitter.com;
  img-src * blob: data:;
  media-src 'self';
  connect-src *;
  font-src 'self' https://use.typekit.net https://p.typekit.net;
  frame-src https://codepen.io https://stevemckinney.github.io https://platform.twitter.com https://syndication.twitter.com https://x.com https://challenges.cloudflare.com;
  worker-src 'self' blob:;
`

const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: ContentSecurityPolicy.replace(/\s{2,}/g, ' ').trim(),
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  compress: true,
  reactStrictMode: false,
  pageExtensions: ['js', 'jsx'],
  staticPageGenerationTimeout: 90,
  images: {
    unoptimized: true,
  },
  async headers() {
    const isProduction = process.env.NODE_ENV === 'production'

    // Base headers for all environments
    const baseHeaders = [
      {
        source: '/:path*',
        headers: [...securityHeaders],
      },
      {
        source: '/.well-known/agent-skills/:path*.md',
        headers: [
          {
            key: 'Content-Type',
            value: 'text/markdown; charset=utf-8',
          },
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
      {
        source: '/.well-known/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
    ]

    // Caching headers only for production. Specific rules come after the
    // default page rule so they are not overwritten.
    const cachingHeaders = isProduction
      ? [
          {
            source:
              '/((?!api|_next/static|images|static|blog/drafts|search).*)',
            headers: [
              {
                key: 'Cache-Control',
                value:
                  'public, max-age=0, s-maxage=3600, stale-while-revalidate=60',
              },
            ],
          },
          {
            source: '/images/:all*(svg|jpg|jpeg|png|webp|avif|gif|ico)',
            headers: [
              {
                key: 'Cache-Control',
                value: 'public, max-age=31536000, immutable',
              },
            ],
          },
          {
            source: '/static/:path*',
            headers: [
              {
                key: 'Cache-Control',
                value: 'public, max-age=31536000, immutable',
              },
            ],
          },
          {
            source: '/icons.svg',
            headers: [
              {
                key: 'Cache-Control',
                value:
                  'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
              },
            ],
          },
          {
            source: '/feed.xml',
            headers: [
              {
                key: 'Content-Type',
                value: 'application/xml',
              },
              {
                key: 'Cache-Control',
                value:
                  'public, max-age=3600, s-maxage=3600, stale-while-revalidate=600',
              },
            ],
          },
          {
            source: '/api/views/:slug',
            headers: [
              {
                key: 'Cache-Control',
                value: 'no-store',
              },
            ],
          },
          {
            source: '/blog/drafts/:path*',
            headers: [
              {
                key: 'Cache-Control',
                value: 'no-store',
              },
            ],
          },
        ]
      : []

    return [...cachingHeaders, ...baseHeaders]
  },
  async redirects() {
    return [
      {
        source: '/blog/how-to-use-kerning-tracking',
        destination: '/blog/kerning-vs-tracking',
        permanent: true,
      },
      {
        source: '/blog/entry/horizontal‑scrolling‑responsive‑menu',
        destination: '/blog/horizontal-scrolling-responsive-menu',
        permanent: true,
      },
      {
        source: '/blog/entry/:slug(horizontal-scrolling-responsive-menu.*)',
        destination: '/blog/horizontal-scrolling-responsive-menu',
        permanent: true,
      },
      {
        source: '/blog/about_version_six',
        destination: '/blog/about-version-six',
        permanent: true,
      },
      {
        source: '/blog/compass_mixins_you_should_know_about',
        destination: '/blog/compass-mixins-you-should-know-about',
        permanent: true,
      },
      {
        source: '/downloads',
        destination: '/',
        permanent: true,
      },
      {
        source: '/blog/entry/buttons',
        destination: '/blog/buttons',
        permanent: true,
      },
      {
        source: '/blog/my_svg_workflow_from_awkward_to_simple',
        destination: '/blog/my-svg-workflow-from-awkward-to-simple',
        permanent: true,
      },
      {
        source: '/blog/typekit-gems',
        destination: '/blog/typekit-gems-number-one',
        permanent: true,
      },
      {
        source: '/blog/stop-headroom.js-hiding-when-your-navigation-is-open',
        destination: '/blog/stop-headroom-hiding-when-your-navigation-is-open',
        permanent: true,
      },
      {
        source: '/blog/inline_block',
        destination: '/blog/inline-block',
        permanent: true,
      },
      {
        source: '/blog/entry/inline_block',
        destination: '/blog/inline-block',
        permanent: true,
      },
      {
        source: '/blog/using_scale_color_in_sass',
        destination: '/blog/using-scale-color-in-sass',
        permanent: true,
      },
      {
        source: '/blog/entry/using_scale_color_in_sass',
        destination: '/blog/using-scale-color-in-sass',
        permanent: true,
      },
      {
        source: '/blog/create_a_sass_button_element_mixin',
        destination: '/blog/create-a-sass-button-element-mixin',
        permanent: true,
      },
      {
        source: '/blog/entry/create_a_sass_button_element_mixin',
        destination: '/blog/create-a-sass-button-element-mixin',
        permanent: true,
      },
      // These two must stay above the /blog/entry/:slug catch-all, because
      // the first matching redirect wins
      {
        source: '/blog/entry/sass_hints_tips',
        destination: '/blog/sass-hints-and-tips',
        permanent: true,
      },
      {
        source: '/blog/entry/photoshop-grids-using-',
        destination: '/blog/photoshop-grids-using-guide-layouts',
        permanent: true,
      },
      {
        source: '/blog/entry/:slug',
        destination: '/blog/:slug',
        permanent: true,
      },
      {
        source: '/rss',
        destination: '/feed.xml',
        permanent: true,
      },
      {
        source: '/public/feed',
        destination: '/feed.xml',
        permanent: true,
      },
      {
        source: '/feed',
        destination: '/feed.xml',
        permanent: true,
      },
      {
        source: '/feeds',
        destination: '/feed.xml',
        permanent: true,
      },
      {
        source: '/blog/feed',
        destination: '/feed.xml',
        permanent: true,
      },
      {
        source: '/static/favicon.ico',
        destination: '/favicon.ico',
        permanent: true,
      },
      {
        source: '/apple-touch-icon-precomposed.png',
        destination: '/apple-icon.png',
        permanent: true,
      },
      {
        source: '/android.png',
        destination: '/icon-192.png',
        permanent: true,
      },
      // Legacy URL redirects
      {
        source: '/design',
        destination: '/category/design',
        permanent: true,
      },
      {
        source: '/blog/\\{site_url\\}',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/category/css/page/:num',
        destination: '/category/code',
        permanent: true,
      },
      {
        source: '/subscribe',
        destination: '/newsletter',
        permanent: true,
      },
      {
        source: '/blog/about-version-6',
        destination: '/blog/about-version-six',
        permanent: true,
      },
      {
        source: '/blog/category/:slug',
        destination: '/category/:slug',
        permanent: true,
      },
      {
        source: '/category/everything',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/$',
        destination: '/',
        permanent: true,
      },
      {
        source: '/index',
        destination: '/',
        permanent: true,
      },
      {
        source: '/visual-design-tips-you-can-apply-immediately',
        destination: '/blog/visual-design-tips-you-can-apply-immediately',
        permanent: true,
      },
      // Junk redirects
      {
        source: '/:path(index.php)',
        destination: '/',
        permanent: true,
      },
      {
        source:
          '/:path(simple.php|wp.php|moon.php|wp-signup.php|ads.txt|admin.php|wp-login.php|wp-info.php|mailer.php|inputs.php|404.php|403.php|xmlrpc.php|xml.php)',
        destination: 'https://google.com',
        permanent: true,
      },
      {
        source:
          '/:path(wp-content|wp-admin|wp-includes|vendor|wp-json|inc)/:slug*',
        destination: 'https://google.com',
        permanent: true,
      },
      {
        source: '/.env',
        destination: 'https://google.com',
        permanent: true,
      },
      {
        source: '/login.php',
        destination: 'https://google.com',
        permanent: true,
      },
    ]
  },
}

// Wrap the config with both withContentCollections and withBundleAnalyzer
module.exports = withContentCollections(withBundleAnalyzer(nextConfig))
