'use client'
import React from 'react'
import { usePathname } from 'next/navigation'

import { navigation, library, tabbar } from '@/content/navigation'
import { cn } from '@/lib/utils'

import Link from './link'
import Icon from '@/components/icon'
import { Navigation } from '@/components/navigation'
import Search from '@/components/search'
import CopyFeedUrl from '@/components/button/copy-feed-url'
import {
  MenuTrigger,
  Button,
  Popover,
  Menu,
  MenuItem,
  MenuSection,
  Header as MenuHeader,
  Separator,
} from 'react-aria-components'

import styles from './header.module.css'

function isActiveLink(pathname, href) {
  if (!href) return false
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

function AccessibilityLinks({ isArticlePage }) {
  return (
    <ul
      role="list"
      id="accessibility-links"
      className={cn(
        'sr-only focus-within:not-sr-only',
        'focus-within:fixed focus-within:top-2 focus-within:left-2 focus-within:z-[1000]',
        'focus-within:bg-fern-1200 focus-within:text-fern-100',
        'focus-within:p-8 focus-within:flex focus-within:flex-col focus-within:gap-2 rounded-md'
      )}
    >
      {isArticlePage && (
        <li>
          <a
            href="#article"
            className="text-lg underline underline-offset-3 [text-decoration-thickness:.25px]"
          >
            Skip to article
          </a>
        </li>
      )}
      <li>
        <a
          href="#content"
          className="text-lg underline underline-offset-3 [text-decoration-thickness:.25px]"
        >
          Skip to main content
        </a>
      </li>
      <li>
        <a
          href="#nav"
          className="text-lg underline underline-offset-3 [text-decoration-thickness:.25px]"
        >
          Skip to nav
        </a>
      </li>
    </ul>
  )
}

function Desktop({ pathname, categories }) {
  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        'flex justify-between',
        'max-md:hidden',
        'bg-[url(/images/texture.png)] dark:bg-[url(/images/texture-dark.png)] bg-size-[172px_auto] bg-blend-multiply dark:bg-blend-color-dodge bg-canvas',
        'py-4 sm:px-4 lg:py-6.5 lg:-mx-4 xl:px-8 xl:-mx-8 2xl:py-7'
      )}
      id="nav"
      suppressHydrationWarning
    >
      <ul className="flex justify-between md:gap-6 lg:gap-8 2xl:py-0.5 items-center">
        {navigation.map((link) => {
          const isBlog = link.title === 'Blog'

          if (isBlog) {
            return (
              <li key={link.href} className="relative -mr-1 group/library">
                <MenuTrigger>
                  <Button
                    className={cn(
                      'flex items-center gap-1 text-base font-ui lowercase leading-none relative',
                      'lg:gap-2 lg:text-xl/none lg:py-1 xl:py-0.5',
                      styles.link,
                      styles.start
                    )}
                  >
                    <Icon
                      icon={link.icon}
                      size={link.size}
                      className="text-current max-lg:size-4"
                      variant="header"
                      aria-hidden="true"
                    />
                    {link.title}
                    <Icon
                      icon="angle-down"
                      size={16}
                      className="text-current"
                      variant="header"
                      aria-hidden="true"
                    />
                  </Button>
                  <Popover
                    placement="bottom"
                    offset={-12}
                    className={cn(
                      'flex flex-col items-center mt-4',
                      styles.library
                    )}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="22"
                      height="10"
                      fill="none"
                      viewBox="0 0 22 10"
                      aria-hidden="true"
                      className="relative z-10"
                    >
                      <path
                        fill="light-dark(#fff, var(--color-fern-1200))"
                        d="M10.375 2.5a1 1 0 0 1 1.25 0L21 10H1l9.375-7.5Z"
                      />
                      <path
                        fill="light-dark(rgb(117 99 98), var(--color-fern-800))"
                        opacity=".24"
                        d="M21.35 9h-1.6l-8.125-6.5a1 1 0 0 0-1.25 0L2.25 9H.65l9.1-7.28a2 2 0 0 1 2.5 0L21.35 9Z"
                      />
                    </svg>
                    <Menu className="w-[412px] rounded shadow-picked bg-neutral-01-100/80 backdrop-blur-sm dark:bg-fern-1200 outline-none focus-visible:outline-2 focus-visible:outline-fern-900 dark:focus-visible:outline-fern-400 focus-visible:outline-offset-2">
                      {/* Two columns, for the categories under each section */}
                      <MenuSection className="rounded-t grid grid-cols-2 p-4 pb-6 bg-surface shadow-reduced dark:shadow-[0_1px_var(--color-fern-1000)]">
                        {library.map((item, index) => (
                          <React.Fragment key={index}>
                            <MenuItem
                              key={item.href}
                              href={item.href}
                              className="col-span-2 relative flex flex-col gap-1 p-4 data-[focused]:bg-neutral-01-50 dark:data-[focused]:bg-fern-1100 transition duration-200 ease-out rounded-sm outline-none cursor-pointer focus-visible:z-10"
                            >
                              <span className="flex items-center gap-2">
                                <Icon
                                  icon={item.icon}
                                  size={16}
                                  className="text-emphasis"
                                  variant="header"
                                  aria-hidden="true"
                                />
                                <span className="text-base font-medium">
                                  {item.title}
                                </span>
                              </span>
                              <span className="text-base">
                                {item.description}
                              </span>
                            </MenuItem>
                            {categories
                              .filter(
                                (category) =>
                                  `/category/${category.parent}` === item.href
                              )
                              .map((category) => (
                                <MenuItem
                                  key={category.slug}
                                  id={category.slug}
                                  href={category.slug}
                                  textValue={category.title}
                                  className="flex items-center gap-2 px-4 py-2 rounded-sm font-ui lowercase text-base leading-none text-heading data-[focused]:bg-neutral-01-50 dark:data-[focused]:bg-fern-1100 transition duration-200 ease-out outline-none cursor-pointer"
                                >
                                  <Icon
                                    icon={category.icon}
                                    size={16}
                                    variant="header"
                                    aria-hidden="true"
                                  />
                                  {category.title}
                                </MenuItem>
                              ))}
                            {index < library.length - 1 && (
                              <Separator className="col-span-2 mt-2 border-b border-neutral-01-50 dark:border-fern-1100" />
                            )}
                          </React.Fragment>
                        ))}
                      </MenuSection>
                      <MenuSection>
                        <MenuHeader className="px-8 py-4 flex flex-row items-center justify-between gap-4">
                          <span className="m-0 p-0 font-ui">
                            Subscribe with RSS
                          </span>
                          <CopyFeedUrl />
                        </MenuHeader>
                      </MenuSection>
                    </Menu>
                  </Popover>
                </MenuTrigger>
              </li>
            )
          }

          const isActive = isActiveLink(pathname, link.href)
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-1 text-base font-ui lowercase leading-none relative',
                  'lg:gap-2 lg:text-xl/none lg:py-1 xl:py-0.5',
                  styles.link,
                  styles.start
                )}
                suppressHydrationWarning
              >
                <Icon
                  icon={link.icon}
                  size={link.size}
                  className="text-current max-lg:size-4"
                  variant="header"
                  aria-hidden="true"
                />
                {link.title}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function Tabbar({ pathname }) {
  const tab = cn(
    'flex items-center gap-1 text-base font-ui lowercase leading-none relative',
    'max-lg:justify-center max-lg:py-4',
    styles.link,
    styles.start
  )
  const surface = cn(
    'max-lg:rounded-full max-lg:shadow-placed',
    'max-lg:bg-white/80 dark:max-lg:bg-fern-1200/90',
    'max-lg:backdrop-blur-sm max-lg:backdrop-brightness-100 max-lg:backdrop-contrast-100 max-lg:backdrop-saturate-150'
  )

  return (
    <nav
      aria-label="Mobile navigation"
      className={cn(
        // Layout
        'flex justify-between md:hidden',
        // Mobile positioning
        'max-lg:fixed max-lg:inset-x-2 max-lg:mx-auto max-lg:w-fit max-lg:max-w-[calc(100%-1rem)] max-lg:z-100 isolate',
        // Mobile spacing
        'max-lg:gap-2',
        // Mobile transition
        'max-lg:transition-all max-lg:duration-200 max-lg:ease-out',
        styles.tabbar
      )}
      id="tabbar"
      suppressHydrationWarning
    >
      <ul
        className={cn(
          'flex justify-between min-w-0 max-lg:gap-1 max-lg:px-2',
          surface
        )}
      >
        {tabbar.map((link) => {
          const isActive = isActiveLink(pathname, link.href)
          return (
            // 48px wide, or a little less where a 320px screen needs it
            <li key={link.href} className="max-lg:w-12 min-w-0">
              <Link
                href={link.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(tab, {
                  'max-lg:text-emphasis': isActive,
                  'max-lg:text-fern-700 dark:max-lg:text-fern-400': !isActive,
                })}
                suppressHydrationWarning
              >
                <Icon
                  icon={link.icon}
                  size={link.size}
                  className="text-current"
                  variant="header"
                  aria-hidden="true"
                />
                <span className="sr-only">{link.title}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <Search
        variant="tabbar"
        className={cn(
          tab,
          surface,
          'max-lg:shrink-0 max-lg:px-4',
          'max-lg:text-fern-700 dark:max-lg:text-fern-400'
        )}
      />
    </nav>
  )
}

export default function Header({ categories }) {
  const pathname = usePathname()
  const isArticlePage =
    pathname.startsWith('/blog/') &&
    pathname !== '/blog' &&
    !pathname.startsWith('/blog/page/') &&
    pathname !== '/blog/drafts'

  return (
    <>
      <AccessibilityLinks isArticlePage={isArticlePage} />
      <header
        className="grid grid-cols-subgrid col-start-margin-start col-end-margin-end relative z-10 pt-[env(safe-area-inset-top)]"
        id="top"
      >
        <div
          className={cn(
            'col-container md:col-content lg:col-page flex items-center align-center justify-between gap-8 text-emphasis',
            // Equal sides keep the nav on the page’s centre line
            'md:grid md:grid-cols-[1fr_auto_1fr]'
          )}
        >
          {/* span so that focus indicator isn't weird with the spacing applied here */}
          <span className="flex justify-self-start py-4 sm:px-4 sm:-mx-4 lg:py-6.5 xl:px-8 xl:-mx-8 2xl:py-5.5 rounded-full relative">
            <span
              className="absolute col-container lg:col-content h-[4px] top-1/2
            -translate-y-1/2 right-0 left-0 bg-[url(/images/texture.png)] dark:bg-[url(/images/texture-dark.png)] bg-size-[172px_auto] bg-blend-multiply dark:bg-blend-color-dodge bg-canvas z-[-1]"
              aria-hidden="true"
            />
            <Link href="/" className="flex" aria-label="iamsteve.me homepage">
              <Icon
                icon="logo"
                size={32}
                className="max-lg:hidden"
                variant="header"
                aria-hidden="true"
              />
              <Icon
                icon="logo"
                size={24}
                className="lg:hidden"
                variant="header"
                aria-hidden="true"
              />
            </Link>
          </span>
          <Desktop pathname={pathname} categories={categories} />
          {/* span so the frame line stops short of search, as it does for the logo and nav */}
          <span className="justify-self-end max-md:hidden sm:px-4 sm:-mx-4 xl:px-8 xl:-mx-8 bg-[url(/images/texture.png)] dark:bg-[url(/images/texture-dark.png)] bg-size-[172px_auto] bg-blend-multiply dark:bg-blend-color-dodge bg-canvas">
            <Search
              variant="desktop"
              className={cn(
                'flex items-center gap-2 text-base font-ui lowercase leading-none relative',
                'lg:text-xl/none lg:py-1 xl:py-0.5'
              )}
            />
          </span>
          <Tabbar pathname={pathname} />
          <Navigation />
        </div>
      </header>
    </>
  )
}
