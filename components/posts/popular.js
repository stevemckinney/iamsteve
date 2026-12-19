'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Select,
  SelectValue,
  Button,
  Popover,
  ListBox,
  ListBoxItem,
} from 'react-aria-components'

import Badge, { BadgeIcon } from '@/components/badge'
import Category from '@/components/category'
import Icon from '@/components/icon'

const categoryConfig = {
  Design: {
    accent: 'text-rio hover:text-rio-hover',
    link: '/category/design',
    linkText: 'Explore design',
    icon: 'pen',
    theme: 'rio',
  },
  Code: {
    accent: 'text-dandelion hover:text-dandelion-hover',
    link: '/category/code',
    linkText: 'Explore code',
    icon: 'code',
    theme: 'dandelion',
  },
  All: {
    accent: 'text-cornflour hover:text-cornflour-hover',
    link: '/blog',
    linkText: 'View the archive',
    icon: 'folder',
    theme: 'cornflour',
  },
}

const categories = ['Design', 'Code', 'All']

function PopularCard({ post }) {
  const {
    slug,
    date,
    formattedDate,
    title,
    summary,
    _meta,
    categories: postCategories,
    lastmod,
    formattedLastmod,
  } = post

  return (
    <article className="@container/card group/card isolate flex flex-col self-start rounded-lg shadow-placed hover:shadow-picked active:shadow-reduced dark:active:shadow-[inset_0_0_0_1px_var(--color-surface-02)] bg-surface active:bg-surface-pressed active:scale-[.99375] bg-clip-padding transition duration-200 ease-in overflow-hidden relative h-full max-sm:w-[calc(100vw-48px)] max-sm:snap-center md:col-span-1">
      <div className="flex flex-col flex-auto relative py-8 @lg/card:pb-10.5 @lg/card:pt-12">
        <div className="flex flex-row gap-6 relative z-2 overflow-x-auto pb-4 @lg/card:pb-5 px-8 @lg/card:px-12 pt-px -mt-px">
          {postCategories &&
            postCategories.map((cat) => {
              if (
                (postCategories.length > 1 && cat.toLowerCase() === 'design') ||
                (postCategories.length > 1 && cat.toLowerCase() === 'code')
              )
                return null
              return (
                <Category key={cat} size={24}>
                  {cat}
                </Category>
              )
            })}
          <Badge
            size={24}
            theme="cornflour"
            iconStart="calendar"
            className="sr-only @lg/card:not-sr-only"
          >
            <time dateTime={date} className="date">
              {formattedDate}
            </time>
          </Badge>
        </div>
        <div className="flex flex-col gap-2.5 px-8 pt-[.8125rem] @lg/card:pt-2 @lg/card:gap-3 @lg/card:px-12">
          <h3
            className="p-0 m-0 leading-none text-balance lowercase font-display font-variation-bold hyphens-auto text-3xl @lg/card:text-5xl"
            id={`popular-title-${_meta?.filePath}`}
          >
            <Link
              href={slug}
              className="text-heading group-hover/card:text-[light-dark(var(--color-fern-800),var(--color-white))] transition duration-200 ease-out before:content-[''] before:absolute before:inset-0 before:cursor-pointer before:rounded-md @lg/card:before:rounded-lg before:z-1"
            >
              {title}
            </Link>
          </h3>
          {summary && (
            <div className="flex-auto md:text-lg text-ui-body line-clamp-4 @lg/card:line-clamp-3">
              {summary.split(/\n+/).map((paragraph, i) => (
                <p key={i} className={i === 0 ? 'font-body' : undefined}>
                  {paragraph}
                </p>
              ))}
            </div>
          )}
          <div className="sr-only" aria-hidden="true">
            <Link
              href="/about"
              className="author vcard url fn"
              rel="author"
              tabIndex={-1}
            >
              Steve McKinney
            </Link>{' '}
            {lastmod && (
              <time dateTime={lastmod} className="updated">
                {formattedLastmod}
              </time>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

export default function PopularPosts({ posts }) {
  const [category, setCategory] = useState('Design')

  const filteredPosts =
    category === 'All'
      ? posts.slice(0, 6)
      : posts.filter((p) => p.categories.includes(category)).slice(0, 6)

  const config = categoryConfig[category]

  return (
    <>
      <header className="col-start-content-start col-end-content-end flex justify-between items-baseline md:items-center sm:px-4 md:px-8 sm:-mx-4 md:-mx-8 sm:bg-canvas sm:bg-[url(/images/texture.png)] sm:bg-size-[172px_auto] sm:bg-blend-multiply sm:-mt-4.5 md:-mt-5.5">
        <div className="inline-flex items-baseline gap-2 font-display text-heading text-2xl md:text-5xl font-variation-bold lowercase">
          <h2 className="m-0 font-inherit text-inherit" id="popular-posts">
            Popular in
          </h2>
          <Select
            selectedKey={category}
            onSelectionChange={setCategory}
            aria-label="Category"
          >
            <Button
              className={`${config.accent} relative inline-flex items-center gap-1 cursor-pointer lowercase before:absolute before:-inset-2 before:rounded-sm before:transition-colors before:duration-200 before:ease-out hover:before:bg-[color-mix(in_oklch,currentcolor,transparent_94%)]`}
            >
              <SelectValue>{() => category}</SelectValue>
              <Icon
                icon="angle-down"
                size={24}
                variant="none"
                aria-hidden="true"
              />
            </Button>

            <Popover className="min-w-56 bg-surface backdrop-blur-md p-1 rounded shadow-picked opacity-100 transition-opacity duration-200 ease-out motion-reduce:transition-none data-[entering]:opacity-0 data-[exiting]:opacity-0">
              <ListBox className="outline-none flex flex-col gap-px">
                {categories.map((cat) => (
                  <ListBoxItem
                    key={cat}
                    id={cat}
                    className="relative flex items-center gap-3 pl-2 pr-4 py-2 select-none rounded-[12px] font-ui text-xl cursor-pointer outline-none data-[focused]:bg-surface-02 data-[focused]:z-10 focus-visible:-outline-offset-2 data-[selected]:bg-surface-02 dark:data-[selected]:shadow-[0_0_0_1px_var(--color-fern-1200),inset_0_1px_var(--color-fern-1000)]"
                  >
                    <BadgeIcon
                      icon={categoryConfig[cat].icon}
                      size={24}
                      theme={categoryConfig[cat].theme}
                    />
                    {cat}
                  </ListBoxItem>
                ))}
              </ListBox>
            </Popover>
          </Select>
        </div>

        <Link
          href={config.link}
          className="flex gap-1 text-base md:text-xl font-ui lowercase transition duration-200 hover:text-link-hover"
        >
          {config.linkText}
        </Link>
      </header>
      <div className="grid col-margin sm:col-content gap-4 md:gap-8 max-sm:grid-flow-col max-sm:auto-cols-auto max-sm:overflow-auto max-sm:snap-x max-sm:snap-always max-sm:overscroll-x-contain md:grid-cols-2 xl:grid-cols-3 max-sm:px-8 max-sm:py-8 max-sm:-my-8">
        {filteredPosts.map((post) => (
          <PopularCard post={post} key={post._meta?.filePath} />
        ))}
      </div>
    </>
  )
}
