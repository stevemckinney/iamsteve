import './global.css'
import Script from 'next/script'
import { Suspense } from 'react'
import { preload } from 'react-dom'
import siteMetadata from '@/content/metadata'
import { getCategories } from '@/lib/utils/content'

import Header from '@/components/header'
import Icon from '@/components/icon'
import Link from '@/components/link'
import FooterProfile from '@/components/footer-profile'

export const metadata = {
  metadataBase: new URL('https://iamsteve.me'),
  title: {
    default: 'iamsteve • design & code blog',
    template: '%s • iamsteve',
  },
  description:
    'A blog by Steve McKinney about the design and build of websites. Bridging the gap between your design tool and code, with a focus on typography, CSS and visual craft.',
  alternates: {
    // Relative, so a page without its own canonical points at itself
    canonical: './',
    types: {
      'application/rss+xml': `${siteMetadata.siteUrl}/feed.xml`,
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  // No title here, so each page’s own title is used for og:title
  openGraph: {
    description:
      'A blog by Steve McKinney about the design and build of websites. Bridging the gap between your design tool and code, with a focus on typography, CSS and visual craft.',
    url: './',
    siteName: 'iamsteve',
    locale: 'en_GB',
    type: 'website',
    images: [
      {
        url: '/images/twitter-card.png',
        width: 1200,
        height: 630,
        alt: 'iamsteve — design and code blog',
      },
    ],
    // Plays in iMessage and Telegram, everywhere else shows the image
    videos: [
      {
        url: `${siteMetadata.siteUrl}/video/og-v1.mp4`,
        secureUrl: `${siteMetadata.siteUrl}/video/og-v1.mp4`,
        type: 'video/mp4',
        width: 1200,
        height: 630,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@irsteve',
    creator: '@irsteve',
  },
}

const jsonLD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${siteMetadata.siteUrl}/#organization`,
      name: 'iamsteve',
      url: `${siteMetadata.siteUrl}`,
      logo: {
        '@type': 'ImageObject',
        url: `${siteMetadata.siteUrl}/images/logo.svg`,
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${siteMetadata.siteUrl}/#website`,
      url: `${siteMetadata.siteUrl}`,
      name: 'iamsteve',
      description:
        'A blog by Steve McKinney about the design and build of websites. Bridging the gap between your design tool and code, with a focus on typography, CSS and visual craft.',
      publisher: {
        '@id': `${siteMetadata.siteUrl}/#organization`,
      },
    },
    {
      '@type': 'Person',
      '@id': `${siteMetadata.siteUrl}/#person`,
      name: 'Steve McKinney',
      url: 'https://iamsteve.me',
      sameAs: [
        'https://twitter.com/irsteve',
        'https://instagram.com/stevemckinney',
        'https://www.linkedin.com/in/smcknny/',
      ],
      homeLocation: {
        '@type': 'City',
        name: 'Manchester',
      },
      jobTitle: 'User interface designer',
      knowsAbout: [
        'Web Design',
        'Visual Design',
        'UI Design',
        'Typography',
        'CSS',
      ],
      worksFor: {
        '@id': `${siteMetadata.siteUrl}/#organization`,
      },
    },
  ],
}

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'rgb(241 232 228)' },
    { media: '(prefers-color-scheme: dark)', color: 'rgb(22 33 27)' },
  ],
  width: 'device-width',
  initialScale: 1,
  userScalable: 1,
  shrinkToFit: 'no',
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
}

const typekit = 'https://use.typekit.net/bvl2qse.css'

// The blog menu lists the categories under design and code, leaving out any
// with no posts yet. Only the server has the posts, so the list is made here.
const categories = getCategories()
  .filter((category) => category.parent)
  .map(({ title, slug, icon, parent }) => ({ title, slug, icon, parent }))

export default function RootLayout({ children }) {
  preload(typekit, { as: 'style' })

  return (
    <html lang="en-GB" className="overflow-x-hidden lg:overflow-x-clip">
      <head>
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="iamsteve" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-title" content="iamsteve" />
        <meta name="mobile-web-app-capable" content="yes" />
        <link
          rel="preconnect"
          href="https://use.typekit.net"
          crossOrigin="anonymous"
        />
        <link
          rel="preconnect"
          href="https://p.typekit.net"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://use.typekit.net" />
        {/* A script-inserted stylesheet does not block the first paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '${typekit}' }))`,
          }}
        />
        <noscript>
          <link rel="stylesheet" href={typekit} />
        </noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLD).replace(/</g, '\\u003c'),
          }}
        />
      </head>
      {/**
       * No gap-y-18 to create space between the footer because it throws off
       * the border alignment within the header
       * bg-[light-dark(url(/images/texture.png),url(/images/texture-dark.png))]
       */}
      <body
        className={`antialiased min-w-screen min-h-screen bg-[url(/images/texture.png)] dark:bg-[url(/images/texture-dark.png)] bg-size-[172px_auto] bg-blend-multiply dark:bg-blend-color-dodge bg-canvas text-body overflow-x-hidden lg:overflow-x-clip`}
      >
        <div className="grid layout relative gap-x-4 xl:gap-x-6 2xl:gap-x-8 max-w-[1728px] mx-auto items-baseline">
          <Header categories={categories} />
          {children}
          <Suspense
            fallback={
              <div className="col-start-container-start col-end-container-end h-[600px]" />
            }
          >
            <FooterProfile />
          </Suspense>
          <footer className="col-content flex flex-col max-md:items-center md:flex-row gap-8 pt-18 pb-18 md:py-18">
            <p className="flex flex-1 max-md:flex-col max-md:items-center gap-1 text-balance text-center">
              <Icon icon="bee" variant="header" /> Designed in Manchester using
              Figma & Next.js
            </p>
            <ul className="flex gap-8">
              <li>
                <Link
                  href="#top"
                  className="text-emphasis hover:text-link-hover transition duration-200 ease-linear"
                >
                  Top
                </Link>
              </li>
              <li>
                <Link
                  href="/feed.xml"
                  className="text-emphasis hover:text-link-hover transition duration-200 ease-linear"
                >
                  RSS
                </Link>
              </li>
              <li>
                <p className="text-ui-body">
                  {`©`}{' '}
                  <Link
                    href="/"
                    className="text-ui-body hover:text-link-hover transition duration-200 ease-linear"
                  >
                    {siteMetadata.title}
                  </Link>{' '}
                  {`${new Date().getFullYear()}`}
                </p>
              </li>
            </ul>
          </footer>
          <div className="col-container relative -top-4 pb-24 flex flex-row items-center gap-8">
            <span className="flex-1 bg-dash-image h-[2px]" aria-hidden="true" />
            <Icon
              icon="logo"
              className="text-emphasis"
              variant="header"
              size={32}
            />
            <span className="flex-1 bg-dash-image h-[2px]" aria-hidden="true" />
          </div>
        </div>
        {process.env.NODE_ENV === 'production' && (
          <Script src="https://api.iamsteve.me/latest.js" />
        )}
      </body>
    </html>
  )
}
