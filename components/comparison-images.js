'use client'
import React, { useId, useState } from 'react'

import Image from '@/components/image'
import { cn } from '@/lib/utils'

const ComparisonImages = ({
  children,
  description = 'Compare states',
  options = [
    { label: 'Before', value: 0 },
    { label: 'After', value: 1 },
  ],
  contextLabel,
}) => {
  const id = useId()
  const defaultIndex = Math.max(
    options.findIndex((opt) => opt.default),
    0
  )
  const [activeIndex, setActiveIndex] = useState(defaultIndex)

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const nextIndex = (activeIndex + 1) % options.length
      setActiveIndex(nextIndex)
    }
  }

  const validOptions = options.slice(0, 5)
  const images = React.Children.toArray(children)

  return (
    <div
      className="flex flex-col gap-1 bg-neutral-01-100/80 dark:bg-surface shadow-placed dark:shadow-[inset_0_0_0_1px_var(--color-surface-02)] p-1 -mx-1 sm:-mx-9 rounded-[28px]"
      role="region"
      aria-label={description}
    >
      <div className="flex w-full gap-3 p-1 items-center ml-4 relative">
        {contextLabel && (
          <span className="text-sm text-heading/60 pt-2 pb-1.5 order-last">
            {contextLabel}
          </span>
        )}
        <div
          className="flex gap-px items-center justify-end bg-[url(/images/texture.png)] bg-size-[172px_auto] bg-blend-multiply bg-canvas shadow-[inset_0_0_0_1px_rgb(162_143_140/.24),_inset_0_1px_1px_-0.5px_rgb(162_143_140/.2),_inset_0_1px_3px_-1.5px_rgb(162_143_140/.2),_inset_0_2px_4px_-2px_rgb(162_143_140/.2),_inset_0_3px_6px_-3px_rgb(162_143_140/.2),_0_1px_rgb(252_249_248/1),_0_1px_1px_rgb(252_249_248/1)] dark:shadow-[inset_0_0_0_1px_var(--color-surface-raised)] rounded-[10px] p-1"
          role="tablist"
          aria-label="View options"
        >
          {validOptions.map((option, index) => (
            <React.Fragment key={index}>
              <button
                id={`${id}-tab-${index}`}
                role="tab"
                aria-selected={activeIndex === index}
                aria-controls={`${id}-view-${index}`}
                className={`
                  transition-all duration-200 rounded-[7px] shadow-[0_0_0_0_rgb(0_0_0/0)] hover:text-heading active:shadow-[0_0_0_0_rgb(0_0_0/0)] active:bg-[light-dark(var(--color-neutral-01-200),var(--color-fern-1300))] active:scale-[.99375] bg-clip-padding transition duration-200 ease-in
                  text-sm pt-2 pb-1.5 px-4 text-ui-body
                  ${
                    activeIndex === index
                      ? 'bg-surface shadow-placed dark:shadow-[inset_0_0_0_1px_var(--color-surface-raised)]'
                      : ''
                  }
                `}
                onClick={() => setActiveIndex(index)}
              >
                {option.label}
              </button>
              {index < validOptions.length - 1 && (
                <div
                  className={`
                    h-4 w-px bg-neutral-01-500/20
                    transition-opacity duration-200
                    ${
                      activeIndex === index || activeIndex === index + 1
                        ? 'opacity-0'
                        : 'opacity-100'
                    }
                  `}
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div
        className="rounded-lg overflow-hidden grid grid-cols-1 grid-rows-1 before:content-[''] before:rounded-lg before:mix-blend-soft-light before:shadow-[inset_0_0_0_1px_black]  before:z-10 before:col-start-1 before:row-start-1 after:content-[''] after:rounded-lg after:mix-blend-soft-light after:shadow-[inset_0_0_0_1px_black] after:z-10 after:col-start-1 after:row-start-1 after:opacity-50"
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {images.map((image, index) => {
          const imageProps = image?.props || {}
          const active = activeIndex === index
          const fade = cn(
            'transition-opacity duration-300 ease-out motion-reduce:transition-none',
            active ? 'opacity-100' : 'opacity-0 delay-300 duration-0'
          )
          return (
            <div
              key={index}
              id={`${id}-view-${index}`}
              role="tabpanel"
              aria-labelledby={`${id}-tab-${index}`}
              aria-hidden={!active}
              className={cn('col-start-1 row-start-1', active && 'z-1')}
            >
              {/* The outgoing image holds until the incoming one is opaque, so nothing shows through mid-fade */}
              {imageProps.src ? (
                <Image
                  {...imageProps}
                  alt={
                    imageProps.alt ||
                    `${description} - ${validOptions[index]?.label || ''} state`
                  }
                  className={cn(
                    'w-full object-contain',
                    fade,
                    imageProps.className
                  )}
                />
              ) : (
                <div className={cn('h-full', fade)}>{image}</div>
              )}
            </div>
          )
        })}
      </div>

      <span className="sr-only">
        Use the segmented control above to switch between views. Currently
        showing {validOptions[activeIndex]?.label} state.
      </span>
    </div>
  )
}

export default ComparisonImages
