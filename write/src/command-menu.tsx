import type { EditorView } from '@codemirror/view'
import {
  BubbleLeft,
  ChevronLeftForwardslashChevronRight,
  Command,
  Component,
  DocImage,
  Megaphone,
  Plus,
  Star,
} from '@parchment/loupe/icons'
import {
  Button,
  listBoxItem,
  MenuItem,
  MenuSection,
  Popover,
  popover,
  SearchField,
} from '@parchment/loupe/ui'
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  Autocomplete,
  Button as AriaButton,
  ButtonContext,
  Dialog,
  DialogTrigger,
  Header,
  Menu,
  useFilter,
  type PopoverProps,
} from 'react-aria-components'
import { specs, type ComponentSpec } from './editor/components'
import {
  addCitation,
  codeBlock,
  indent,
  insertLink,
  linkTo,
  outdent,
  setHeading,
  toggleBold,
  toggleCode,
  toggleItalic,
  toggleList,
  toggleQuote,
  type Formats,
} from './editor/format'
import { languages } from './editor/languages'
import { isTouch } from './keyboard'

type Run = (command: (view: EditorView) => boolean) => () => void

interface Props {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  formats: Formats
  run: Run
  onInsert: (spec: ComponentSpec) => void
  onImage: () => void
  // Set as a command runs, for the menu’s button to hand focus back to the
  // note when the menu returns it there
  onChosen: () => void
  className: string
  onFocus: () => void
  // Where a phone’s menu goes, above the bar
  container: HTMLElement | null
}

// Everything the bar does and more, as iA Writer’s command menu has it.
// Typing finds a command, such as “css” for a CSS block
export function CommandMenu({
  isOpen,
  onOpenChange,
  formats,
  run,
  onInsert,
  onImage,
  onChosen,
  className,
  onFocus,
  container,
}: Props) {
  const actions: Record<string, () => void> = {
    text: run(setHeading(0)),
    heading: run(setHeading(2)),
    subheading: run(setHeading(3)),
    bold: run(toggleBold),
    italic: run(toggleItalic),
    code: run(toggleCode),
    link: run(insertLink),
    'link-to': run(linkTo),
    list: run(toggleList),
    quote: run(toggleQuote),
    citation: run(addCitation),
    indent: run(indent),
    outdent: run(outdent),
    ...Object.fromEntries(
      languages.map(({ id }) => [`code-${id}`, run(codeBlock(id))])
    ),
  }

  return (
    <Popup
      label="Commands"
      placement="top start"
      container={container}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      onAction={(key) => {
        // A component’s sheet takes the focus, rather than the note
        const spec = specFor(key)
        if (spec) return onInsert(spec)
        if (key === 'image') return onImage()
        onChosen()
        actions[key]?.()
      }}
      button={
        <Button
          variant="ghost"
          aria-label="All commands"
          preventFocusOnPress
          onFocus={onFocus}
          className={className}
        >
          <Command />
        </Button>
      }
    >
      <Section title="Text">
        <Item id="text" keys={formats.heading ? undefined : '✓'}>
          Text
        </Item>
        <Item id="heading" keys={formats.heading === 2 ? '✓' : '##'}>
          Heading
        </Item>
        <Item id="subheading" keys={formats.heading === 3 ? '✓' : '###'}>
          Subheading
        </Item>
      </Section>
      <Section title="Format">
        <Item id="bold" keys="⌘B">
          Bold
        </Item>
        <Item id="italic" keys="⌘I">
          Italic
        </Item>
        <Item id="code" keys="`">
          Code
        </Item>
        <Item id="link" keys="⌘K">
          Link
        </Item>
        <Item id="link-to" keys="[[" textValue="Internal link post note">
          Internal link
        </Item>
      </Section>
      <Section title="Lines">
        <Item id="list" keys="-">
          List
        </Item>
        <Item id="quote" keys=">">
          Quote
        </Item>
        <Item id="citation" keys="—">
          Citation
        </Item>
        <Item id="indent" keys="⇥">
          Indent
        </Item>
        <Item id="outdent" keys="⇧⇥">
          Outdent
        </Item>
      </Section>
      <Section title="Code block">
        {languages.map(({ id, label }) => (
          <Item
            key={id}
            id={`code-${id}`}
            textValue={`Code block ${label}`}
            keys={formats.language === id ? '✓' : undefined}
          >
            {label}
          </Item>
        ))}
      </Section>
      <Section title="Insert">
        <InsertItems />
      </Section>
    </Popup>
  )
}

// The bar’s +, which offers the site’s components as the command menu
// does, each opening the sheet to set it up
export function InsertMenu({
  onInsert,
  onImage,
  className,
  container,
}: {
  onInsert: (spec: ComponentSpec) => void
  onImage: () => void
  className: string
  container: HTMLElement | null
}) {
  return (
    <Popup
      label="Components"
      placement="top end"
      container={container}
      onAction={(key) => {
        if (key === 'image') return onImage()
        const spec = specFor(key)
        if (spec) onInsert(spec)
      }}
      button={
        <Button
          variant="ghost"
          aria-label="Insert a component"
          preventFocusOnPress
          className={className}
        >
          <Plus />
        </Button>
      }
    >
      <InsertItems />
    </Popup>
  )
}

interface PopupProps {
  label: string
  placement: PopoverProps['placement']
  container: HTMLElement | null
  button: ReactNode
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onAction: (key: string) => void
  children: ReactNode
}

// A menu over the note, above its button in the bar, with its search field
// at its foot by the bar. It keeps to 24rem, and to the room between the
// bar and the status bar, so it scrolls rather than running under either
function SearchMenu({
  label,
  placement,
  button,
  isOpen,
  onOpenChange,
  onAction,
  children,
}: PopupProps) {
  const { contains } = useFilter({ sensitivity: 'base' })

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
      {button}
      <Popover
        placement={placement}
        maxHeight={384}
        className="mt-[env(safe-area-inset-top)] w-72 max-w-[calc(100vw-1rem)]"
      >
        <Dialog
          aria-label={label}
          className="flex max-h-[inherit] flex-col outline-0"
        >
          {({ close }) => (
            <Autocomplete filter={contains}>
              <Menu
                aria-label={label}
                onAction={(key) => {
                  close()
                  onAction(String(key))
                }}
                renderEmptyState={() => (
                  <p className="px-3 py-2 text-label text-muted">
                    Nothing by that name
                  </p>
                )}
                className="min-h-0 flex-1 overflow-auto p-(--option-list-padding) outline-0"
              >
                {children}
              </Menu>
              <div className="border-t border-bleed/8 p-2">
                <SearchField
                  aria-label={`Search ${label.toLowerCase()}`}
                  placeholder="Search"
                  autoFocus
                />
              </div>
            </Autocomplete>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}

// What a phone’s command does when it’s tapped
const Choose = createContext<(key: string) => void>(() => {})

// On a phone the menu keeps to tapping, as iOS’s own do, and the focus stays
// in the note. A search field takes the focus, and with it the keyboard,
// which changes height as it goes from the note to the field and back, and
// iOS scrolls the page under the bar to show the field. So the menu sits in
// the note’s frame above the bar, and rides the keyboard as the bar does
function TapMenu({
  label,
  placement,
  container,
  button,
  isOpen,
  onOpenChange,
  onAction,
  children,
}: PopupProps) {
  const [own, setOwn] = useState(false)
  const open = isOpen ?? own
  const setOpen = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }
  const trigger = useRef<HTMLSpanElement>(null)
  const menu = useRef<HTMLElement>(null)

  // A tap anywhere else closes it, and goes on to do what it does there
  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      const target = event.target as Node
      if (menu.current?.contains(target) || trigger.current?.contains(target))
        return
      setOwn(false)
      onOpenChange?.(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOwn(false)
      onOpenChange?.(false)
    }
    addEventListener('pointerdown', away, true)
    addEventListener('keydown', escape, true)
    return () => {
      removeEventListener('pointerdown', away, true)
      removeEventListener('keydown', escape, true)
    }
  }, [open, onOpenChange])

  return (
    <>
      <ButtonContext
        value={{ onPress: () => setOpen(!open), 'aria-expanded': open }}
      >
        <span ref={trigger} className="contents">
          {button}
        </span>
      </ButtonContext>
      {open &&
        container &&
        createPortal(
          <section
            ref={menu}
            aria-label={label}
            className={popover({
              className: `pointer-events-auto max-h-[min(24rem,100%)] w-72 max-w-full touch-pan-y animate-enter overflow-y-auto overscroll-contain p-(--option-list-padding) motion-reduce:animate-fade-in ${
                placement?.endsWith('end') ? 'self-end' : 'self-start'
              }`,
            })}
          >
            <Choose
              value={(key) => {
                setOpen(false)
                onAction(key)
              }}
            >
              {children}
            </Choose>
          </section>,
          container
        )}
    </>
  )
}

const Popup = isTouch ? TapMenu : SearchMenu

function Section({ title, children }: { title: string; children: ReactNode }) {
  if (isTouch)
    return (
      <div
        role="group"
        aria-label={title}
        className="not-first:mt-1.5 not-first:border-t not-first:border-bleed/8 not-first:pt-1.5"
      >
        <p aria-hidden className="px-3 pt-1 pb-0.5 text-label text-muted">
          {title}
        </p>
        {children}
      </div>
    )
  return (
    <MenuSection>
      <Header className="px-3 pt-1 pb-0.5 text-label text-muted">
        {title}
      </Header>
      {children}
    </MenuSection>
  )
}

// A command, with what it’s typed as or its shortcut at the end
function Item({
  id,
  keys,
  textValue,
  children,
}: {
  id: string
  keys?: string
  textValue?: string
  children: string
}) {
  return (
    <Option id={id} textValue={textValue ?? children}>
      <span className="flex flex-1 items-center justify-between gap-4">
        {children}
        {keys && (
          <kbd className="font-(family-name:--typeface-mono) text-label text-muted">
            {keys}
          </kbd>
        )}
      </span>
    </Option>
  )
}

// On a phone, a button that leaves the focus, and so the keyboard, in the
// note
function Option({
  id,
  textValue,
  children,
}: {
  id: string
  textValue: string
  children: ReactNode
}) {
  const choose = useContext(Choose)
  if (!isTouch)
    return (
      <MenuItem id={id} textValue={textValue}>
        {children}
      </MenuItem>
    )
  return (
    <AriaButton
      preventFocusOnPress
      onPress={() => choose(id)}
      className={listBoxItem({ className: 'w-full' })}
    >
      {children}
    </AriaButton>
  )
}

const glyphs: Record<string, ReactNode> = {
  Icon: <Star />,
  Chat: <BubbleLeft />,
  CodeFigure: <ChevronLeftForwardslashChevronRight />,
  Tweet: <Megaphone />,
}

const specFor = (key: string) =>
  specs.find((spec) => key === `insert-${spec.name}`)

// Each of the site’s components, with its glyph where a command has its
// shortcut
function InsertItems() {
  return [
    <Option key="image" id="image" textValue="Insert image photo">
      <span className="flex flex-1 items-center justify-between gap-4">
        Image…
        <span className="text-muted">
          <DocImage />
        </span>
      </span>
    </Option>,
    ...specs.map((spec) => (
      <Option
        key={spec.name}
        id={`insert-${spec.name}`}
        textValue={`Insert ${spec.label.toLowerCase()}`}
      >
        <span className="flex flex-1 items-center justify-between gap-4">
          {spec.label}…
          <span className="text-muted">
            {glyphs[spec.name] ?? <Component />}
          </span>
        </span>
      </Option>
    )),
  ]
}
