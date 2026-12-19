import { cn } from '@/lib/utils'

export function PostLayoutFrame({
  styles = {},
  children,
  asideContent,
  afterContent,
  headerContent,
  proseContent,
}) {
  return (
    <>
      <article
        className={`${
          styles.article || ''
        } isolate grid col-container grid-cols-subgrid relative`}
      >
        <hr className="absolute z-11 top-0 left-0 right-0 col-container md:col-content lg:hidden w-full h-[2px] bg-dash-image border-none" />

        <aside
          aria-label="Table of contents and newsletter subscription form"
          className={cn(
            'toc',
            'max-md:col-container max-lg:col-content',
            'lg:row-start-1',
            'lg:col-start-page-start xl:col-start-2 lg:col-span-2 xl:col-end-5',
            'lg:h-screen lg:overflow-y-scroll',
            'sticky z-10 top-0 bottom-0 lg:right-0',
            'lg:-mt-12 lg:pt-12 2xl:-mt-10 lg:pb-18',
            'lg:px-6 lg:-mx-6',
            'flex flex-col lg:gap-12',
            'max-h-[100dvh]'
          )}
        >
          {asideContent}
        </aside>

        <hr className="relative col-container md:col-content lg:hidden w-full h-[2px] bg-dash-image border-none" />

        <div
          className={cn(
            styles.prose,
            styles.content,
            'prose grid grid-cols-subgrid',
            'lg:row-start-1',
            'pb-18',
            'gap-x-8 gap-y-0',
            'col-content lg:col-prose',
            'lg:col-start-3 lg:col-end-12 xl:col-start-5 xl:col-end-16'
          )}
          id="article"
        >
          <header
            className={cn(
              styles.header,
              'flex flex-col max-lg:pt-12 gap-y-4',
              'col-content lg:col-prose',
              'lg:col-start-6 lg:col-end-14'
            )}
          >
            {headerContent}
          </header>
          {proseContent}
        </div>
        {afterContent && afterContent}
      </article>

      {children}
    </>
  )
}
