import Link from 'next/link'
import Icon from '@/components/icon'
import {
  Sharpener,
  Star,
  Sticky,
  Safari,
  Figma,
  Terminal,
  Pencil,
  Pen,
  Type,
  Cursor,
  Colour,
  Component,
  Brush,
  PencilMono,
  RulerMono,
} from '@/components/illustration'

const HERO_SYMBOLS = {
  sharpener: Sharpener,
  star: Star,
  sticky: Sticky,
  safari: Safari,
  figma: Figma,
  terminal: Terminal,
  pencil: Pencil,
  pen: Pen,
}

const MOBILE_ROW_ONE = [
  'sharpener',
  'star',
  'sticky',
  'safari',
  'figma',
  'terminal',
  'pencil',
  'pen',
  'sharpener',
  'star',
  'sticky',
  'safari',
]

function HeroIllustration({ name, className = '' }) {
  return (
    <svg
      width={96}
      height={96}
      fill="none"
      viewBox="0 0 96 96"
      className={className}
      aria-hidden="true"
    >
      <use href={`#hero-illo-${name}`} />
    </svg>
  )
}

export default function Hero() {
  return (
    <section
      className={`mb-10 md:mb-18 max-lg:grid max-lg:grid-cols-subgrid col-start-container-start col-end-container-end place-items-center flex flex-col items-center relative frame frame-24 2xl:frame-40 md:frame-outset-top-sm lg:frame-outset-top-md 2xl:frame-outset-top py-12 md:pt-10 lg:pb-22 gap-y-4 max-lg:px-4`}
      aria-labelledby="hero-title"
    >
      <svg
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none absolute size-0 overflow-hidden"
      >
        <defs>
          {Object.entries(HERO_SYMBOLS).map(([name, SymbolComponent]) => (
            <SymbolComponent key={name} symbolId={`hero-illo-${name}`} />
          ))}
        </defs>
      </svg>
      <h1
        id="hero-title"
        className="max-lg:col-content text-heading font-display text-3xl xs:text-5xl lg:text-7xl col-start-7 col-end-12 font-variation-bold lg:font-variation-extrabold lowercase text-center max-w-[13ch]"
      >
        Exploring web design craft
      </h1>
      <p className="max-lg:col-content text-sm xs:text-base lg:text-2xl text-ui-body text-center max-w-[30ch]">
        Tips and tutorials about the design{'\u00A0'}and{'\u00A0'}build of web
        interfaces
      </p>
      <ul className="inline-flex flex-wrap justify-center gap-4 max-lg:col-content lg:py-2 max-lg:mb-12">
        <li>
          <Link
            href="/category/design"
            className="flex items-center gap-2 lowercase font-ui lg:text-lg transition duration-200 ease-in hover:text-rio"
          >
            <span
              className="p-1 rounded-lg bg-[light-dark(var(--color-rio-300),var(--color-rio-300))] max-lg:hidden"
              aria-hidden="true"
            >
              <Icon icon="pen" variant="on-light" className="text-fern-1100" />
            </span>
            <span
              className="p-1 rounded-lg bg-rio lg:hidden"
              aria-hidden="true"
            >
              <Icon
                icon="pen"
                size={16}
                variant="on-light"
                className="text-fern-1100"
              />
            </span>
            Explore design
          </Link>
        </li>
        <li>
          <Link
            href="/category/code"
            className="flex items-center gap-2 lowercase font-ui lg:text-lg transition duration-200 ease-in hover:text-dandelion"
          >
            <span
              className="p-1 rounded-lg bg-dandelion max-lg:hidden"
              aria-hidden="true"
            >
              <Icon icon="code" variant="on-light" className="text-fern-1100" />
            </span>
            <span
              className="p-1 rounded-lg bg-[light-dark(var(--color-dandelion-300),var(--color-dandelion-200))] lg:hidden"
              aria-hidden="true"
            >
              <Icon
                icon="code"
                size={16}
                variant="on-light"
                className="text-fern-1100"
              />
            </span>
            Explore code
          </Link>
        </li>
      </ul>
      <div className="flex flex-row justify-end max-w-full gap-2 max-lg:col-span-full flex-nowrap max-lg:px-12 lg:hidden">
        {MOBILE_ROW_ONE.map((name, index) => (
          <HeroIllustration
            key={`${name}-${index}`}
            name={name}
            className="max-w-[initial] drop-shadow-placed flex-[0_0_auto]"
          />
        ))}
      </div>
      <div className="flex gap-2 flex-row flex-nowrap max-lg:col-span-full max-lg:px-12 max-w-full lg:relative lg:w-[798px] lg:h-[276px]">
        <HeroIllustration
          name="figma"
          className="max-w-[initial] lg:hidden drop-shadow-placed flex-[0_0_auto]"
        />
        <PencilMono
          width={962}
          height={46}
          className={`max-lg:hidden max-w-[initial] lg:absolute right-[calc(100%-175px)] bottom-40.5 drop-shadow-placed`}
        />
        <RulerMono
          width={744}
          height={122}
          className={`max-lg:hidden max-w-[initial] lg:absolute left-[calc(100%-111px)] bottom-70 drop-shadow-placed`}
        />
        <Type
          className={`max-lg:hidden absolute max-w-[initial] top-[1.6rem] left-[13.275rem] drop-shadow-placed`}
        />
        <HeroIllustration
          name="terminal"
          className="lg:absolute max-w-[initial] top-7.5 right-[12.525rem] drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="pen"
          className="lg:absolute max-w-[initial] top-[.625rem] left-87 drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="pencil"
          className="lg:hidden max-w-[initial] drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="sharpener"
          className="lg:absolute top-[-4.35rem] left-[3.425rem] lg:rotate-15 max-w-[initial] drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="star"
          className="lg:absolute max-w-[initial] bottom-9 left-[5.95rem] drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="sticky"
          className="lg:absolute max-w-[initial] top-[3.4rem] right-[3.525rem] lg:rotate-[-15deg] drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="safari"
          className="lg:absolute max-w-[initial] top-[5.35rem] left-[12.95rem] drop-shadow-placed flex-[0_0_auto]"
        />
        <Cursor
          className={`max-lg:hidden absolute max-w-[initial] bottom-7.5 left-[16.2rem] drop-shadow-placed flex-[0_0_auto]`}
        />
        <Colour
          className={`max-lg:hidden absolute max-w-[initial] top-34.5 left-[20.825rem] drop-shadow-placed flex-[0_0_auto]`}
        />
        <Component
          className={`max-lg:hidden absolute max-w-[initial] bottom-[4.235rem] right-[15.675rem] drop-shadow-placed flex-[0_0_auto]`}
        />
        <HeroIllustration
          name="figma"
          className="lg:absolute max-w-[initial] bottom-8.5 right-[19.05rem] drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="pencil"
          className="lg:absolute max-w-[initial] bottom-[-.625rem] right-[7.45rem] drop-shadow-placed flex-[0_0_auto]"
        />
        <Brush
          className={`max-lg:hidden absolute max-w-[initial] bottom-14.5 right-12 drop-shadow-placed`}
        />
        <HeroIllustration
          name="sharpener"
          className="max-w-[initial] lg:hidden drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="star"
          className="max-w-[initial] lg:hidden drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="sticky"
          className="max-w-[initial] lg:hidden drop-shadow-placed flex-[0_0_auto]"
        />
        <HeroIllustration
          name="safari"
          className="max-w-[initial] lg:hidden drop-shadow-placed flex-[0_0_auto]"
        />
      </div>
    </section>
  )
}
