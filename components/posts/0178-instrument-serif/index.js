import { cn } from '@/lib/utils'

import styles from './serif.module.css'

// The part between asterisks is the italic one
const defaultTitle = 'Taking designs from *concept to code*'

const themes = {
  default: {
    stage: 'bg-[#faf9f5] text-[#1a1915]',
    accent: 'text-[#c96442]',
    text: 'font-[Inter,ui-sans-serif,system-ui,sans-serif] text-[#6b6a63]',
    button: 'rounded-full bg-[#1a1915] text-[#faf9f5]',
    login: 'rounded-full border border-[#1a1915]/15 text-[#1a1915]',
  },
  own: {
    stage: 'bg-dandelion-200 text-fern-1100',
    accent: '',
    text: 'font-sans text-fern-1100',
    button: 'rounded-sm bg-fern-1100 text-dandelion-0',
    login: 'rounded-sm bg-dandelion-50 text-fern-1100',
  },
}

/**
 * The hero from “Rules I follow when typesetting”, set in Instrument Serif. With
 * no props it’s how the typeface tends to turn up, and each prop changes one
 * thing about it.
 */
export function SerifHero({
  title = defaultTitle,
  leading = 1.2,
  tracking = '0em',
  weight = '0em',
  italic = true,
  alternates = false,
  align = 'center',
  theme = 'default',
}) {
  const { stage, accent, text, button, login } = themes[theme]
  const left = align === 'left'
  const [start, emphasis, end] = title.split('*')

  return (
    <div
      role="img"
      aria-label={`A hero with the title “${title.replaceAll('*', '')}”`}
      className={cn('@container h-full', stage)}
    >
      <div className="flex h-full min-h-[26rem] flex-col p-6 @xl:aspect-16/10 @xl:p-10">
        <div
          className={cn(
            'flex items-center justify-between text-sm leading-none',
            text
          )}
        >
          <span className="flex gap-3 @xs:gap-5">
            <span>Home</span>
            <span>About</span>
            <span>Contact</span>
          </span>
          <span className={cn('px-4 py-2.5', login)}>Login</span>
        </div>
        <div
          className={cn(
            'my-auto flex flex-col gap-5 py-8',
            left ? 'items-start' : 'items-center text-center'
          )}
        >
          <span
            className={cn(
              styles.serif,
              'max-w-[9.5em] text-balance text-[11.5cqi] @xl:text-[min(10cqi,5.5rem)]'
            )}
            style={{
              lineHeight: leading,
              letterSpacing: tracking,
              WebkitTextStrokeWidth: weight,
              fontFeatureSettings: alternates ? "'ss01'" : undefined,
            }}
          >
            {start}
            {italic ? <em className={accent}>{emphasis}</em> : emphasis}
            {end}
          </span>
          <span
            className={cn(
              'max-w-[24em] text-balance text-base leading-normal @xl:text-lg',
              text
            )}
          >
            Helping designers transform their ideas into real, working web
            experiences
          </span>
          <span className={cn('px-5 py-3 text-sm leading-none', text, button)}>
            Read all posts
          </span>
        </div>
      </div>
    </div>
  )
}

const letters = ['a', 'c', 'd', 'e', 'g']

/**
 * The five letters with another drawing, as they come, with `alternates`, or
 * with `compare` for one over the other.
 */
export function SerifLetters({ alternates = false, compare = false }) {
  return (
    <div
      role="img"
      aria-label={
        compare
          ? 'The letters a, c, d, e and g, with their alternates over the top'
          : `The letters a, c, d, e and g${alternates ? ' as alternates' : ''}`
      }
      className="@container h-full bg-cornflour-100 text-cornflour-1000"
    >
      <div
        className={cn(
          styles.serif,
          'flex h-full min-h-[14rem] items-center justify-center gap-[.04em] text-[31cqi] leading-none @xl:aspect-16/10'
        )}
      >
        {letters.map((letter) => (
          <span key={letter} className="grid *:col-start-1 *:row-start-1">
            <span
              className={cn(
                alternates && "[font-feature-settings:'ss01']",
                compare && 'text-cornflour-400'
              )}
            >
              {letter}
            </span>
            {compare && (
              <span className="text-transparent [-webkit-text-stroke:1.5px_var(--color-cornflour-1000)] [font-feature-settings:'ss01']">
                {letter}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  )
}
