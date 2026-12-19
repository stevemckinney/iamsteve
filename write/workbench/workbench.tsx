import { ArrowUpRight } from '@parchment/loupe/icons'
import { Link, ToggleButton, ToggleButtonGroup } from '@parchment/loupe/ui'
import { useState } from 'react'
import { groups, type Step } from './steps'

// Each step of the app and its components on their own, every one in a frame
// with the state it needs. Development only, as the build starts from the
// app’s index.html and never reaches this folder
const dark = matchMedia('(prefers-color-scheme: dark)').matches

export function Workbench() {
  const [params, setParams] = useState(() => ({
    show: groups[0].steps[0].id,
    view: 'phone',
    theme: dark ? 'dark' : 'light',
    ...Object.fromEntries(new URLSearchParams(location.search)),
  }))
  const { show, view, theme } = params
  const set = (change: Partial<typeof params>) => {
    const next = { ...params, ...change }
    history.replaceState(null, '', `?${new URLSearchParams(next)}`)
    setParams(next)
  }
  document.documentElement.style.colorScheme = theme

  // A group’s name shows all of its steps
  const group = groups.find(({ name }) => name === show)
  const shown =
    group?.steps ??
    groups.flatMap(({ steps }) => steps).filter(({ id }) => id === show)

  return (
    <div className="flex h-dvh">
      <nav
        aria-label="Steps"
        className="flex w-60 shrink-0 flex-col gap-5 overflow-y-auto border-e border-bleed/8 px-2 py-4"
      >
        <div className="flex flex-col gap-2 px-2">
          <Toggle
            label="Device"
            options={['phone', 'computer']}
            value={view}
            onChange={(view) => set({ view })}
          />
          <Toggle
            label="Theme"
            options={['light', 'dark']}
            value={theme}
            onChange={(theme) => set({ theme })}
          />
        </div>
        {groups.map(({ name, steps }) => (
          <div key={name} className="flex flex-col">
            <Choice
              isShown={show === name}
              onPress={() => set({ show: name })}
              className="font-semibold text-ink"
            >
              {name}
            </Choice>
            {steps.map((step) => (
              <Choice
                key={step.id}
                isShown={show === step.id}
                onPress={() => set({ show: step.id })}
                className="text-muted"
              >
                {step.name}
              </Choice>
            ))}
          </div>
        ))}
      </nav>
      <main className="flex flex-1 flex-wrap content-start gap-8 overflow-y-auto p-6">
        {shown.map((step) => (
          <Frame
            key={step.id}
            step={step}
            view={step.keyboard ? 'phone' : view}
            theme={theme}
            isAlone={!group}
          />
        ))}
      </main>
    </div>
  )
}

function Toggle({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys) => onChange(String([...keys][0]))}
    >
      {options.map((option) => (
        <ToggleButton key={option} id={option}>
          <span className="first-letter:uppercase">{option}</span>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}

function Choice({
  isShown,
  onPress,
  className,
  children,
}: {
  isShown: boolean
  onPress: () => void
  className: string
  children: string
}) {
  return (
    <button
      type="button"
      aria-current={isShown || undefined}
      onClick={onPress}
      className={`rounded-md px-2 py-1 text-start text-label outline-ink hover:bg-bleed/4 focus-visible:outline-2 aria-[current]:bg-bleed/8 aria-[current]:text-ink ${className}`}
    >
      {children}
    </button>
  )
}

function Frame({
  step,
  view,
  theme,
  isAlone,
}: {
  step: Step
  view: string
  theme: string
  isAlone: boolean
}) {
  const src = `./step?${new URLSearchParams({ id: step.id, view, theme })}`
  const phone = view === 'phone'
  // A component shows at its own height beside the others, and a screen at
  // the device’s
  const height = !isAlone && step.height ? step.height : phone ? 844 : 800
  return (
    <figure className={`flex flex-col gap-2 ${phone ? 'w-[390px]' : 'w-full'}`}>
      <figcaption className="text-label text-muted">
        <Link
          href={src}
          target="_blank"
          className="[--link-underline:transparent]"
        >
          {step.name}
          <ArrowUpRight className="ms-1 inline-block align-[-0.2em]" />
        </Link>
      </figcaption>
      <iframe
        key={src}
        src={src}
        title={step.name}
        loading="lazy"
        style={{ height }}
        className="w-full rounded-xl border border-bleed/12 bg-ground"
      />
    </figure>
  )
}
